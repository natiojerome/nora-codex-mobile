import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { versionAssets } from "../../apps/web/version-assets.mjs";

test("release URLs renew the complete static and lazy module graph deterministically", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "nora-web-versions-"));
  async function fixture(name, changed = false) {
    const dist = path.join(folder, name);
    await mkdir(path.join(dist, "assets"), { recursive: true });
    const files = {
      "package.json": JSON.stringify({ type: "module" }),
      "index.html":
        '<link href="/app.css"><script type="module" src="/assets/main.js"></script>',
      "app.css": '@import url("./theme.css");',
      "theme.css": "body { color: black; }",
      "assets/main.js": `import { value } from "./value.js";
export { value } from "./value.js";
export const example = 'import("./fake.js")';
export const lazy = () => import("./lazy.js");
export const result = value;
export const worker = new URL("./worker.mjs", import.meta.url);
worker.search = new URL(import.meta.url).search;`,
      "assets/value.js": `export const value = ${changed ? 2 : 1};`,
      "assets/lazy.js": 'export default "ready";',
      "assets/worker.mjs": "export {};",
    };
    for (const [file, contents] of Object.entries(files))
      await writeFile(path.join(dist, file), contents);
    return { dist, version: await versionAssets(dist) };
  }
  try {
    const first = await fixture("first"),
      same = await fixture("same"),
      next = await fixture("next", true);
    assert.equal(first.version, same.version);
    assert.notEqual(first.version, next.version);
    const html = await readFile(path.join(first.dist, "index.html"), "utf8");
    assert.ok(html.includes("/assets/main.js?v=" + first.version));
    assert.ok(html.includes("/app.css?v=" + first.version));
    assert.ok(
      (await readFile(path.join(first.dist, "app.css"), "utf8")).includes(
        "theme.css?v=" + first.version,
      ),
    );
    const entry = pathToFileURL(path.join(first.dist, "assets/main.js"));
    entry.searchParams.set("v", first.version);
    const loaded = await import(entry.href);
    assert.equal(loaded.value, 1);
    assert.equal(loaded.result, 1);
    assert.equal((await loaded.lazy()).default, "ready");
    assert.equal(loaded.example, 'import("./fake.js")');
    assert.equal(loaded.worker.searchParams.get("v"), first.version);
    const source = await readFile(entry, "utf8");
    assert.equal(source.match(/value\.js\?v=/g).length, 2);
    assert.ok(source.includes("lazy.js?v=" + first.version));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
