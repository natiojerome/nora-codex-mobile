import { chromium, expect } from "@playwright/test";
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
if (!process.argv.includes("--read-only"))
  throw Error("Read-only verification required");
let input = "";
for await (const chunk of process.stdin) input += chunk;
const credentials = JSON.parse(input);
input = "";
const origin = "https://dev.natio.re";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 700 },
});
await context.addCookies([
  {
    name: "__Host-nora-session",
    value: credentials.token,
    domain: "dev.natio.re",
    path: "/",
    secure: true,
    httpOnly: true,
    sameSite: "Strict",
  },
]);
credentials.token = "";
const report = {
  passed: false,
  deployed: true,
  readOnly: true,
  modelCalls: 0,
  blockedWrites: 0,
  errors: [],
  checks: {},
};
await context.route("**/ui/**", (r) => {
  if (r.request().method() === "GET") return r.continue();
  report.blockedWrites++;
  return r.abort();
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
page.on("pageerror", (e) => report.errors.push(e.message));
try {
  const release = await (
    await context.request.get(origin + "/release.json")
  ).json();
  for (const [asset, hash] of Object.entries(release.assetsSha256)) {
    expect(
      createHash("sha256")
        .update(await readFile("apps/web/dist/" + asset))
        .digest("hex"),
    ).toBe(hash);
    expect(
      createHash("sha256")
        .update(await (await context.request.get(origin + "/" + asset)).body())
        .digest("hex"),
    ).toBe(hash);
  }
  report.checks.assetsMatchBuild = Object.keys(release.assetsSha256).length;
  const list = await (
    await context.request.get(origin + "/ui/sessions")
  ).json();
  const session = list.items[0]?.id;
  expect(session).toBeTruthy();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    await page.goto(origin + "/conversations/" + session);
    await expect(page.locator("#prompt")).toBeVisible();
    const strip = page.locator(".usage-badge");
    expect(
      await strip.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await strip.click();
    await expect(page.locator("#settings h2")).toHaveText("Contexte et quotas");
    await expect(page.locator("#usage-api-budget")).toHaveCount(0);
    if (await page.locator('[data-action="usage-limits"]').count()) {
      await page.locator('[data-action="usage-limits"]').click();
      await expect(page.locator("#usage-api-budget")).toBeVisible();
      await page.locator('[data-action="usage-back"]').click();
    }
    await page.locator('#settings [data-action="close-panel"]').click();
    await page.locator('[data-action="model-open"]').first().click();
    await expect(page.locator("#model-provider")).toBeAttached();
    await page
      .locator("#model-provider")
      .locator("..")
      .locator(".select-trigger")
      .click();
    await expect(page.locator("#select-sheet")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#select-sheet")).not.toBeVisible();
    await expect(page.locator("#settings")).toBeVisible();
    await page.locator('#settings [data-action="close-panel"]').click();
    await page.goto(origin + "/conversations");
    await page.locator('[data-action="new-chat"]').first().click();
    await expect(page.locator(".thread-project-picker")).toBeVisible();
    await expect(page.locator("#thread-project-search")).toHaveCount(0);
    await page.locator('[data-action="thread-project-choose"]').click();
    await expect(page.locator("#thread-project-search")).toBeVisible();
    await page.locator('[data-action="thread-project-back"]').click();
    await expect(page.locator(".thread-project-picker")).toBeVisible();
    await page.locator('#settings [data-action="close-panel"]').click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);

    if (process.argv.includes("--select-scroll")) {
      await page.evaluate(async () => {
        const { showOverlay } = await import(
          document.scripts[0].src.replace("/main.js", "/overlays.js")
        );
        showOverlay(
          "select-scroll-qa",
          "Contrôle synthétique",
          '<form id="select-scroll-qa"><label>Liste de contrôle<select name="qa-choice">' +
            Array.from(
              { length: 80 },
              (_, i) => '<option value="q' + i + '">Option ' + i + "</option>",
            ).join("") +
            "</select></label></form>",
        );
      });
      await page.locator("#select-scroll-qa .select-trigger").click();
      const viewport = page.locator("#select-sheet .select-scroll"),
        rect = await viewport.boundingBox();
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.mouse.wheel(0, 100000);
      await expect
        .poll(() => viewport.evaluate((el) => el.scrollTop))
        .toBeGreaterThan(0);
      await expect
        .poll(() =>
          viewport.evaluate((el) =>
            Math.abs(el.scrollHeight - el.scrollTop - el.clientHeight),
          ),
        )
        .toBeLessThan(2);
      expect(
        await page
          .locator("#select-sheet")
          .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
      ).toBe(true);
      await page
        .locator('#select-sheet input[value="79"]')
        .locator("..")
        .click();
      await expect(page.locator("#select-sheet")).not.toBeVisible();
      await expect(page.locator("#select-scroll-qa select")).toHaveValue("q79");
      await page.locator('#settings [data-action="close-panel"]').click();
      report.checks["scrollAndLastOption" + width] = true;
    }

    report.checks["controls" + width] = true;
  }
  expect(report.errors).toEqual([]);
  expect(report.blockedWrites).toBe(0);
  report.passed = true;
} catch (e) {
  report.failure = e.message;
  throw e;
} finally {
  const revoked = await context.request.post(origin + "/ui/logout", {
    headers: { Origin: origin },
  });
  report.qaRevoked = revoked.ok();
  await browser.close();
  const folder = process.argv.includes("--select-scroll")
    ? "output/playwright/select-scroll"
    : "qualification/ui/controls-integration";
  await mkdir(folder, { recursive: true });
  await writeFile(
    folder + "/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
}
