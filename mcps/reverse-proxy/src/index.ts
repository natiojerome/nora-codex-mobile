import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { failure, readSnapshot } from "@nora/admin-core";
import { proxySnapshot } from "./observer.js";
import { proxyChange, plan } from "./plans.js";

export function createServer(read: () => Promise<unknown>) {
  const server = new McpServer({
    name: "nora-reverse-proxy",
    version: "0.1.0",
  });
  server.registerTool(
    "proxy_status",
    {
      description:
        "List domains from the Caddyfile on disk. Does not verify running configuration or HTTPS.",
      inputSchema: z.strictObject({}),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: false,
      },
    },
    async () => {
      try {
        const state = {
          ...proxySnapshot.parse(await read()),
          capabilities: { apply: false, rollback: false },
        };
        return {
          content: [{ type: "text" as const, text: JSON.stringify(state) }],
          structuredContent: state,
        };
      } catch (error) {
        return {
          isError: true,
          content: [
            { type: "text" as const, text: JSON.stringify(failure(error)) },
          ],
        };
      }
    },
  );
  server.registerTool(
    "proxy_plan",
    {
      description:
        "Prepare a non-executable preview. Does not change system state or grant approval.",
      inputSchema: proxyChange,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: false,
      },
    },
    async (input) => {
      try {
        const draft = plan(await read(), input);
        return {
          content: [{ type: "text" as const, text: JSON.stringify(draft) }],
          structuredContent: draft,
        };
      } catch (error) {
        return {
          isError: true,
          content: [
            { type: "text" as const, text: JSON.stringify(failure(error)) },
          ],
        };
      }
    },
  );
  return server;
}
export function configuredServer() {
  const socket =
    process.env.NORA_PROXY_SOCKET ?? "/run/nora-reverse-proxy/observer.sock";
  return createServer(() => readSnapshot(socket));
}
