// Public French human speech used as browser microphone source; no model mission.
import { chromium, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
if (!process.argv.includes("--live-read-only"))
  throw Error("Explicit QA mode required");
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const input = JSON.parse(raw);
raw = "";
const report = {
  at: new Date().toISOString(),
  passed: false,
  deployed: true,
  humanPublicAudio: true,
  physicalMicrophone: false,
  llmCalls: 0,
  blockedWrites: 0,
  checks: {},
};
const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--use-file-for-fake-audio-capture=" + input.audio,
  ],
});
try {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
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
  await context.route("**/ui/**", (route) => {
    if (
      route.request().method() !== "GET" &&
      new URL(route.request().url()).pathname !== "/ui/voice/transcribe"
    ) {
      report.blockedWrites++;
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  await page.goto("https://dev.natio.re/conversations/" + input.sessionId);
  await expect(page.locator("#prompt")).toBeVisible();
  await page.locator("#prompt").fill("Brouillon conservé.");
  await page
    .getByRole("button", { name: "Dicter une demande", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Arrêter la dictée", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(16000);
  const start = Date.now();
  await page
    .getByRole("button", { name: "Arrêter la dictée", exact: true })
    .click();
  await expect(page.locator("#prompt")).toHaveValue(
    /Brouillon conservé.*chang(?:er|é) d.adresse.*quelques semaines.*démarches.*carte bancaire/is,
    { timeout: 110000 },
  );
  report.transcriptionSeconds = Math.round((Date.now() - start) / 100) / 10;
  // Only the public fixture transcription, never the existing conversation messages.
  report.transcript = await page.locator("#prompt").inputValue();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(report.blockedWrites).toBe(0);
  report.checks = {
    realMediaRecorder: true,
    authenticatedHttps: true,
    deployedWhisper: true,
    fullFrenchSentence: true,
    draftPreserved: true,
    compact320: true,
    noMissionOrConfigurationWrite: true,
  };
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(
    "qualification/voice/microphone-live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
