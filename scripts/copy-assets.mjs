import { cp, mkdir } from "node:fs/promises";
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
