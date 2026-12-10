import { noraTools } from "../../contracts/nora-tools.js";
import { writes } from "./data/methods.js";
import { DataFailure, type RemoteData } from "../../contracts/remote-data.js";
import type { AgentTool } from "../../contracts/agent-tool.js";
import { ToolOutcomeUnknown } from "../../contracts/agent-tool.js";
import { DomainError } from "../../contracts/mission.js";
import type {
  McpContext,
  McpRuntimeTool,
} from "../../contracts/mcp-connections.js";
export class McpRuntimeClient {
  constructor(
    private readonly token: string,
    private readonly origin = "http://127.0.0.1:8788",
    private readonly transport: typeof fetch = fetch,
  ) {}
  private async request<T>(
    owner: string,
    path: string,
    body: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    const response = await this.transport(
      this.origin + "/internal/mcp/" + path,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + this.token,
          "X-Nora-Profile": owner,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.any([
          AbortSignal.timeout(24000),
          ...(signal ? [signal] : []),
        ]),
      },
    );
    const text = await response.text();
    if (
      Buffer.byteLength(text) >
      (path.startsWith("data/") ? 4 * 1024 * 1024 : 1100000)
    )
      throw Error("MCP broker reply too large");
    const value = JSON.parse(text) as T & { error?: { code?: string } };
    if (!response.ok) throw Error(value.error?.code ?? "MCP_UNAVAILABLE");
    return value;
  }
  privateTools(
    owner: string,
    sessionId: string,
    projectId: string | null,
  ): AgentTool[] {
    return [
      {
        name: "nora_private_form",
        description: noraTools.find((t) => t.name === "nora_private_form")!
          .description,
        readOnly: false,
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            title: { type: "string" },
            targetId: { type: ["string", "null"], format: "uuid" },
            fields: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  label: { type: "string" },
                  type: { enum: ["text", "secret"] },
                  required: { type: "boolean" },
                },
                required: ["id", "label", "type", "required"],
                additionalProperties: false,
              },
            },
          },
          required: ["id", "title", "fields"],
          additionalProperties: false,
        },
        call: async (raw: unknown) =>
          this.request(owner, "private/request", {
            ...(raw as object),
            sessionId,
            projectId,
          }),
      },
      {
        name: "nora_private_status",
        description: noraTools.find((t) => t.name === "nora_private_status")!
          .description,
        readOnly: true,
        inputSchema: {
          type: "object",
          properties: { id: { type: "string", format: "uuid" } },
          required: ["id"],
          additionalProperties: false,
        },
        call: async (raw: unknown) =>
          this.request(owner, "private/status", {
            ...(raw as object),
            sessionId,
          }),
      },
    ];
  }
  data(owner: string): RemoteData {
    const execute = async <T>(
      path: string,
      body: unknown,
      mutating = false,
    ): Promise<T> => {
      try {
        return await this.request<T>(owner, "data/" + path, body);
      } catch (e) {
        const code = e instanceof Error ? e.message : "";
        if (
          /^DATA_(CONNECTION_REQUIRED|AUTH_REQUIRED|UNAVAILABLE|CONFLICT|GONE|LEASE_EXPIRED|ARCHIVED|NOT_FOUND|INVALID|OUTCOME_UNKNOWN)$/.test(
            code,
          )
        )
          throw new DataFailure(code as DataFailure["code"]);
        throw new DataFailure(
          mutating ? "DATA_OUTCOME_UNKNOWN" : "DATA_UNAVAILABLE",
        );
      }
    };
    return {
      status: () => execute("status", {}),
      call: (method, args) =>
        execute("call", { method, arguments: args }, writes.has(method)),
    };
  }
  async tools(
    owner: string,
    context: McpContext,
    historicalOnly = false,
  ): Promise<AgentTool[]> {
    let tools: McpRuntimeTool[];
    try {
      tools = (
        await this.request<{ items: McpRuntimeTool[] }>(owner, "catalog", {
          context,
        })
      ).items;
    } catch {
      throw new DomainError(
        "CONFLICT",
        "Les connexions MCP sont indisponibles. Vérifie leurs accès avant de relancer.",
      );
    }
    return tools
      .filter(
        (tool) =>
          !historicalOnly ||
          (tool.managedService &&
            tool.access === "read" &&
            [
              "projects_search",
              "projects_overview",
              "memory_search",
              "memory_get",
            ].includes(tool.remoteName)),
      )
      .map((tool) => ({
        name: tool.name,
        service:
          tool.service ??
          tool.managedService ??
          "connection:" + tool.connectionId,
        revision: tool.digest,
        displayName: tool.remoteName,
        connectionId: tool.connectionId,
        readOnly: tool.access === "read",
        description: tool.description,
        inputSchema: tool.inputSchema,
        call: async (args, execution) => {
          if (!execution) throw Error("Execution context required");
          try {
            return await this.request<Record<string, unknown>>(
              owner,
              "call",
              {
                connectionId: tool.connectionId,
                remoteName: tool.remoteName,
                digest: tool.digest,
                version: tool.version,
                context,
                arguments: args,
                callId: execution.callId,
              },
              execution.signal,
            );
          } catch (e) {
            if (
              tool.access === "write" &&
              (!(e instanceof Error) ||
                ![
                  "MCP_DENIED",
                  "MCP_CONFLICT",
                  "MCP_NOT_FOUND",
                  "MCP_INVALID",
                  "MCP_AUTH_REQUIRED",
                  "MCP_LIMIT",
                  "MCP_UNAVAILABLE",
                ].includes(e.message))
            )
              throw new ToolOutcomeUnknown();
            return {
              isError: true,
              retryable: false,
              code: "MCP_UNAVAILABLE",
              message:
                "Outil MCP indisponible ou accès modifié. Ne pas répéter automatiquement cet appel.",
            };
          }
        },
      }));
  }
}
