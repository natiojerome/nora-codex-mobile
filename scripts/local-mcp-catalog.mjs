import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import path from "node:path";
export async function localMcpCatalog() {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.resolve("mcps/reverse-proxy/dist/main.js")],
    env: { PATH: process.env.PATH ?? "" },
    stderr: "pipe",
  });
  const client = new Client({
    name: "nora-local-catalog-builder",
    version: "1.0.0",
  });
  try {
    await client.connect(transport);
    const result = await client.listTools({}, { timeout: 5000 });
    if (result.nextCursor || !result.tools.length)
      throw Error("Unexpected local Caddy catalogue");
    const version = client.getServerVersion();
    if (!version) throw Error("Missing local MCP identity");
    return {
      format: 1,
      discovery: "build-tools-list",
      items: [
        {
          id: "local:caddy",
          name: "Caddy",
          serverName: version.name,
          version: version.version,
          transport: "stdio",
          status: "not_exposed",
          exposed: false,
          description:
            "Module MCP local de lecture du Caddyfile et de préparation d’aperçus. Non raccordé à Nora ; aucun changement applicable et aucune vérification du runtime ou de HTTPS.",
          toolDetails: result.tools.map((t) => ({
            name: t.name,
            description: t.description ?? "",
            readOnly: t.annotations?.readOnlyHint === true,
          })),
        },
      ],
    };
  } finally {
    await client.close();
    await transport.close();
  }
}
