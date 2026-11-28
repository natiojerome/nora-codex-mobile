import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const root = path.resolve("design/explorations/circuit/site"),
  out = "qualification/ui/circuit";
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
        header: b(".header"),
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
    expect(g.header.r).toBe(g.cassette.r);
    expect(g.post.r).toBe(g.cassette.r);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const headerY = g.header.y;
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
