import { versionAssets } from "./version-assets.mjs";
import { createHash } from "node:crypto";
import { cp, mkdir, writeFile, readFile } from "node:fs/promises";
import { paths } from "./dist/assets/route-paths.js";
import { productScreens } from "./dist/assets/catalog.js";
const design = new URL(
  "../../design/station-claire/renderer/",
  import.meta.url,
);
const assets = new URL("./dist/assets/", import.meta.url);
await mkdir(assets, { recursive: true });
for (const file of [
  "index.html",
  "sw.js",
  "manifest.webmanifest",
  "styles.css",
  "layout.css",
  "aurore.css",
  "onde.css",
  "conversation-work.css",
  "desktop.css",
  "controls.css",
])
  await cp(
    new URL(file, import.meta.url),
    new URL("./dist/" + file, import.meta.url),
  );
for (const file of ["drone.png", "logo.png"])
  await cp(new URL("assets/" + file, design), new URL(file, assets));
for (const file of ["icons", "identity"])
  await cp(new URL(file + ".mjs", design), new URL(file + ".js", assets));
await cp(
  new URL("./assets/avatars.png", import.meta.url),
  new URL("avatars.png", assets),
);
await cp(new URL("tokens.css", design), new URL("design.css", assets));
await writeFile(
  new URL("catalog.json", assets),
  JSON.stringify(productScreens),
);
await writeFile(
  new URL("coverage.json", assets),
  JSON.stringify({
    screens: productScreens.length,
    generatedAt: new Date().toISOString(),
    views: productScreens.map((s) => ({
      id: s.id,
      title: s.title,
      mode: "product",
      route:
        "https://dev.natio.re" +
        (s.id === "S021"
          ? "/conversation"
          : paths[s.id].replace(/:[a-z]+/g, "selection")),
    })),
  }),
);
console.log(
  "Nora: " + productScreens.length + " product routes; no preview bundle",
);

for (const weight of ["400", "600", "700"])
  await cp(
    new URL(`./assets/space-${weight}.ttf`, import.meta.url),
    new URL(`space-${weight}.ttf`, assets),
  );

await cp(
  new URL("./assets/OFL-Space-Grotesk.txt", import.meta.url),
  new URL("OFL-Space-Grotesk.txt", assets),
);

await cp(
  new URL("./assets/portraits/", import.meta.url),
  new URL("portraits/", assets),
  { recursive: true, filter: (source) => !source.endsWith(".png") },
);

// Publish the same checked-in installer; GitHub remains the default download source.
const ubuntuInstaller = new URL("../../deploy/ubuntu/", import.meta.url);
const bootstrapHelper = await readFile(
  new URL("bootstrap.py", ubuntuInstaller),
);
const bootstrapHash = createHash("sha256")
  .update(bootstrapHelper)
  .digest("hex");
await mkdir(new URL("./dist/install/", import.meta.url), { recursive: true });
await writeFile(
  new URL("./dist/install/bootstrap.py", import.meta.url),
  bootstrapHelper,
);
const bootstrapEntry = await readFile(
  new URL("../../install.sh", import.meta.url),
  "utf8",
);
if (!bootstrapEntry.includes(bootstrapHash)) {
  throw new Error(
    "install.sh helper SHA256 is stale; update it from deploy/ubuntu/bootstrap.py",
  );
}
await writeFile(new URL("./dist/install.sh", import.meta.url), bootstrapEntry);

// Browser dependencies are served locally with their notices, never through a CDN.
const vendor = new URL("vendor/", assets);
await mkdir(vendor, { recursive: true });
for (const [source, target] of [
  ["marked/lib/marked.esm.js", "marked.js"],
  ["fflate/esm/browser.js", "fflate.js"],
  ["dompurify/dist/purify.es.mjs", "purify.js"],
]) {
  const code = await readFile(
    new URL("../../node_modules/" + source, import.meta.url),
    "utf8",
  );
  await writeFile(
    new URL(target, vendor),
    code.replace(/^\/\/# sourceMappingURL=.*$/gm, ""),
  );
}
await cp(
  new URL("../../node_modules/fflate/LICENSE", import.meta.url),
  new URL("fflate-LICENSE.txt", vendor),
);
await cp(
  new URL("../../node_modules/marked/LICENSE", import.meta.url),
  new URL("marked-LICENSE.txt", vendor),
);
await cp(
  new URL("../../node_modules/dompurify/LICENSE", import.meta.url),
  new URL("DOMPurify-LICENSE.txt", vendor),
);

await cp(
  new URL("../../node_modules/dompurify/LICENSE-MPL", import.meta.url),
  new URL("DOMPurify-LICENSE-MPL.txt", vendor),
);

// PDF parser/worker/resources stay outside the initial chat module graph.
const pdfSource = new URL("../../node_modules/pdfjs-dist/", import.meta.url),
  pdfTarget = new URL("pdfjs/", vendor);
await mkdir(pdfTarget, { recursive: true });
// Workers do not share Window globals. Prepend the same self-contained helper
// that the reader uses, before the distributed worker executes any PDF.js code.
const workerCompat =
  "// Nora: compatibility prelude added before the unmodified PDF.js worker.\n" +
  (await readFile(new URL("pdf-compat.js", assets), "utf8")).replace(
    /^export /gm,
    "",
  ) +
  "\nensurePromiseResolvers();\n";
for (const name of ["pdf", "pdf.worker"]) {
  const code = await readFile(
    new URL(`legacy/build/${name}.min.mjs`, pdfSource),
    "utf8",
  );
  await writeFile(
    new URL(name + ".mjs", pdfTarget),
    (name === "pdf.worker" ? workerCompat : "") +
      code.replace(/^\/\/# sourceMappingURL=.*$/gm, ""),
  );
}
for (const folder of ["cmaps", "standard_fonts", "iccs", "wasm"])
  await cp(new URL(folder + "/", pdfSource), new URL(folder + "/", pdfTarget), {
    recursive: true,
  });
await cp(new URL("LICENSE", pdfSource), new URL("LICENSE", pdfTarget));

const { build } = await import("esbuild");
const { fileURLToPath: asPath } = await import("node:url");
// Keep named source modules for compatibility and diagnostics. Only main is on the critical path.
await build({
  entryPoints: [
    "main",
    "store",
    "chat-content",
    "chat-media",
    "state",
    "conversations",
    "route-paths",
    "pdf-reader",
    "actions",
    "api",
    "catalog",
    "engine-setup",
    "execution",
    "overlays",
    "remote-data",
    "router",
    "settings",
    "team-model",
  ].map((f) => asPath(new URL(f + ".js", assets))),
  splitting: true,
  outdir: asPath(assets),
  allowOverwrite: true,
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: true,
  external: ["*.mjs", "./vendor/fflate.js"],
  legalComments: "inline",
});
await versionAssets(new URL("./dist/", import.meta.url));
