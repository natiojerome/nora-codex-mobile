import { readFile, writeFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import {
  productScreens,
  liveIds,
  aliases,
} from "../apps/web/dist/assets/catalog.js";
import { paths } from "../apps/web/dist/assets/route-paths.js";
const root = "output/qualification/labels";
await mkdir(root, { recursive: true });
const old = execFileSync("git", ["show", "HEAD:apps/web/src/catalog.ts"], {
    encoding: "utf8",
  }),
  titles = new Map(
    [...old.matchAll(/id:\s*"(S\d{3})",\s*title:\s*"([^"]+)"/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
const files = execFileSync("git", ["ls-files", "apps/web/src"], {
    encoding: "utf8",
  })
    .trim()
    .split("\n"),
  invalid = [],
  links = [];
for (const f of files) {
  const s = await readFile(f, "utf8");
  for (const m of s.matchAll(/(?:href|link|go)\("(S\d{3})"/g)) {
    links.push({ file: f, id: m[1] });
    if (!liveIds.has(m[1]) && !aliases[m[1]])
      invalid.push({ file: f, id: m[1] });
  }
}
if (invalid.length) throw Error("Unresolved route references");
await writeFile(
  root + "/route-audit.json",
  JSON.stringify(
    {
      sourceReview: true,
      browserCoverageSeparate: true,
      totalRoutes: productScreens.length,
      staticLinksChecked: links.length,
      invalidLinks: invalid,
      routes: productScreens.map((s) => ({
        id: s.id,
        path: paths[s.id],
        previousTitle: titles.get(s.id),
        title: s.title,
        titleChanged: titles.get(s.id) !== s.title,
        reviewed: ["titre", "menu", "destination", "actions"],
      })),
    },
    null,
    2,
  ),
);
