// Explicit read-only deployed qualification with a short-lived operator-issued QA session.
import { chromium, expect } from "@playwright/test";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
if (!process.argv.includes("--read-only"))
  throw Error("Explicit read-only mode required");
let input = "";
for await (const chunk of process.stdin) input += chunk;
const credentials = JSON.parse(input);
input = "";
const origin = "https://dev.natio.re",
  folder = "qualification/ui/aurore";
const report = {
  at: new Date().toISOString(),
  passed: false,
  deployed: true,
  operatorIssuedQaSession: true,
  modelCalls: 0,
  blockedWrites: 0,
  checks: {},
  errors: [],
};
const browser = await chromium.launch({ headless: true });
let qaContext;
try {
  await mkdir(folder, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  qaContext = context;
  await context.addCookies([
    {
      name: "__Host-nora-session",
      value: credentials.token,
      domain: "dev.natio.re",
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    },
  ]);
  credentials.token = "";
  await context.route("**/ui/**", (r) => {
    if (r.request().method() !== "GET") {
      report.blockedWrites++;
      return r.abort();
    }
    return r.continue();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  const proof = JSON.parse(
    await readFile("qualification/ui/continuity/live.json", "utf8"),
  );
  await page.goto(origin + "/#/S021?session=" + proof.sessionId);
  await expect(page.locator("#prompt")).toBeVisible();
  await expect(page.locator(".bubble.nora").first()).toBeVisible();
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
  expect(Object.keys(release.assetsSha256)).toContain("aurore.css");
  expect(Object.keys(release.assetsSha256)).toContain("assets/avatars.png");
  report.checks.servedBuildAndAvatarsMatch = true;
  for (const [width, height] of [
    [320, 568],
    [360, 648],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const compose = await page.locator("#prompt").boundingBox();
    expect(compose.y + compose.height).toBeLessThanOrEqual(height);
    await page.locator("#prompt").fill("Brouillon de vérification non envoyé");
    const url = page.url();
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(page.locator("#navigation-menu")).toBeVisible();
    expect(
      await page
        .locator(".navigation-body")
        .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    ).toBe(true);
    await page.keyboard.press("Escape");
    expect(page.url()).toBe(url);
    await expect(page.locator("#prompt")).toHaveValue(
      "Brouillon de vérification non envoyé",
    );
    if (width === 390) {
      await page.locator(".content").evaluate((el) => (el.scrollTop = 0));
      await page.screenshot({ path: folder + "/live-conversation-390.png" });
    }
  }
  report.checks.liveConversationAndMenuFiveViewports = true;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/#/S150");
  await expect(page.locator(".character-grid figure")).toHaveCount(12);
  await page.screenshot({ path: folder + "/live-characters-390.png" });
  report.checks.liveTwelveCharacters = true;
  expect(report.blockedWrites).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  if (qaContext) {
    const revoked = await qaContext.request.post(origin + "/ui/logout", {
      headers: { Origin: origin },
    });
    report.qaSessionRevoked = revoked.ok();
  }
  await browser.close();
  await writeFile(
    folder + "/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
