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

const native = new URL("../dist/native-admin/", import.meta.url);
await mkdir(native, { recursive: true });
for (const [group, name] of [
  ["packages", "admin-core"],
  ["mcps", "reverse-proxy"],
  ["mcps", "firewall"],
  ["mcps", "automations"],
]) {
  const dest = new URL("node_modules/@nora/" + name + "/", native);
  await mkdir(dest, { recursive: true });
  await cp(
    new URL("../" + group + "/" + name + "/package.json", import.meta.url),
    new URL("package.json", dest),
  );
  await cp(
    new URL("../" + group + "/" + name + "/dist/", import.meta.url),
    new URL("dist/", dest),
    { recursive: true },
  );
}
await cp(
  new URL("../dist/server/app/local-admin.js", import.meta.url),
  new URL("main.js", native),
);
await cp(
  new URL("./admin-stdio.mjs", import.meta.url),
  new URL("stdio.mjs", native),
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
