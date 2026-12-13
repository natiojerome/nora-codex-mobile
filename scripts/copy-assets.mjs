import { localMcpCatalog } from "./local-mcp-catalog.mjs";
import { cp, mkdir, writeFile } from "node:fs/promises";
const target = new URL(
  "../dist/server/modules/storage/postgres/migrations/",
  import.meta.url,
);
await mkdir(target, { recursive: true });
await cp(
  new URL("../server/modules/storage/postgres/migrations/", import.meta.url),
  target,
  { recursive: true },
);

const catalogTarget = new URL(
  "../dist/server/assets/local-mcps.json",
  import.meta.url,
);
await mkdir(new URL("./", catalogTarget), { recursive: true });
await writeFile(
  catalogTarget,
  JSON.stringify(await localMcpCatalog(), null, 2) + "\n",
);
