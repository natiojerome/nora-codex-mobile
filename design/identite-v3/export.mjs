// Render the editable SVG matte into a portable transparent PNG. No pixel array editing.
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
const svg = await readFile("design/identite-v3/avatars.svg"),
  browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1448, height: 1086 },
    deviceScaleFactor: 1,
  });
  await page.setContent(
    '<html><head><style>html,body{margin:0;background:transparent}img{display:block;width:1448px;height:1086px}</style></head><body><img src="data:image/svg+xml;base64,' +
      svg.toString("base64") +
      '"></body></html>',
  );
  await page.locator("img").evaluate((image) => image.decode());
  await page.screenshot({
    path: "design/identite-v3/avatars.png",
    omitBackground: true,
  });
} finally {
  await browser.close();
}
