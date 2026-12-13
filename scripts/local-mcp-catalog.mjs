import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { createHash } from "node:crypto";
import path from "node:path";
export async function localMcpCatalog() {
  const items = [];
  for (const [resource, name] of [
    ["caddy", "Caddy"],
    ["ufw", "Pare-feu UFW"],
    ["automations", "Tâches récurrentes"],
  ]) {
    const transport = new StdioClientTransport({
        command: process.execPath,
        args: [path.resolve("dist/native-admin/stdio.mjs"), "--catalog"],
        env: { NORA_ADMIN_RESOURCE: resource },
        stderr: "pipe",
      }),
      client = new Client({ name: "nora-local-catalog-builder", version: "2" });
    try {
      await client.connect(transport);
      const result = await client.listTools({}, { timeout: 5000 }),
        version = client.getServerVersion();
      if (!version || result.nextCursor || !result.tools.length)
        throw Error("Invalid local MCP catalogue");
      items.push({
        id: "local:" + resource,
        resource,
        name,
        serverName: version.name,
        version: version.version,
        transport: "stdio",
        status: "not_exposed",
        exposed: false,
        description:
          "MCP local d’administration : lecture, plan, application vérifiée, reçu durable et retour arrière. Ressources et droits limités par la politique opérateur.",
        toolDetails: result.tools.map((t) => {
          const readOnly = t.annotations?.readOnlyHint === true;
          return {
            name: t.name,
            description: t.description ?? "",
            readOnly,
            inputSchema: t.inputSchema,
            digest: createHash("sha256")
              .update(
                JSON.stringify([
                  t.name,
                  t.description ?? "",
                  readOnly,
                  t.inputSchema,
                ]),
              )
              .digest("hex"),
          };
        }),
      });
    } finally {
      await client.close();
      await transport.close();
    }
  }
  return { format: 1, discovery: "build-tools-list", items };
}
