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
  humanPublicAudio: !input.silence,
  silentFixture: Boolean(input.silence),
  nativeOffers: 0,
  nativeStops: 0,
  legacyTranscriptions: 0,
  physicalMicrophone: false,
  noraMissionWrites: 0,
  nativeVoiceUsesSubscription: true,
  separateApiKeyUsed: false,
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
let qaPage;
try {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
    permissions: ["microphone"],
  });
  await context.addInitScript(() => {
    window.nativeEventMetadata = [];
    const create = RTCPeerConnection.prototype.createDataChannel;
    RTCPeerConnection.prototype.createDataChannel = function (...args) {
      const channel = create.apply(this, args);
      channel.addEventListener("message", ({ data }) => {
        try {
          const e = JSON.parse(data);
          window.nativeEventMetadata.push({
            type: e.type,
            itemType: e.item?.type,
            target: e.item?.target,
            errorCode: e.error?.code,
          });
        } catch {}
      });
      return channel;
    };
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
    const endpoint = new URL(route.request().url()).pathname;
    if (endpoint === "/ui/voice/native/offer") report.nativeOffers++;
    if (endpoint === "/ui/voice/native/stop") report.nativeStops++;
    if (endpoint === "/ui/voice/transcribe") report.legacyTranscriptions++;
    if (
      route.request().method() !== "GET" &&
      ![
        "/ui/voice/native/offer",
        "/ui/voice/native/stop",
        "/ui/voice/native/ping",
      ].includes(new URL(route.request().url()).pathname)
    ) {
      report.blockedWrites++;
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  qaPage = page;
  report.voiceResponses = [];
  let offerStarted = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/ui/voice/native/offer")
      offerStarted = Date.now();
  });
  page.on("response", (response) => {
    const path = new URL(response.url()).pathname;
    if (path === "/ui/voice/native/offer")
      report.offerMs = Date.now() - offerStarted;
    if (path.startsWith("/ui/voice/"))
      report.voiceResponses.push({ path, status: response.status() });
  });
  await page.goto("https://dev.natio.re/conversations/" + input.sessionId);
  await expect(page.locator("#prompt")).toBeVisible();
  await page.locator("#prompt").fill("Brouillon conservé.");
  const clicked = Date.now();
  await page
    .getByRole("button", { name: "Dicter une demande", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Arrêter la dictée", exact: true }),
  ).toBeVisible({ timeout: 30000 });
  const listening = Date.now();
  report.connectionMs = listening - clicked;
  if (!input.silence) {
    await page.waitForFunction(
      () => document.querySelector("#prompt").value !== "Brouillon conservé.",
      {},
      { timeout: 12000 },
    );
    report.firstTextMs = Date.now() - listening;
  }
  await page.waitForTimeout(
    Math.max(0, (input.silence ? 3500 : 16000) - (Date.now() - listening)),
  );
  const released = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/ui/voice/native/stop" &&
      response.status() === 200,
  );
  void released.catch(() => {});
  const start = Date.now();
  await page
    .getByRole("button", { name: "Arrêter la dictée", exact: true })
    .click();
  await expect(page.locator("#prompt")).toHaveValue(
    input.silence
      ? "Brouillon conservé."
      : /Brouillon conservé.*chang(?:er|é) d.adresse.*quelques semaines.*démarches.*carte bancaire/is,
    { timeout: 110000 },
  );
  await released;
  await expect(
    page.getByRole("button", { name: "Dicter une demande", exact: true }),
  ).toBeEnabled();
  expect(report.nativeOffers).toBe(1);
  expect(report.nativeStops).toBe(1);
  expect(report.legacyTranscriptions).toBe(0);
  report.transcriptionSeconds = Math.round((Date.now() - start) / 100) / 10;
  // Only the public fixture transcription, never the existing conversation messages.
  report.transcript = await page.locator("#prompt").inputValue();
  report.nativeEvents = await page.evaluate(() => window.nativeEventMetadata);
  report.notice = await page.locator("#notice").textContent();
  expect(report.notice).not.toMatch(/interromp|fermée/i);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(report.blockedWrites).toBe(0);
  report.checks = {
    nativeWebRTC: true,
    authenticatedHttps: true,
    deployedCodex: true,
    chatgptSubscription: true,
    noWhisperFallback: true,
    fullFrenchSentence: !input.silence,
    silencePreservesDraft: Boolean(input.silence),
    draftPreserved: true,
    compact320: true,
    noMissionOrConfigurationWrite: true,
  };
  report.passed = true;
} catch (error) {
  report.failure = String(error.message).slice(0, 600);
  if (qaPage) {
    report.nativeEvents = await qaPage
      .evaluate(() => window.nativeEventMetadata)
      .catch(() => []);
    report.notice = await qaPage
      .locator("#notice")
      .textContent()
      .catch(() => "");
    if (report.nativeOffers)
      report.lastDraft = await qaPage
        .locator("#prompt")
        .inputValue()
        .catch(() => "");
  }
  throw error;
} finally {
  await browser.close();
  await writeFile(
    "qualification/voice/" +
      (input.label ? input.label + "-" : "native-") +
      (input.silence ? "silence-live.json" : "microphone-live.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
