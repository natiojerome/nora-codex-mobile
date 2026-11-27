// Deployed qualification. The operator supplies an ephemeral owner cookie on stdin; never logged.
import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
if (!process.argv.includes("--live-read-only"))
  throw Error("Explicit live read-only mode required");
let raw = "";
for await (const part of process.stdin) raw += part;
const input = JSON.parse(raw);
raw = "";
const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--use-file-for-fake-audio-capture=" + input.syntheticAudio,
  ],
});
const report = {
  at: new Date().toISOString(),
  deployed: true,
  passed: false,
  missionWrites: 0,
  defaultWrites: 0,
  errors: [],
  checks: {},
};
try {
  const context = await browser.newContext({
    viewport: { width: 320, height: 648 },
    permissions: ["microphone"],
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
  await context.route("**/ui/missions", (route) => {
    if (route.request().method() === "POST") {
      report.missionWrites++;
      return route.abort();
    }
    return route.continue();
  });
  await context.route("**/ui/engine/save", (route) => {
    report.defaultWrites++;
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  if (!input.sessionId)
    throw Error("Existing sessionId required for read-only qualification");
  await page.goto(
    "https://dev.natio.re/#/S021?session=" +
      encodeURIComponent(input.sessionId),
  );
  await expect(page.locator("#prompt")).toBeVisible();
  const initial = await page.evaluate(() =>
    fetch("/ui/engine").then((r) => r.json()),
  );
  await page.locator('[data-action="model-open"]').click();
  await expect(
    page.locator("#model-results .model-card").first(),
  ).toBeVisible();
  await page.locator("#model-search").fill(initial.profile.model);
  await expect(
    page.locator("#model-results .model-card").first(),
  ).toContainText(initial.profile.model);
  await mkdir("qualification/ui/conversations", { recursive: true });
  await page.screenshot({
    path: "qualification/ui/conversations/live-models-320.png",
  });
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  report.checks.realCatalog = true;
  await page
    .getByRole("button", { name: "Dicter une demande", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Arrêter la dictée", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(6200);
  await page
    .getByRole("button", { name: "Arrêter la dictée", exact: true })
    .click();
  await expect(page.locator("#prompt")).toHaveValue(
    /nora.*mission.*statut.*code/i,
    { timeout: 30000 },
  );
  report.checks.syntheticMicrophoneToLocalAsrDraft = true;
  await page.locator("#notice.visible").waitFor({ state: "hidden" });
  await page.screenshot({
    path: "qualification/ui/conversations/live-voice-320.png",
  });
  await page.goto("https://dev.natio.re/#/S061");
  await expect(page.locator(".mcp-service")).toHaveCount(4);
  await page.screenshot({
    path: "qualification/ui/conversations/live-mcps-320.png",
  });
  report.checks.realMcpConnections = true;
  await page.goto("https://dev.natio.re/#/S006");
  await expect(page.locator(".menu-groups")).toBeVisible();
  await page.screenshot({
    path: "qualification/ui/conversations/live-menu-320.png",
  });
  for (const width of [320, 360, 768]) {
    await page.setViewportSize({ width, height: 780 });
    expect(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth + 1),
    ).toBe(true);
  }
  report.checks.compactMenu = true;
  const final = await page.evaluate(() =>
    fetch("/ui/engine").then((r) => r.json()),
  );
  expect(final.profile.model).toBe(initial.profile.model);
  expect(report.missionWrites).toBe(0);
  expect(report.defaultWrites).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(
    "qualification/ui/conversations/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
