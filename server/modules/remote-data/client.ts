import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import type {
  DataMethod,
  DataService,
  RemoteData,
  ServiceCredential,
} from "../../contracts/remote-data.js";
import { DataFailure } from "../../contracts/remote-data.js";
const writes = new Set<DataMethod>([
  "conversations_update",
  "conversations_create",
  "conversations_append",
  "conversations_turn_start",
  "conversations_turn_finish",
  "memory_create",
  "memory_update",
  "memory_forget",
  "projects_create",
  "projects_update",
  "projects_item_create",
  "projects_item_update",
]);
const known = new Set<DataMethod>([
  "conversations_update",
  "conversations_create",
  "conversations_get",
  "conversations_append",
  "conversations_turn_start",
  "conversations_turn_finish",
  "memory_search",
  "memory_get",
  "memory_create",
  "memory_update",
  "memory_forget",
  "memory_revisions",
  "projects_search",
  "projects_overview",
  "projects_create",
  "projects_update",
  "projects_items_list",
  "projects_item_get",
  "projects_item_create",
  "projects_item_update",
  "conversations_list",
  "conversations_messages",
]);
export class McpData implements RemoteData {
  constructor(
    private readonly credentials: (
      service: DataService,
    ) => ServiceCredential | null,
    private readonly origin = "https://mcps.natio.re",
    private readonly transport: typeof fetch = fetch,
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
    const client = new Client(
      { name: "nora-data", version: "0.1.0" },
      { capabilities: {} },
    );
    client.onerror = () => {};
    let sent = false;
    const http = new StreamableHTTPClientTransport(url, {
      requestInit: {
        headers: { Authorization: "Bearer " + credential.token },
        redirect: "error",
      },
      fetch: async (input, init) => {
        const target = new URL(String(input));
        if (target.href !== url.href) throw new DataFailure("DATA_INVALID");
        if (init?.method !== "POST") return new Response(null, { status: 405 });
        // No automatic write retry: versioned updates and unknown outcomes stay explicit.
        if (
          typeof init.body === "string" &&
          JSON.parse(init.body).method === "tools/call"
        )
          sent = true;
        const res = await this.transport(input, {
          ...init,
          redirect: "error",
          signal: AbortSignal.any([
            ...(init.signal ? [init.signal] : []),
            AbortSignal.timeout(15000),
          ]),
        });
        if (res.status === 413) throw new DataFailure("DATA_INVALID");
        if (res.status === 401 || res.status === 403)
          throw new DataFailure("DATA_AUTH_REQUIRED");
        if (res.body && res.status !== 204) {
          const reader = res.body.getReader(),
            chunks: Uint8Array[] = [];
          let bytes = 0;
          try {
            for (;;) {
              const part = await reader.read();
              if (part.done) break;
              bytes += part.value.byteLength;
              if (bytes > 4 * 1024 * 1024)
                throw new DataFailure(
                  mutating && sent ? "DATA_OUTCOME_UNKNOWN" : "DATA_INVALID",
                );
              chunks.push(part.value);
            }
          } finally {
            await reader.cancel().catch(() => {});
          }
          const body = new Uint8Array(bytes);
          let offset = 0;
          for (const chunk of chunks) {
            body.set(chunk, offset);
            offset += chunk.length;
          }
          return new Response(body, {
            status: res.status,
            headers: res.headers,
          });
        }
        return res;
      },
    });
    try {
      await client.connect(http);
      return await work(client);
    } catch (e) {
      if (e instanceof DataFailure) throw e;
      throw new DataFailure(
        mutating && sent ? "DATA_OUTCOME_UNKNOWN" : "DATA_UNAVAILABLE",
      );
    } finally {
      await client.close().catch(() => {});
    }
  }
  async status(): ReturnType<RemoteData["status"]> {
    const services = await Promise.all(
      (["projects", "conversations", "memory", "vault"] as const).map(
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
      ),
    );
    return { services };
  }
  async call(method: DataMethod, args: Record<string, unknown>) {
    if (!known.has(method)) throw new DataFailure("DATA_INVALID");
    const service = method.startsWith("projects_")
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
        const body = r.structuredContent as Record<string, unknown> | undefined;
        if (r.isError) {
          const code = (body?.error as { code?: string } | undefined)?.code;
          throw new DataFailure(
            code === "LEASE_EXPIRED"
              ? "DATA_LEASE_EXPIRED"
              : code === "ARCHIVED"
                ? "DATA_ARCHIVED"
                : code === "CONFLICT" || code === "TURN_BUSY"
                  ? "DATA_CONFLICT"
                  : code === "GONE"
                    ? "DATA_GONE"
                    : code === "NOT_FOUND"
                      ? "DATA_NOT_FOUND"
                      : code === "INVALID"
                        ? "DATA_INVALID"
                        : writes.has(method)
                          ? "DATA_OUTCOME_UNKNOWN"
                          : "DATA_UNAVAILABLE",
          );
        }
        if (!body || typeof body !== "object" || Array.isArray(body))
          throw new DataFailure(
            writes.has(method) ? "DATA_OUTCOME_UNKNOWN" : "DATA_UNAVAILABLE",
          );
        return body;
      },
      writes.has(method),
    );
  }
}
