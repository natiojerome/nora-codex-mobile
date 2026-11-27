import { cp, mkdir } from "node:fs/promises";
await mkdir(new URL("./dist/assets/", import.meta.url), { recursive: true });
for (const file of ["index.html", "styles.css"])
  await cp(
    new URL("./" + file, import.meta.url),
    new URL("./dist/" + file, import.meta.url),
  );
for (const file of ["equipe.png", "nora.png"])
  await cp(
    new URL(
      "../../design/interfaces-detaillees/renderer/assets/" + file,
      import.meta.url,
    ),
    new URL("./dist/assets/" + file, import.meta.url),
  );
