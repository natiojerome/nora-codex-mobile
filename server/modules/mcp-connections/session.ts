import {
  Client,
  StreamableHTTPClientTransport,
  type OAuthClientProvider,
} from "@modelcontextprotocol/client";
import { McpConnectionFailure } from "../../contracts/mcp-connections.js";
let activeRequests = 0;
/** Shared MCP transport for integrated services and arbitrary remote connections. */
export async function withMcpSession<T>(
  r: {
    url: string;
    auth: "none" | "bearer" | "oauth";
    token?: string | undefined;
  },
  transportFetch: typeof fetch,
  provider: OAuthClientProvider | undefined,
  work: (client: Client) => Promise<T>,
  onSent?: () => void | Promise<void>,
  signal?: AbortSignal,
  maximumResponse = 2 * 1024 * 1024,
): Promise<T> {
  if (activeRequests >= 4) throw new McpConnectionFailure("LIMIT");
  activeRequests++;
  try {
    const deadline = AbortSignal.any([
      AbortSignal.timeout(16000),
      ...(signal ? [signal] : []),
    ]);
    let calls = 0;
    const fetcher: typeof fetch = async (input, init) => {
      if (deadline.aborted) throw new McpConnectionFailure("DENIED");
      const target = String(input instanceof Request ? input.url : input);
      const endpoint = target === r.url;
      if (endpoint && typeof init?.body === "string") {
        const message = JSON.parse(init.body) as { method?: string };
        if (message.method === "tools/call") {
          if (++calls > 1) throw new McpConnectionFailure("OUTCOME_UNKNOWN");
          await onSent?.();
        }
      }
      const response = await transportFetch(input, {
        ...init,
        redirect: "error",
        signal: AbortSignal.any([
          deadline,
          ...(init?.signal ? [init.signal] : []),
        ]),
      });
      if (
        endpoint &&
        r.auth !== "oauth" &&
        [401, 403].includes(response.status)
      )
        throw new McpConnectionFailure("AUTH_REQUIRED");
      if (response.status >= 300 && response.status < 400)
        throw new McpConnectionFailure("DENIED");
      if (response.status === 413) throw new McpConnectionFailure("INVALID");
      if (!response.body) return response;
      const reader = response.body.getReader();
      let bytes = 0;
      const bounded = new Response(
        new ReadableStream<Uint8Array>({
          async pull(controller) {
            try {
              const next = await reader.read();
              if (next.done) {
                controller.close();
                return;
              }
              bytes += next.value.byteLength;
              if (bytes > maximumResponse) {
                await reader.cancel().catch(() => {});
                controller.error(new McpConnectionFailure("LIMIT"));
                return;
              }
              controller.enqueue(next.value);
            } catch (e) {
              controller.error(e);
            }
          },
          cancel() {
            return reader.cancel();
          },
        }),
        { status: response.status, headers: response.headers },
      );
      return response.headers.get("content-type")?.includes("text/event-stream")
        ? bounded
        : new Response(await bounded.arrayBuffer(), {
            status: response.status,
            headers: response.headers,
          });
    };
    const transport = new StreamableHTTPClientTransport(new URL(r.url), {
      fetch: fetcher,
      redirectPolicy: "follow",
      requestInit: {
        redirect: "error",
        ...(r.auth === "bearer"
          ? { headers: { Authorization: "Bearer " + r.token } }
          : {}),
      },
      ...(provider ? { authProvider: provider } : {}),
      reconnectionOptions: {
        maxRetries: 0,
        initialReconnectionDelay: 1000,
        maxReconnectionDelay: 1000,
        reconnectionDelayGrowFactor: 1,
      },
    });
    const client = new Client(
      { name: "nora", version: "0.1.0" },
      { capabilities: {} },
    );
    client.onerror = () => {};
    try {
      await client.connect(transport);
      return await work(client);
    } finally {
      await client.close().catch(() => {});
    }
  } finally {
    activeRequests--;
  }
}
