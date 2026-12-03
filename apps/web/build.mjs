import { cp, mkdir, writeFile } from "node:fs/promises";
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
