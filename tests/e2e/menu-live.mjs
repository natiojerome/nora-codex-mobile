// Deployed layout qualification; optional scoped synthetic rename restored in finally. Cookie via stdin, never logged.
import { chromium, expect } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const renameMode = process.argv.includes("--live-synthetic-rename");
if (!renameMode && !process.argv.includes("--live-read-only"))
  throw Error("Explicit live read-only mode required");
let raw = "";
for await (const part of process.stdin) raw += part;
const input = JSON.parse(raw);
raw = "";
const origin = "https://dev.natio.re",
  folder = renameMode
    ? "qualification/ui/fab-navigation"
    : "qualification/ui/menu-layout";
const browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  passed: false,
  deployed: true,
  modelCalls: 0,
  writes: 0,
  checks: {},
  errors: [],
};
try {
  await mkdir(folder, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  await context.addCookies([
    {
      name: "__Host-nora-session",
      value: input.token,
      domain: "dev.natio.re",
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    },
  ]);
  input.token = "";
  await context.route("**/ui/**", (r) => {
    if (r.request().method() !== "GET") {
      report.writes++;
      const body = r.request().postDataJSON();
      if (
        renameMode &&
        report.writes <= 2 &&
        r.request().method() === "PATCH" &&
        new URL(r.request().url()).pathname ===
          "/ui/sessions/" + proof.sessionId &&
        Object.keys(body).join() === "title"
      )
        return r.continue();
      return r.abort();
    }
    return r.continue();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  const proof = JSON.parse(
    await readFile("qualification/ui/continuity/live.json", "utf8"),
  );
  expect(proof.synthetic && proof.passed).toBe(true);
  await page.goto(origin + "/#/S021?session=" + proof.sessionId);
  await expect(page.locator("#prompt")).toBeVisible();
  await expect(page.locator(".bubble.nora").first()).toBeVisible();
  const url = page.url();
  await page
    .locator("#prompt")
    .fill("Brouillon de vérification visuelle, non envoyé.");
  const release = await (
    await context.request.get(origin + "/release.json")
  ).json();
  for (const [asset, hash] of Object.entries(release.assetsSha256)) {
    const local = createHash("sha256")
      .update(await readFile("apps/web/dist/" + asset))
      .digest("hex");
    const served = createHash("sha256")
      .update(await (await context.request.get(origin + "/" + asset)).body())
      .digest("hex");
    expect(local).toBe(hash);
    expect(served).toBe(hash);
  }
  expect(Object.keys(release.assetsSha256)).toContain("layout.css");
  report.checks.deployedAssetsMatchBuild = true;
  if (renameMode) {
    const before = await (
      await context.request.get(origin + "/ui/sessions/" + proof.sessionId)
    ).json();
    const history = await (
      await context.request.get(
        origin + "/ui/missions?sessionId=" + proof.sessionId,
      )
    ).json();
    expect(
      history.items.some((m) =>
        m.prompt.startsWith("Test technique de continuité Nora."),
      ),
    ).toBe(true);
    const testTitle = "Titre modifiable · vérification Nora";
    try {
      await page
        .getByRole("button", { name: "Renommer la conversation", exact: true })
        .click();
      await page.locator('#rename-form [name="title"]').fill(testTitle);
      await page
        .getByRole("button", { name: "Enregistrer", exact: true })
        .click();
      await expect(page.locator(".topbar h1")).toHaveText(testTitle);
      await page.reload();
      await expect(page.locator(".topbar h1")).toHaveText(testTitle);
      const second = await browser.newContext({
        viewport: { width: 320, height: 568 },
      });
      await second.addCookies(await context.cookies());
      const other = await second.newPage();
      await other.goto(url);
      await expect(other.locator(".topbar h1")).toHaveText(testTitle);
      await second.close();
      await page.screenshot({ path: folder + "/live-renamed-320.png" });
      report.checks.realRenameReloadAndSecondBrowser = true;
    } finally {
      // Restore only this synthetic session, even if the browser assertions fail.
      const restored = await context.request.patch(
        origin + "/ui/sessions/" + proof.sessionId,
        { headers: { Origin: origin }, data: { title: before.title } },
      );
      expect(restored.ok()).toBe(true);
      report.titleRestored = true;
      report.restorationWrites = 1;
      await page.reload();
      await expect(page.locator(".topbar h1")).toHaveText(before.title);
    }
  }

  for (const [width, height] of [
    [320, 568],
    [360, 648],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    const scroll = await page
      .locator(".content")
      .evaluate((el) => el.scrollTop);
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const menu = page.locator("#navigation-menu");
    await expect(menu).toBeVisible();
    expect(page.url()).toBe(url);
    expect(
      await menu
        .locator(".navigation-body")
        .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    ).toBe(true);
    await expect(menu.locator("a")).toHaveCount(8);
    await expect(menu.locator(".navigation-new")).toHaveCount(0);
    if (width === 320)
      await page.screenshot({ path: folder + "/live-menu-320.png" });
    await page.keyboard.press("Escape");
    await expect(menu).not.toBeVisible();
    await expect(page.locator("#prompt")).toHaveValue(
      "Brouillon de vérification visuelle, non envoyé.",
    );
    expect(await page.locator(".content").evaluate((el) => el.scrollTop)).toBe(
      scroll,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  report.checks.compactMenuRetainsUrlDraftAndScroll = true;
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator("#prompt").fill("");
  await page.locator(".content").evaluate((el) => (el.scrollTop = 0));
  await page.screenshot({ path: folder + "/live-conversation-320.png" });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.locator('#navigation-menu a[href^="#/S055"]').click();
  await expect(page.locator(".provider-connections")).toBeVisible();
  await expect(page.locator("#navigation-menu")).not.toBeVisible();
  await page.screenshot({ path: folder + "/live-providers-320.png" });
  report.checks.menuDestinationWorks = true;
  expect(report.errors).toEqual([]);
  expect(report.writes).toBe(renameMode ? 1 : 0);
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(
    folder + "/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
