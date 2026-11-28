import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const root = path.resolve("design/explorations/onde/site"),
  out = "qualification/ui/onde";
await mkdir(out, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, "http://localhost"),
      f = path.resolve(
        root,
        "." + (u.pathname === "/" ? "/index.html" : u.pathname),
      );
    if (!f.startsWith(root + path.sep)) return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".css": "text/css",
        ".js": "text/javascript",
        ".png": "image/png",
        ".svg": "image/svg+xml",
        ".ttf": "font/ttf",
        ".ttf": "font/ttf",
      }[path.extname(f)] || "text/plain",
    );
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self';script-src 'self';style-src 'self';img-src 'self';connect-src 'none';base-uri 'none'",
    );
    res.end(await readFile(f));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  passed: false,
  prototype: true,
  apiCalls: 0,
  errors: [],
  geometry: [],
  checks: {},
};
try {
  const context = await browser.newContext(),
    page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") report.errors.push(m.text());
  });
  await context.route("**/ui/**", (r) => {
    report.apiCalls++;
    return r.abort();
  });
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [768, 1024],
    [1440, 900],
    [390, 500],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(origin, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const g = await page.evaluate(() => {
      const b = (s) => {
        const e = document.querySelector(s),
          r = e.getBoundingClientRect();
        return {
          x: r.x,
          y: r.y,
          w: r.width,
          h: r.height,
          r: r.right,
          b: r.bottom,
        };
      };
      return {
        width: innerWidth,
        height: innerHeight,
        header: b(".identity"),
        stream: b(".stream"),
        cassette: b(".cassette"),
        title: b(".heading"),
        post: b(".post"),
        body: b(".body"),
        author: b(".post-head"),
        input: b(".input-zone"),
        mic: b(".voice"),
        firstPortrait: b(".portrait"),
        identity: b(".identity"),
      };
    });
    for (const key of ["header", "post", "cassette"])
      expect(g[key].x).toBe(g.header.x);
    expect(g.title.x).toBe(g.body.x);
    expect(g.author.x).toBe(g.body.x);
    expect(g.input.h).toBe(48);
    expect(g.mic.h).toBe(48);
    expect(g.input.y).toBe(g.mic.y);
    expect(g.cassette.b).toBeLessThanOrEqual(height - 15);
    expect((await page.locator(".header > .icon").boundingBox()).x + 44).toBe(
      g.cassette.r,
    );
    expect(g.post.r).toBe(g.cassette.r);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const headerY = (await page.locator(".header").boundingBox()).y;
    await page
      .locator(".stream")
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    expect((await page.locator(".header").boundingBox()).y).toBe(headerY);
    report.geometry.push(g);
    await page.locator(".stream").evaluate((el) => (el.scrollTop = 0));
    await page.screenshot({
      path: out + "/conversation-" + width + "x" + height + ".png",
    });
    await page.locator("#draft").fill("Brouillon conservé");
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(page.locator("#panel")).toBeVisible();
    if (width === 390 && height === 844)
      await page.screenshot({ path: out + "/menu-390.png" });
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press("Tab");
      expect(
        await page
          .locator("#panel")
          .evaluate((el) => el.contains(document.activeElement)),
      ).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(page.locator("#draft")).toHaveValue("Brouillon conservé");
    await expect(
      page.getByRole("button", { name: "Menu", exact: true }),
    ).toBeFocused();
  }

  const alpha = await page.evaluate(async () => {
    const image = new Image();
    image.src = "assets/avatars.png";
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const a = (x, y) =>
      data[(Math.floor(y) * canvas.width + Math.floor(x)) * 4 + 3];
    const edges = [],
      centers = [];
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 4; col++) {
        const x = (col * canvas.width) / 4,
          y = (row * canvas.height) / 3;
        edges.push(a(x + 4, y + 4), a(x + canvas.width / 4 - 4, y + 4));
        centers.push(a(x + canvas.width / 8, y + canvas.height / 6));
      }
    return { width: canvas.width, height: canvas.height, edges, centers };
  });
  report.alpha = alpha;
  expect(alpha.edges.every((a) => a === 0)).toBe(true);
  expect(alpha.centers.every((a) => a === 255)).toBe(true);
  report.checks.realAlphaAllTwelveCells = true;
  const svgIcons = await page.evaluate(async () => {
    const ids = [
      "nora",
      "lin",
      "atlas",
      "iris",
      "milo",
      "oscar",
      "lea",
      "sacha",
      "alma",
      "jules",
      "zoe",
      "adam",
    ];
    const result = [];
    for (const id of ids) {
      const im = new Image();
      im.src = "assets/icons/" + id + ".svg";
      await im.decode();
      const c = document.createElement("canvas");
      c.width = 32;
      c.height = 32;
      const ctx = c.getContext("2d");
      ctx.drawImage(im, 0, 0);
      const d = ctx.getImageData(0, 0, 32, 32).data;
      let pixels = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) pixels++;
      result.push({ id, corner: d[3], pixels });
    }
    return result;
  });
  expect(svgIcons.every((i) => i.corner === 0 && i.pixels > 0)).toBe(true);
  report.icons = svgIcons;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/assets.html", { waitUntil: "networkidle" });
  await page.screenshot({
    path: out + "/transparent-assets-390.png",
    fullPage: true,
  });
  report.checks.twelveTransparentVectorIcons = true;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin, { waitUntil: "networkidle" });
  await page.getByRole("tab", { name: "Plan" }).click();
  await expect(page.locator(".plan-task")).toHaveCount(3);
  await page.locator(".plan-task").nth(1).click();
  await expect(page.locator(".plan-count")).toHaveText("2/3 étapes");
  await page.screenshot({ path: out + "/plan-390.png" });
  await page.getByRole("tab", { name: "Conversation" }).click();
  report.checks.conversationAndPlanLocalStates = true;

  report.checks.sharedAxesExactAndEqual48pxControls = true;
  report.checks.fixedChromeAndOverlayDraftAndFocus = true;
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole("button", { name: "Options du fil" }).click();
  await page.locator('#panel [data-action="rename"]').click();
  await page
    .locator('input[name="title"]')
    .fill("Un titre long qui doit rester dans sa colonne");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator(".model").click();
  await page.locator('[data-model="Compact"]').click();
  await page.getByRole("button", { name: "Appliquer dans la démo" }).click();
  await expect(page.locator(".model span")).toHaveText("Compact");
  await page.getByRole("button", { name: "Dicter une demande" }).click();
  await page.getByRole("button", { name: "Terminer la dictée" }).click();
  await expect(page.locator("#draft")).toHaveValue(/Prépare le prochain point/);
  report.checks.longTitleModelAndSimulatedVoice = true;
  expect(report.errors).toEqual([]);
  expect(report.apiCalls).toBe(0);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    out + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(
  JSON.stringify({
    passed: report.passed,
    checks: report.checks,
    viewports: report.geometry.length,
    errors: report.errors,
  }),
);
