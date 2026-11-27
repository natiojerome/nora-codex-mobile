import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
const folder = path.resolve("design/explorations/orbite/site"),
  out = path.resolve("qualification/ui/orbite");
const server = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, "http://localhost"),
      f = path.resolve(
        folder,
        "." + (u.pathname === "/" ? "/index.html" : u.pathname),
      );
    if (!f.startsWith(folder + path.sep)) return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".css": "text/css",
        ".js": "text/javascript",
        ".png": "image/png",
        ".ttf": "font/ttf",
        ".txt": "text/plain",
      }[path.extname(f)] || "application/octet-stream",
    );
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'self'",
    );
    res.end(await readFile(f));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  passed: false,
  prototype: true,
  apiCalls: 0,
  errors: [],
  screens: [],
  checks: {},
};
try {
  await mkdir(out, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 360, height: 780 },
    permissions: ["clipboard-read", "clipboard-write"],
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
  const ready = async () => {
    await page.locator("body.ready").waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  const shot = async (name) => {
    await ready();
    await page.evaluate(
      () =>
        document.activeElement instanceof HTMLElement &&
        document.activeElement.blur(),
    );
    const file = path.join(out, name + ".png");
    await page.screenshot({ path: file });
    report.screens.push(path.relative(process.cwd(), file));
  };
  for (const [width, height] of [
    [320, 568],
    [360, 780],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (const view of [
      "conversation",
      "home",
      "threads",
      "projects",
      "prompts",
      "settings",
      "connections",
    ]) {
      await page.goto(origin + "/#" + view);
      await ready();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(
        await page
          .locator(".page")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      ).toBe(true);
      const imgs = await page
        .locator("img")
        .evaluateAll((xs) => xs.every((i) => i.complete && i.naturalWidth > 0));
      expect(imgs).toBe(true);
      if (width === 360 || width === 320) await shot(view + "-" + width);
      if (width === 1440 && view === "conversation") await shot("desktop");
    }
    await page.goto(origin + "/#conversation");
    await ready();
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const menu = page.locator("#sheet");
    await expect(menu).toBeVisible();
    expect(
      await menu
        .locator(".sheet-body")
        .evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
    ).toBe(true);
    await expect(menu.locator(".menu-main a")).toHaveCount(3);
    await expect(menu.locator(".menu-tools a")).toHaveCount(3);
    if (width === 360 || width === 320) await shot("menu-" + width);
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(
        await menu.evaluate((e) => e.contains(document.activeElement)),
      ).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(menu).not.toBeVisible();
    await page.locator(".model-trigger").click();
    await expect(page.locator("#sheet.models")).toBeVisible();
    const apply = await page
      .getByRole("button", { name: "Utiliser ce modèle", exact: true })
      .boundingBox();
    expect(apply.y + apply.height).toBeLessThanOrEqual(height);
    const effort = await page.locator(".effort .segments").boundingBox(),
      footer = await page.locator("#sheet .sheet-footer").boundingBox();
    expect(effort.y + effort.height).toBeLessThanOrEqual(footer.y);
    if (width === 360 || width === 320) await shot("models-" + width);
    await page.keyboard.press("Escape");
  }
  report.checks.responsiveScreensAndOverlays = true;
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(origin + "/#conversation");
  await ready();
  await page
    .getByRole("button", { name: "Renommer la conversation", exact: true })
    .click();
  await page.getByLabel("Titre", { exact: true }).fill("Nora sur téléphone");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page.reload();
  await ready();
  await expect(page.locator("h1")).toHaveText("Nora sur téléphone");
  report.checks.renamePersists = true;
  await page.locator(".model-trigger").click();
  await page.locator('[data-id="astra"]').click();
  await page.locator('[data-action="effort"][data-value="high"]').click();
  await page
    .getByRole("button", { name: "Utiliser ce modèle", exact: true })
    .click();
  await expect(page.locator(".model-trigger")).toContainText("Astra");
  await page.goto(origin + "/#settings");
  await page.locator(".default-model").click();
  await page.locator('[data-id="sol"]').click();
  await page
    .getByRole("button", { name: "Utiliser ce modèle", exact: true })
    .click();
  await page.goto(origin + "/#conversation");
  await expect(page.locator(".model-trigger")).toContainText("Astra");
  report.checks.defaultSeparateFromConversation = true;
  await page.locator(".model-trigger").click();
  await page.locator('[data-action="provider"]').click();
  await page
    .locator('[data-action="choose-provider"][data-id="openrouter"]')
    .click();
  await page.locator('[data-action="model-filter"][data-value="free"]').click();
  await expect(page.locator(".model-option")).toHaveCount(1);
  await expect(page.locator(".model-option")).toContainText("Nemotron");
  await page.keyboard.press("Escape");
  await expect(page.locator(".model-trigger")).toContainText("Astra");
  report.checks.customProviderAndModelControls = true;
  await page.goto(origin + "/#projects");
  await page
    .getByRole("button", { name: "Nouveau projet", exact: true })
    .click();
  await shot("project-form-320");
  await page.getByLabel("Nom", { exact: true }).fill("Projet test");
  await page
    .getByLabel("Objectif", { exact: true })
    .fill("Valider le parcours");
  await page
    .getByRole("button", { name: "Créer le projet", exact: true })
    .click();
  await expect(page.locator(".project").first()).toContainText("Projet test");
  await page.reload();
  await expect(page.locator(".project").first()).toContainText("Projet test");
  report.checks.customProjectFormAndFab = true;
  await page.goto(origin + "/#threads");
  await page
    .getByRole("button", { name: "Nouvelle conversation", exact: true })
    .click();
  await expect(page.locator("h1")).toHaveText("Nouvelle conversation");
  await page.locator('textarea[name="message"]').fill("Une demande de test");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await page.reload();
  await expect(page.locator(".message")).toContainText("Une demande de test");
  await page.goto(origin + "/#threads");
  await page.getByRole("button", { name: /Nora sur téléphone/ }).click();
  await expect(page.locator("h1")).toHaveText("Nora sur téléphone");
  await expect(page.locator(".model-trigger")).toContainText("Astra");
  report.checks.threadsRemainSeparate = true;
  await page.goto(origin + "/#prompts");
  await page
    .getByRole("button", { name: "Nouveau prompt", exact: true })
    .click();
  await page.getByLabel("Nom", { exact: true }).fill("Mon prompt");
  await page.getByLabel("Prompt", { exact: true }).fill("Sois concis.");
  await page
    .getByRole("button", { name: "Créer le prompt", exact: true })
    .click();
  await expect(page.locator(".prompt-row").last()).toContainText("Mon prompt");
  report.checks.promptForm = true;
  await page.goto(origin + "/#settings");
  await page
    .getByRole("switch", { name: "Lecture vocale", exact: true })
    .click();
  await expect(
    page.getByRole("switch", { name: "Lecture vocale", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(
    page.getByRole("switch", { name: "Lecture vocale", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  report.checks.customSwitches = true;
  const clean = await browser.newContext({
      viewport: { width: 1584, height: 910 },
    }),
    board = await clean.newPage();
  await board.goto(origin + "/board.html");
  await expect(board.locator("iframe")).toHaveCount(4);
  for (const frame of board.frames().slice(1)) {
    await frame.locator("body.ready").waitFor();
    await frame.evaluate(() => document.fonts.ready);
    await frame.evaluate(
      () =>
        document.activeElement instanceof HTMLElement &&
        document.activeElement.blur(),
    );
  }
  await board.screenshot({
    path: path.join(out, "ensemble.png"),
    fullPage: true,
  });
  report.screens.push("qualification/ui/orbite/ensemble.png");
  expect(report.errors).toEqual([]);
  expect(report.apiCalls).toBe(0);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    path.join(out, "browser.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
