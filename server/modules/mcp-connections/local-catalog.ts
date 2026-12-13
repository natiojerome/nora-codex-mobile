import { readFile } from "node:fs/promises";
import { z } from "zod";
import type { LocalMcpCatalog } from "../../contracts/local-mcp.js";
const schema = z.strictObject({
  format: z.literal(1),
  discovery: z.literal("build-tools-list"),
  items: z
    .array(
      z.strictObject({
        id: z.string().max(80),
        resource: z.enum(["caddy", "ufw", "automations"]),
        name: z.string().max(80),
        serverName: z.string().max(100),
        version: z.string().max(40),
        transport: z.literal("stdio"),
        status: z.literal("not_exposed"),
        exposed: z.literal(false),
        description: z.string().max(2000),
        toolDetails: z
          .array(
            z.strictObject({
              name: z.string().max(100),
              description: z.string().max(4000),
              readOnly: z.boolean(),
              inputSchema: z.record(z.string(), z.unknown()),
              digest: z.string().regex(/^[a-f0-9]{64}$/),
            }),
          )
          .max(100),
      }),
    )
    .max(20),
});
export async function readLocalMcpCatalog(
  file = new URL("../../assets/local-mcps.json", import.meta.url),
): Promise<LocalMcpCatalog> {
  return schema.parse(JSON.parse(await readFile(file, "utf8")));
}
