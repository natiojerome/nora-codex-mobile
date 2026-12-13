import type { ValidateToolArguments } from "../../contracts/tool-capabilities.js";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { readFile, lstat } from "node:fs/promises";
import http from "node:http";
import { fileURLToPath } from "node:url";
import {
  McpConnectionFailure,
  type McpContext,
  type McpRuntimeTool,
  type McpConnections,
} from "../../contracts/mcp-connections.js";
import type { LocalMcpCatalog } from "../../contracts/local-mcp.js";
import { readLocalMcpCatalog } from "./local-catalog.js";
const ids: Record<string, string> = {
  caddy: "10000000-0000-4000-8000-000000000001",
  ufw: "10000000-0000-4000-8000-000000000002",
  automations: "10000000-0000-4000-8000-000000000003",
};
interface Config {
  format: 1;
  owner: string;
  token: string;
  socket: string;
}
export class LocalAdministration {
  constructor(
    private readonly profile: () => string | undefined,
    private readonly validate: ValidateToolArguments,
    private readonly file = "/etc/nora/local-admin-client.json",
    private readonly entry = fileURLToPath(
      new URL("../../../native-admin/stdio.mjs", import.meta.url),
    ),
  ) {}
  private async config() {
    const st = await lstat(this.file);
    if (!st.isFile() || st.isSymbolicLink() || (st.mode & 7) !== 0)
      throw new McpConnectionFailure("DENIED");
    const v = JSON.parse(await readFile(this.file, "utf8")) as Config;
    if (
      v.format !== 1 ||
      v.owner !== this.profile() ||
      typeof v.token !== "string" ||
      v.token.length < 32 ||
      !v.socket.startsWith("/")
    )
      throw new McpConnectionFailure("DENIED");
    return v;
  }
  private async health(
    config: Config,
  ): Promise<{ ready: boolean; resources: Record<string, boolean> }> {
    return new Promise((resolve, reject) => {
      const req = http.get(
        {
          socketPath: config.socket,
          path: "/v1/health",
          headers: { Authorization: "Bearer " + config.token },
          timeout: 15000,
        },
        (res) => {
          let text = "";
          res.on("data", (b) => {
            text += b;
            if (text.length > 10000) req.destroy(Error("limit"));
          });
          res.on("error", reject);
          res.on("end", () => {
            try {
              if (res.statusCode !== 200) throw Error();
              resolve(JSON.parse(text));
            } catch {
              reject(Error("unavailable"));
            }
          });
        },
      );
      req.on("error", reject);
      req.on("timeout", () => req.destroy(Error("timeout")));
    });
  }
  async inventory(): Promise<LocalMcpCatalog> {
    const base = await readLocalMcpCatalog();
    let allowed = false,
      ready = false,
      resources: Record<string, boolean> = {};
    try {
      const cfg = await this.config();
      allowed = true;
      const h = await this.health(cfg);
      ready = h.ready;
      resources = h.resources;
    } catch {}
    return {
      ...base,
      items: base.items.map((item) => ({
        ...item,
        status: !allowed
          ? "not_authorized"
          : !ready
            ? "unavailable"
            : resources[item.resource]
              ? "connected"
              : "degraded",
        exposed: allowed && ready,
        toolDetails: item.toolDetails.map((t) => ({
          ...t,
          access: allowed && ready ? (t.readOnly ? "read" : "write") : null,
        })),
      })),
    };
  }
  async catalog(context: McpContext): Promise<McpRuntimeTool[]> {
    const inventory = await this.inventory();
    return inventory.items
      .filter((s) => s.exposed)
      .flatMap((s) =>
        s.toolDetails
          .filter((t) => context.policy !== "read-only" || t.readOnly)
          .map((t) => ({
            name: "local_" + s.resource + "_" + t.name,
            service: s.resource,
            description: s.name + " · " + t.description,
            inputSchema: t.inputSchema,
            connectionId: ids[s.resource]!,
            remoteName: t.name,
            digest: t.digest,
            version: 1,
            access: t.readOnly ? ("read" as const) : ("write" as const),
          })),
      );
  }
  async call(
    input: Parameters<McpConnections["call"]>[0],
  ): Promise<Record<string, unknown>> {
    const resource = Object.keys(ids).find(
      (r) => ids[r] === input.connectionId,
    );
    if (!resource) throw new McpConnectionFailure("NOT_FOUND");
    await this.config();
    const item = (await readLocalMcpCatalog()).items.find(
        (s) => s.resource === resource,
      ),
      tool = item?.toolDetails.find((t) => t.name === input.remoteName);
    if (!tool || tool.digest !== input.digest || input.version !== 1)
      throw new McpConnectionFailure("CONFLICT");
    if (input.context.policy === "read-only" && !tool.readOnly)
      throw new McpConnectionFailure("DENIED");
    if (!this.validate(tool.inputSchema, input.arguments).valid)
      return { isError: true, error: { code: "INVALID" } };
    if (
      !tool.readOnly &&
      input.callId.includes(":catalogue:") &&
      input.arguments.operationId !== input.callId.split(":").at(-1)
    )
      return {
        isError: true,
        error: {
          code: "OPERATION_ID_MISMATCH",
          message:
            "Utiliser le même operationId UUID dans les arguments et dans nora_tool_execute.",
        },
      };
    const transport = new StdioClientTransport({
        command: process.execPath,
        args: [this.entry],
        env: {
          NORA_ADMIN_RESOURCE: resource,
          NORA_ADMIN_CLIENT_FILE: this.file,
        },
        stderr: "pipe",
      }),
      client = new Client({ name: "nora-local-admin-broker", version: "1" });
    let abort: (() => void) | undefined;
    try {
      if (input.signal?.aborted) throw new McpConnectionFailure("UNAVAILABLE");
      const abortPromise = new Promise<never>((_, reject) => {
        abort = () =>
          reject(
            new McpConnectionFailure(
              tool.readOnly ? "UNAVAILABLE" : "OUTCOME_UNKNOWN",
            ),
          );
        input.signal?.addEventListener("abort", abort, { once: true });
      });
      const result = await Promise.race([
        (async () => {
          await client.connect(transport);
          return client.callTool(
            { name: tool.name, arguments: input.arguments },
            { timeout: 20000 },
          );
        })(),
        abortPromise,
      ]);
      const text =
        (result.content as { type: string; text?: string }[]).find(
          (c) => c.type === "text",
        )?.text ?? "{}";
      // The pinned SDK reports Zod refinements as a plain-text tool input
      // validation error, before invoking our callback. Do not treat it as a
      // lost write response, and never echo input diagnostics to the model.
      if (
        result.isError &&
        !result.structuredContent &&
        text.startsWith("Input validation error:")
      )
        return { isError: true, error: { code: "INVALID" } };
      const data = result.structuredContent ?? JSON.parse(text);
      if (result.isError) {
        if (
          !tool.readOnly &&
          (data.error as { code?: string } | undefined)?.code ===
            "OUTCOME_UNKNOWN"
        )
          throw new McpConnectionFailure("OUTCOME_UNKNOWN");
        return { isError: true, ...data };
      }
      if (
        !tool.readOnly &&
        ["pending", "outcome_unknown"].includes(String(data.status))
      )
        throw new McpConnectionFailure("OUTCOME_UNKNOWN");
      return {
        ...data,
        ...(data.status === "not_applied"
          ? { isError: true, error: { code: "NOT_APPLIED" } }
          : {}),
      };
    } catch (e) {
      // Standard MCP invalid-params replies precede tool execution, including
      // refinements which JSON Schema cannot express (for example IANA zones).
      if (
        e !== null &&
        typeof e === "object" &&
        "code" in e &&
        e.code === -32602
      )
        return { isError: true, error: { code: "INVALID" } };
      if (e instanceof McpConnectionFailure) throw e;
      throw new McpConnectionFailure(
        tool.readOnly ? "UNAVAILABLE" : "OUTCOME_UNKNOWN",
      );
    } finally {
      if (abort) input.signal?.removeEventListener("abort", abort);
      await client.close();
      await transport.close();
    }
  }
  handles(id: string) {
    return Object.values(ids).includes(id);
  }
}
