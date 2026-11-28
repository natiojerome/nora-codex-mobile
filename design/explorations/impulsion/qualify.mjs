import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const root = path.resolve("design/explorations/impulsion/site"),
  out = "qualification/ui/impulsion";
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
      }[path.extname(f)] || "application/octet-stream",
    );
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; frame-src 'self'; connect-src 'none'; base-uri 'none'",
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
  source: "actual HTML/CSS",
  apiCalls: 0,
  errors: [],
  checks: {},
  screens: [],
};
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.route("**/ui/**", (r) => {
    report.apiCalls++;
    return r.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /Content Security Policy|Refused to/.test(m.text())
    )
      report.errors.push(m.text());
  });
  for (const [width, height] of [
    [320, 568],
    [360, 760],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (const view of ["today", "conversation", "projects", "team"]) {
      await page.goto(origin + "/?screen=" + view);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const textarea = await page.locator("#draft").boundingBox();
      expect(textarea.y + textarea.height).toBeLessThanOrEqual(height);
      const header = await page.locator(".pagehead").boundingBox();
      await page
        .locator(".content")
        .evaluate((el) => (el.scrollTop = el.scrollHeight));
      expect((await page.locator(".pagehead").boundingBox()).y).toBe(header.y);
      if (view === "projects") {
        const tools = await page.locator(".header-tools").boundingBox();
        expect(tools.y + tools.height).toBeLessThan(height - 120);
      }
      if (width === 390 || width === 320) {
        await page.locator(".content").evaluate((el) => (el.scrollTop = 0));
        const file = out + "/" + view + "-" + width + ".png";
        await page.screenshot({ path: file });
        report.screens.push(file);
      }
    }
  }
  report.checks.fixedChromeAndComposerFiveViewports = true;
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(origin + "/?screen=conversation");
  await page.locator("#draft").fill("Brouillon conservé");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.locator("#panel")).toBeVisible();
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    expect(
      await page
        .locator("#panel")
        .evaluate((el) => el.contains(document.activeElement)),
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(page.locator("#draft")).toHaveValue("Brouillon conservé");
  report.checks.overlayKeepsDraftAndFocusTrap = true;
  await page.getByRole("button", { name: "Renommer la conversation" }).click();
  await page
    .getByRole("textbox", { name: "Titre de conversation" })
    .fill("Un titre très long pour qualifier le téléphone de Jérôme");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.locator("h1")).toHaveText(
    "Un titre très long pour qualifier le téléphone de Jérôme",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator('.dock [data-action="models"]').click();
  await page.locator("#model-search").fill("Compact");
  await expect(page.locator(".modelrow")).toHaveCount(1);
  await page.locator('[data-model="Compact"]').click();
  await page.getByRole("button", { name: "Appliquer dans la démo" }).click();
  await expect(page.locator(".model span")).toHaveText("Compact");
  report.checks.modelsAndLongTitle = true;
  await page.getByRole("button", { name: "Dicter une demande" }).click();
  await page.getByRole("button", { name: "Terminer la dictée" }).click();
  await expect(page.locator("#draft")).toHaveValue(/Prépare le prochain point/);
  report.checks.simulatedVoiceExplicitAndDraftRetained = true;
  await page.goto(origin + "/?screen=projects");
  await page.locator("#project-search").fill("Natio");
  await expect(page.locator(".project-row")).toHaveCount(1);
  await page.locator("#project-search").fill("");
  await page.getByRole("button", { name: "En pause", exact: true }).click();
  await expect(page.locator(".project-row")).toHaveCount(1);
  report.checks.projectSearchAndFilters = true;
  await page.setViewportSize({ width: 1200, height: 930 });
  for (const file of ["board.html", "board-commandes.html"]) {
    await page.goto(origin + "/" + file, { waitUntil: "networkidle" });
    await page.screenshot({
      path: out + "/" + file.replace(".html", ".png"),
      fullPage: true,
    });
  }
  expect(report.apiCalls).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    out + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
