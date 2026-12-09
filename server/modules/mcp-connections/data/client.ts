import { boundedMap } from "../bounded-map.js";
import { dataResult } from "./result.js";
import type { Client } from "@modelcontextprotocol/client";
import { withMcpSession } from "../session.js";
import { applicationFetch } from "../network.js";
import { McpConnectionFailure } from "../../../contracts/mcp-connections.js";
import { known, writes } from "./methods.js";
import type {
  DataMethod,
  DataService,
  RemoteData,
  ServiceCredential,
} from "../../../contracts/remote-data.js";
import { DataFailure } from "../../../contracts/remote-data.js";
export class McpData implements RemoteData {
  constructor(
    private readonly credentials: (
      service: DataService,
    ) => ServiceCredential | null,
    private readonly origin = "https://mcps.natio.re",
    private readonly transport: typeof fetch = applicationFetch,
  ) {}
  private async use<T>(
    service: DataService,
    work: (c: Client) => Promise<T>,
    mutating = false,
  ): Promise<T> {
    const credential = this.credentials(service);
    if (!credential) throw new DataFailure("DATA_CONNECTION_REQUIRED");
    const url = new URL(credential.url);
    if (
      url.origin !== this.origin ||
      url.pathname !== "/" + service ||
      url.search ||
      url.hash ||
      url.username ||
      url.password ||
      !/^nmc_[A-Za-z0-9_-]{43}$/.test(credential.token)
    )
      throw new DataFailure("DATA_INVALID");
    let sent = false;
    try {
      return await withMcpSession(
        { url: url.href, auth: "bearer", token: credential.token },
        this.transport,
        undefined,
        work,
        () => {
          sent = true;
        },
        undefined,
        4 * 1024 * 1024,
      );
    } catch (e) {
      if (e instanceof DataFailure) throw e;
      throw new DataFailure(
        mutating && sent
          ? "DATA_OUTCOME_UNKNOWN"
          : e instanceof McpConnectionFailure && e.code === "AUTH_REQUIRED"
            ? "DATA_AUTH_REQUIRED"
            : e instanceof McpConnectionFailure &&
                ["LIMIT", "INVALID", "DENIED"].includes(e.code)
              ? "DATA_INVALID"
              : "DATA_UNAVAILABLE",
      );
    }
  }
  async status(): ReturnType<RemoteData["status"]> {
    const services = await boundedMap(
      [
        "projects",
        "conversations",
        "memory",
        "vault",
        "library",
        "wallets",
      ] as const,
      async (id) => {
        const configured = !!this.credentials(id);
        if (!configured)
          return { id, configured: false, connected: false, tools: 0 };
        try {
          return await this.use(id, async (c) => {
            // Read the first page explicitly: the SDK otherwise aggregates up to64 pages.
            let listed = await c.request({
              method: "tools/list",
              params: {},
            });
            const discovered = [...listed.tools],
              cursors = new Set<string>();
            let pages = 1;
            while (
              listed.nextCursor &&
              discovered.length < 300 &&
              pages < 10 &&
              !cursors.has(listed.nextCursor)
            ) {
              cursors.add(listed.nextCursor);
              listed = await c.listTools({ cursor: listed.nextCursor });
              discovered.push(...listed.tools);
              pages++;
            }
            const tools = [
              ...new Map(discovered.map((t) => [t.name, t])).values(),
            ].slice(0, 300);
            const truncated = !!listed.nextCursor || discovered.length > 300;
            return {
              id,
              configured,
              connected: true,
              tools: tools.length,
              ...(truncated ? { truncated: true } : {}),
              toolDetails: tools.map((t) => ({
                name: t.name,
                description: (t.description ?? "").slice(0, 1000),
                readOnly:
                  typeof t.annotations?.readOnlyHint === "boolean"
                    ? t.annotations.readOnlyHint
                    : null,
              })),
            };
          });
        } catch (e) {
          return {
            id,
            configured,
            connected: false,
            tools: 0,
            error: e instanceof DataFailure ? e.code : "DATA_UNAVAILABLE",
          };
        }
      },
    );
    return { services };
  }
  async call(method: DataMethod, args: Record<string, unknown>) {
    if (!known.has(method)) throw new DataFailure("DATA_INVALID");
    const service = method.startsWith("wallets_")
      ? "wallets"
      : method.startsWith("library_")
        ? "library"
        : method.startsWith("projects_")
          ? "projects"
          : method.startsWith("memory_")
            ? "memory"
            : "conversations";
    return this.use(
      service,
      async (client) => {
        const r = await client.callTool(
          { name: method, arguments: args },
          { timeout: 20000 },
        );
        return dataResult(method, r);
      },
      writes.has(method),
    );
  }
}
