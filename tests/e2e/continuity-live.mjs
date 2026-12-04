// Opt-in: exactly two synthetic ChatGPT subscription turns through the deployed browser UI.
import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { randomInt } from "node:crypto";
if (!process.argv.includes("--live-two-turns"))
  throw Error("Explicit two-turn live qualification required");
let raw = "";
for await (const part of process.stdin) raw += part;
const input = JSON.parse(raw);
raw = "";
const browser = await chromium.launch({ headless: true }),
  code = String(randomInt(100000, 999999));
const report = {
  at: new Date().toISOString(),
  passed: false,
  deployed: true,
  synthetic: true,
  paidApiCalls: 0,
  missionPosts: 0,
  defaultWrites: 0,
  checks: {},
  errors: [],
};
try {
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
  await context.route("**/ui/missions", (r) => {
    if (r.request().method() === "POST" && ++report.missionPosts > 2)
      return r.abort();
    return r.continue();
  });
  await context.route("**/ui/engine/save", (r) => {
    report.defaultWrites++;
    return r.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.goto("https://dev.natio.re/#/S003");
  const installation = await page.evaluate(() =>
    fetch("/ui/engine").then((r) => r.json()),
  );
  if (installation.profile?.provider !== "chatgpt")
    throw Error(
      "Connected ChatGPT installation required; no paid provider fallback",
    );
  await page.goto("https://dev.natio.re/#/S122");
  await expect(page.locator("#prompt")).toBeVisible();
  await expect(page).toHaveURL(/S021\?session=/);
  const sessionId = new URLSearchParams(page.url().split("?")[1]).get(
    "session",
  );
  report.sessionId = sessionId;
  const session = await page.evaluate(
    (id) => fetch("/ui/sessions/" + id).then((r) => r.json()),
    sessionId,
  );
  expect(session.id).toBe(sessionId);
  const index = await page.evaluate(() =>
    fetch("/ui/sessions").then((r) => r.json()),
  );
  expect(index.items.some((s) => s.id === sessionId)).toBe(true);
  report.checks.emptyConversationPersisted = true;
  await page.locator('[data-action="model-open"]').click();
  await page.locator("#model-search").fill("gpt-6.2-sol");
  await page.locator('[data-model="gpt-6.2-sol"]').click();
  await page.locator("#conversation-model-form select").selectOption("low");
  await page.locator("#conversation-model-form button.primary").click();
  await expect(page.locator(".engine-model-label")).toHaveText("gpt-6.2-sol");
  await page
    .locator("#prompt")
    .fill(
      `Test technique de continuité Nora. Retiens le code ${code}. Réponds uniquement CODE_RETENU. Aucun outil, aucune modification de fichier.`,
    );
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.locator(".bubble.nora .message-body")).toContainText(
    "CODE_RETENU",
    { timeout: 120000 },
  );
  expect(new URLSearchParams(page.url().split("?")[1]).get("session")).toBe(
    sessionId,
  );
  await page.reload();
  await expect(page.locator(".bubble.user")).toHaveCount(1);
  await expect(page.locator(".engine-model-label")).toHaveText("gpt-6.2-sol");
  await page
    .getByRole("button", { name: "Réglages de la conversation", exact: true })
    .click();
  await expect(page.locator("#settings[open]")).toContainText(
    "Cette conversation",
  );
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.goto("https://dev.natio.re/#/S003");
  await page
    .getByRole("link", { name: "Reprendre la conversation", exact: true })
    .click();
  await expect(page.locator(".bubble.user")).toHaveCount(1);
  expect(new URLSearchParams(page.url().split("?")[1]).get("session")).toBe(
    sessionId,
  );
  await page
    .locator("#prompt")
    .fill(
      "Quel code ai-je demandé de retenir ? Réponds uniquement avec ce code. Aucun outil.",
    );
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.locator(".bubble.nora .message-body").last()).toHaveText(
    code,
    { timeout: 120000 },
  );
  await expect(page.locator(".bubble.user")).toHaveCount(2);
  report.checks.twoRealTurnsSameConversation = true;
  report.checks.reloadSettingsAndQgResume = true;
  const other = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  await other.addCookies(await context.cookies());
  const second = await other.newPage();
  second.on("pageerror", (e) => report.errors.push(e.message));
  await second.goto("https://dev.natio.re/#/S019");
  await second
    .locator(`.route-row[href^="#/S021?"][href*="session=${sessionId}"]`)
    .click();
  await expect(second.locator(".bubble.user")).toHaveCount(2);
  await expect(second.locator(".engine-model-label")).toHaveText("gpt-6.2-sol");
  report.checks.secondBrowserRestoresHistoryAndModel = true;
  await page.goto("https://dev.natio.re/agents?agent=principal");
  await expect(
    page.locator('[data-action="agent-primary-model"]'),
  ).toContainText(installation.profile.model);
  await mkdir("qualification/ui/continuity", { recursive: true });
  await page.screenshot({
    path: "qualification/ui/continuity/live-providers-320.png",
  });
  await page.locator('[data-action="agent-primary-model"]').click();
  await expect(page.locator("#settings")).toContainText(
    "Défaut des nouvelles conversations",
  );
  await page.screenshot({
    path: "qualification/ui/continuity/live-default-picker-320.png",
  });
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.goto("https://dev.natio.re/reglages/fournisseurs");
  await page
    .locator('[data-action="engine-connect"][data-provider="openai-api"]')
    .click();
  await expect(page.locator('#settings [name="key"]')).toBeVisible();
  const button = await page.locator(".overlay-actions button").boundingBox();
  expect(button.y + button.height).toBeLessThanOrEqual(568);
  await page.screenshot({
    path: "qualification/ui/continuity/live-provider-overlay-320.png",
  });
  report.checks.compactProviderAndOverlay = true;
  const final = await page.evaluate(() =>
    fetch("/ui/engine").then((r) => r.json()),
  );
  expect(final.profile.model).toBe(installation.profile.model);
  expect(report.defaultWrites).toBe(0);
  expect(report.missionPosts).toBe(2);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await mkdir("qualification/ui/continuity", { recursive: true });
  await writeFile(
    "qualification/ui/continuity/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
