import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
const root = path.resolve(new URL("../server/", import.meta.url).pathname);
let count = 0;
async function walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, e.name);
    if (e.isDirectory()) await walk(file);
    else if (file.endsWith(".ts")) {
      const rel = path.relative(root, file).split(path.sep),
        source = await readFile(file, "utf8");
      for (const match of source.matchAll(
        /(?:from\s+|import\s*)['"]([^'"]+)['"]/g,
      )) {
        const name = match[1];
        count++;
        if (!name.startsWith(".")) {
          if (
            ["core", "contracts"].includes(rel[0]) &&
            !name.startsWith("node:")
          )
            throw Error(`Business layer imports ${name}: ${file}`);
          continue;
        }
        const dest = path
          .relative(root, path.resolve(path.dirname(file), name))
          .split(path.sep);
        if (dest[0] === "..") throw Error("Cross-root dependency: " + file);
        if (rel[0] === "contracts" && dest[0] !== "contracts")
          throw Error("Contract dependency: " + file);
        if (rel[0] === "core" && !["core", "contracts"].includes(dest[0]))
          throw Error("Core dependency: " + file);
        if (
          rel[0] === "application" &&
          !["core", "contracts", "application"].includes(dest[0])
        )
          throw Error("Application imports an implementation: " + file);
        if (
          rel[0] === "modules" &&
          !(
            dest[0] === "contracts" ||
            dest[0] === "core" ||
            (dest[0] === "modules" && dest[1] === rel[1])
          )
        )
          throw Error("Cross-module dependency: " + file);
      }
    }
  }
}
await walk(root);
console.log(`${count} dependency boundaries verified`);
