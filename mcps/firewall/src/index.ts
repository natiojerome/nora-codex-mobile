import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { failure, readSnapshot } from "@nora/admin-core";
import { firewallSnapshot } from "./observer.js";
import { firewallChange, plan } from "./plans.js";

export function createServer(read: () => Promise<unknown>) {
  const server = new McpServer({ name: "nora-firewall", version: "0.1.0" });
  server.registerTool(
    "firewall_status",
    {
      description: "Read UFW rules. Does not verify Docker exposure.",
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
          ...firewallSnapshot.parse(await read()),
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
    "firewall_plan",
    {
      description:
        "Prepare a non-executable preview. Does not change system state or grant approval.",
      inputSchema: firewallChange,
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
    process.env.NORA_FIREWALL_SOCKET ?? "/run/nora-firewall/observer.sock";
  return createServer(() => readSnapshot(socket));
}
