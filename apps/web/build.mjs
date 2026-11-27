import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { getScreen } from "../../design/station-claire/renderer/screens.mjs";
const design = new URL("../../design/station-claire/", import.meta.url);
const assets = new URL("./dist/assets/", import.meta.url);
await mkdir(assets, { recursive: true });
for (const file of ["index.html", "styles.css"])
  await cp(
    new URL(file, import.meta.url),
    new URL("./dist/" + file, import.meta.url),
  );
for (const file of ["drone.png", "logo.png"])
  await cp(new URL("renderer/assets/" + file, design), new URL(file, assets));
await cp(
  new URL("renderer/components.mjs", design),
  new URL("design-kit.js", assets),
);
const inventory = JSON.parse(
  await readFile(new URL("inventaire.json", design), "utf8"),
);
const routes = JSON.parse(
  await readFile(new URL("transitions.json", design), "utf8"),
);
const rules = new Map();
function externalizeStyles(html) {
  return html
    .replace(/style="([^"]*)"/g, (_match, css) => {
      if (!rules.has(css)) rules.set(css, `catalog-style-${rules.size}`);
      // Use a wrapper attribute, then merge when an element already has a class.
      return `data-style-class="${rules.get(css)}"`;
    })
    .replace(/<[^>]+>/g, (tag) => {
      const cls = / data-style-class="([^"]+)"/.exec(tag);
      if (!cls) return tag;
      const clean = tag.replace(cls[0], "");
      return /class="/.test(clean)
        ? clean.replace('class="', `class="${cls[1]} `)
        : clean.replace(/>$/, ` class="${cls[1]}">`);
    });
}
const screens = inventory.screens.map((meta) => ({
  ...meta,
  html: externalizeStyles(getScreen(meta).html),
  destinations:
    routes.screens.find((r) => r.from === meta.id)?.destinations ?? [],
}));
if (screens.length !== 128 || new Set(screens.map((s) => s.id)).size !== 128)
  throw Error("Incomplete screen catalogue");
await writeFile(new URL("catalog.json", assets), JSON.stringify(screens));
await writeFile(
  new URL("design.css", assets),
  (await readFile(new URL("renderer/tokens.css", design), "utf8")) +
    "\n" +
    [...rules].map(([css, cls]) => `.${cls}{${css}}`).join("\n"),
);
console.log(
  `Station claire: ${screens.length} screen routes, shared assets/components, no inline styles`,
);
// The coverage manifest describes UI integration; it never claims absent backend services.
const { liveIds } = await import(
  new URL("./dist/assets/catalog.js", import.meta.url)
);
const local = new Set([
  "S067",
  "S068",
  "S069",
  "S079",
  "S080",
  "S081",
  "S082",
  "S100",
  "S109",
  "S110",
  "S111",
  "S112",
  "S113",
  "S114",
  "S115",
  "S128",
]);
const connected = new Set([
  "S008",
  "S010",
  "S011",
  "S012",
  "S061",
  "S121",
  "S055",
  "S060",
  "S001",
  "S002",
  "S003",
  "S004",
  "S005",
  "S007",
  "S009",
  "S013",
  "S016",
  "S019",
  "S020",
  "S021",
  "S022",
  "S023",
  "S024",
  "S037",
  "S039",
  "S040",
  "S041",
  "S042",
  "S083",
  "S085",
  "S088",
  "S089",
  "S094",
  "S095",
  "S096",
  "S097",
  "S120",
  "S122",
]);
const coverage = screens.map((s) => ({
  id: s.id,
  title: s.title,
  domain: s.domain,
  mode: !liveIds.has(s.id)
    ? "preview"
    : local.has(s.id)
      ? "local"
      : connected.has(s.id)
        ? "connected"
        : "state",
  route: `https://dev.natio.re/#/${s.id}`,
  designRoute: `https://dev.natio.re/#/${s.id}?design=1`,
}));
await writeFile(
  new URL("coverage.json", assets),
  JSON.stringify({
    screens: 128,
    generatedAt: new Date().toISOString(),
    views: coverage,
  }),
);
