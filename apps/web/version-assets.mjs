import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { init, parse } from "es-module-lexer/minimal";

// A release changes the identity of the complete module graph, including lazy imports.
// Parse JavaScript so text/code examples embedded in strings are never rewritten.
export async function versionAssets(dist) {
  if (dist instanceof URL) dist = fileURLToPath(dist);
  const files = [];
  async function collect(folder, prefix = "") {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const name = prefix + entry.name;
      if (entry.isDirectory())
        await collect(path.join(folder, entry.name), name + "/");
      else if (
        /\.(?:js|mjs|css)$/.test(name) ||
        ["index.html", "assets/catalog.json"].includes(name)
      )
        files.push(name);
    }
  }
  await collect(dist);
  const originals = new Map();
  const hash = createHash("sha256").update(
    await readFile(new URL(import.meta.url)),
  );
  for (const name of files.sort()) {
    const source = await readFile(path.join(dist, name), "utf8");
    originals.set(name, source);
    hash
      .update(name + "\0")
      .update(source)
      .update("\0");
  }
  const version = hash.digest("hex").slice(0, 20);
  const suffix = "?v=" + version;
  for (const [name, source] of originals) {
    let output = source;
    if (/^assets\/[^/]+\.js$/.test(name)) {
      await init();
      const [imports] = parse(source);
      const edits = imports
        .filter(
          (entry) => entry.n && /^\.\.?\/[^?#]+\.(?:js|mjs)$/.test(entry.n),
        )
        .map((entry) => ({
          end: entry.d < 0 ? entry.e : entry.e - 1,
          value: suffix,
        }));
      for (const edit of edits.sort((a, b) => b.end - a.end))
        output =
          output.slice(0, edit.end) + edit.value + output.slice(edit.end);
    } else if (name === "index.html") {
      output = source.replace(
        /((?:src|href)=["'])(\/[^"'?]+\.(?:js|css))(["'])/g,
        "$1$2" + suffix + "$3",
      );
    } else if (name.endsWith(".css")) {
      output = source.replace(
        /(url\(["']?)([^"')?]+\.css)(["']?\))/g,
        "$1$2" + suffix + "$3",
      );
    }
    if (output !== source) await writeFile(path.join(dist, name), output);
  }
  await writeFile(
    path.join(dist, "build.json"),
    JSON.stringify({ version }) + "\n",
  );
  return version;
}
