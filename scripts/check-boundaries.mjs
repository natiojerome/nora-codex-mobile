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

// Workspaces communicate through declared package exports, never source paths.
const { readFile: readManifest } = await import("node:fs/promises");
for (const group of ["packages", "mcps"]) {
  const base = path.resolve(root, "..", group);
  for (const entry of await readdir(base, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const directory = path.join(base, entry.name);
    const manifest = JSON.parse(
      await readManifest(path.join(directory, "package.json"), "utf8"),
    );
    const dependencies = new Set(
      Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }),
    );
    const inspect = async (folder) => {
      for (const item of await readdir(folder, { withFileTypes: true })) {
        const filename = path.join(folder, item.name);
        if (item.isDirectory()) {
          await inspect(filename);
          continue;
        }
        if (!filename.endsWith(".ts")) continue;
        const source = await readFile(filename, "utf8");
        for (const match of source.matchAll(
          /(?:from\s+|import\s*)['"]([^'"]+)['"]/g,
        )) {
          const spec = match[1];
          if (spec.startsWith(".")) {
            const relative = path.relative(
              directory,
              path.resolve(path.dirname(filename), spec),
            );
            if (relative.startsWith("..") || path.isAbsolute(relative))
              throw Error("Cross-workspace source import: " + filename);
          } else if (!spec.startsWith("node:")) {
            const name = spec.startsWith("@")
              ? spec.split("/").slice(0, 2).join("/")
              : spec.split("/")[0];
            if (!dependencies.has(name))
              throw Error("Undeclared dependency " + name + " in " + filename);
            if (
              group === "mcps" &&
              ["@nora/firewall", "@nora/reverse-proxy"].includes(name)
            )
              throw Error("MCP implementation dependency: " + filename);
          }
        }
      }
    };
    await inspect(path.join(directory, "src"));
  }
}
console.log("Workspace dependency boundaries verified");
