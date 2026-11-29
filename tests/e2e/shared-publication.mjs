import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist");
const server = createServer(async (req, res) => {
  try {
    const p = new URL(req.url, "http://localhost").pathname,
      f = path.resolve(dist, "." + fixturePath(p));
    if (!f.startsWith(dist + path.sep)) return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".html": "text/html",
      }[path.extname(f)] ?? "application/octet-stream",
    );
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self';script-src 'self';style-src 'self';img-src 'self' data:;connect-src 'self';frame-ancestors 'none';base-uri 'none';form-action 'self'",
    );
    res.end(await readFile(f));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true });

const sessionId = randomUUID(),
  owner = randomUUID();
const missions = [
  {
    id: randomUUID(),
    sessionId,
    workspace: "demo",
    prompt: "Question visible",
    displayPrompt: "Question visible",
    status: "succeeded",
    result: "Réponse visible",
    createdAt: "2026-11-29T10:00:00Z",
    updatedAt: "2026-11-29T10:00:01Z",
    cancelRequested: false,
  },
];
const sessions = sessionFixture(missions);
let current = {
    authorized: true,
    enabled: false,
    remoteId: null,
    published: 0,
    lastPublishedAt: null,
    error: null,
  },
  fail = false;
const writes = [],
  report = {
    at: new Date().toISOString(),
    passed: false,
    fixtureOnly: true,
    modelCalls: 0,
    checks: {},
    errors: [],
  };
const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } }),
  page = await ctx.newPage();
await ctx.route("**/ui/**", async (r) => {
  const req = r.request(),
    url = new URL(req.url()),
    p = url.pathname,
    method = req.method();
  const send = (json, status = 200) => r.fulfill({ json, status });
  if (p.endsWith("/shared")) {
    if (method === "POST") {
      const body = req.postDataJSON();
      writes.push(body);
      if (fail) {
        fail = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      current = {
        ...current,
        enabled: body.enabled,
        remoteId: current.remoteId ?? randomUUID(),
        published: 1,
        lastPublishedAt: "2026-11-29T10:01:00Z",
      };
    }
    return send(current);
  }
  if (await sessions(r)) return;
  if (p === "/ui/session")
    return send({
      authenticated: true,
      accountRequired: true,
      configured: true,
      account: { id: owner, email: "fixture@example.test" },
    });
  if (p === "/ui/engine")
    return send({
      ready: true,
      required: false,
      available: true,
      profile: {
        provider: "chatgpt",
        model: "fixture",
        effort: "low",
        name: "Fixture",
        timezone: "UTC",
      },
      providers: [
        { id: "chatgpt", name: "ChatGPT", configured: true, connected: true },
      ],
      login: null,
    });
  if (p === "/ui/capabilities")
    return send({ version: 1, engine: { name: "codex" } });
  if (p === "/ui/missions") return send({ items: missions, nextAfter: null });
  if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
  if (p === "/ui/data/status") return send({ services: [] });
  return send({ error: { code: "UNEXPECTED_FIXTURE_ROUTE" } }, 404);
});
page.on("pageerror", (e) => report.errors.push(e.message));
const folder = "qualification/ui/shared-publication";
async function open() {
  await page.goto(origin + "/conversations/" + sessionId + "/options", {
    waitUntil: "networkidle",
  });
  await page
    .getByRole("button", { name: "Copie partagée", exact: true })
    .click();
  await expect(page.locator("#settings")).toHaveAttribute(
    "data-overlay",
    "shared-publication",
  );
}
try {
  await mkdir(folder, { recursive: true });
  await open();
  await expect(
    page.getByText("Ce fil est local", { exact: true }),
  ).toBeVisible();
  expect(writes.length).toBe(0);
  await page
    .getByRole("button", { name: "Activer la copie partagée", exact: true })
    .click();
  expect(writes.length).toBe(0);
  await page.locator('#shared-publication-form [name="consent"]').check();
  fail = true;
  await page
    .getByRole("button", { name: "Activer la copie partagée", exact: true })
    .click();
  await expect(page.locator('#settings [role="alert"]')).toBeVisible();
  await expect(
    page.locator('#shared-publication-form [name="consent"]'),
  ).toBeChecked();
  await page
    .getByRole("button", { name: "Activer la copie partagée", exact: true })
    .click();
  await expect(page.getByText("Copie active", { exact: true })).toBeVisible();
  expect(writes.at(-1)).toEqual({ enabled: true, consent: true });
  report.checks.consentAndFailurePreserveChoice = true;
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page
        .locator("#settings")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: folder + "/active-" + width + ".png" });
  }
  await page
    .getByRole("button", { name: "Mettre en pause", exact: true })
    .click();
  await expect(page.getByText("En pause", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Reprendre la publication", exact: true }),
  ).toBeVisible({ timeout: 1000 });

  expect(writes.at(-1)).toEqual({ enabled: false, consent: false });
  await page.reload({ waitUntil: "networkidle" });
  await page
    .getByRole("button", { name: "Copie partagée", exact: true })
    .click();
  await expect(page.getByText("En pause", { exact: true })).toBeVisible();
  report.checks.durableBindingPauseAndMobileOverlay = true;
  await page.keyboard.press("Escape");
  await expect(
    page.locator('#settings[data-overlay="shared-publication"]'),
  ).not.toBeVisible();
  current = { ...current, enabled: false, authorized: false };
  await open();
  await expect(
    page.getByRole("button", { name: "Reprendre la publication", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText(
      "Autorise d’abord le service Conversations depuis Connexions.",
      { exact: true },
    ),
  ).toBeVisible();
  report.checks.missingGrantAndCloseDoNotPublish = true;
  await page.keyboard.press("Escape");
  current = {
    ...current,
    enabled: true,
    authorized: true,
    error: "REMOTE_CHANGED",
  };
  await open();
  await expect(
    page.getByText("Publication interrompue", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/des messages ont pu être copiés avant l’arrêt/),
  ).toBeVisible();
  report.checks.foreignWritesShownWithoutImplicitMerge = true;

  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await ctx.close();
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
