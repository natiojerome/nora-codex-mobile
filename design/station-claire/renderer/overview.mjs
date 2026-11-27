// Package existing screen PNGs into a browseable overview, without altering source images.
import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const inv = JSON.parse(
  await readFile(path.join(root, "inventaire.json"), "utf8"),
);
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const ids = ["S003", "S021", "S006"];
const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#eef2ff;color:#1c233b;font-family:Arial;padding:28px}h1{margin:0 0 6px;font-size:26px}p{margin:0 0 24px;color:#707893;font-size:14px}.grid{display:flex;gap:24px;align-items:flex-start}.tile{width:360px}.tile h2{font-size:14px;margin:0 0 12px}.tile img{width:360px;display:block;border:1px solid #d7dff3;border-radius:16px;box-shadow:0 4px 16px #8b99bf18}footer{margin-top:18px;font-size:11px;color:#727f9b}</style><h1>Nora · Station claire</h1><p>128 écrans · même système visuel · maquettes statiques, données d’exemple</p><div class="grid">${ids.map((id) => `<section class="tile"><h2>${id} · ${escape(inv.screens.find((s) => s.id === id).title)}</h2><img src="ecrans/${id}.png"></section>`).join("")}</div><footer>Voix et clavier · logo commun · drone Nora · métadonnées compactes · modèles, skills et Prompts distincts</footer></html>`;
const server = createServer(async (req, res) => {
  try {
    if (req.url === "/") {
      res.setHeader("Content-Type", "text/html;charset=utf-8");
      res.end(html);
    } else if (/^\/ecrans\/S\d{3}\.png$/.test(req.url)) {
      res.setHeader("Content-Type", "image/png");
      res.end(await readFile(path.join(root, req.url.slice(1))));
    } else res.writeHead(404).end();
  } catch {
    res.writeHead(500).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1184, height: 950 },
    deviceScaleFactor: 1,
  });
  await page.goto(`http://127.0.0.1:${server.address().port}`, {
    waitUntil: "networkidle",
  });
  if (
    !(await page
      .locator("img")
      .evaluateAll((imgs) => imgs.every((i) => i.complete && i.naturalWidth)))
  )
    throw Error("Missing preview");
  await page.screenshot({
    path: path.join(root, "apercu.png"),
    fullPage: true,
  });
  await writeFile(path.join(root, "apercu.html"), html);
  console.log("Overview exported");
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}
