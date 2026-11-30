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
    automatic: true,
    publishedMessages: 0,
    enabled: true,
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
  if (p === "/ui/conversations/sync")
    return send({
      automatic: true,
      conversations: 1,
      pending: 0,
      errors: 0,
      lastPublishedAt: current.lastPublishedAt,
      bindings: [{ sessionId, remoteId: current.remoteId }],
    });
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
  if (p === "/ui/data/status")
    return send({
      services: [
        { id: "conversations", configured: true, connected: true, tools: 14 },
      ],
    });
  if (p === "/ui/conversations/sync")
    return send({
      automatic: true,
      conversations: 1,
      pending: 0,
      errors: 0,
      lastPublishedAt: current.lastPublishedAt,
      bindings: [{ sessionId, remoteId: current.remoteId }],
    });
  if (p === "/ui/shared-conversations")
    return send({
      items: current.remoteId
        ? [
            {
              id: current.remoteId,
              title: "Duplicate remote title",
              updatedAt: missions[0].updatedAt,
              lastSequence: 2,
            },
          ]
        : [],
      nextAfterId: null,
    });
  return send({ error: { code: "UNEXPECTED_FIXTURE_ROUTE" } }, 404);
});
page.on("pageerror", (e) => report.errors.push(e.message));
const folder = "qualification/ui/shared-publication";
async function open() {
  await page.goto(origin + "/conversations/" + sessionId + "/options", {
    waitUntil: "networkidle",
  });
  await page.getByRole("button", { name: "Sauvegarde", exact: true }).click();
  await expect(page.locator("#settings")).toHaveAttribute(
    "data-overlay",
    "shared-publication",
  );
}
try {
  await mkdir(folder, { recursive: true });
  await open();
  await expect(
    page.getByText("Sauvegarde en préparation", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator('#shared-publication-form,[data-action="shared-pause"]'),
  ).toHaveCount(0);
  expect(writes.length).toBe(0);
  current = {
    ...current,
    remoteId: randomUUID(),
    publishedMessages: 2,
    lastPublishedAt: "2026-11-29T10:01:00Z",
  };
  await open();
  await expect(
    page.getByText("Sauvegarde automatique", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/2 messages sauvegardés/)).toBeVisible();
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
  await page.keyboard.press("Escape");
  await page.goto(origin + "/conversations");
  await expect(page.locator(".conversation-entry")).toHaveCount(1);
  await expect(page.locator(".remote-conversation")).toHaveCount(0);
  await expect(page.locator(".conversation-sync-status")).toContainText(
    "Sauvegarde automatique",
  );
  await page.goto(origin + "/conversations?partage=" + current.remoteId);
  await expect(page).toHaveURL(new RegExp("/conversations/" + sessionId));
  report.checks.automaticWithoutPerThreadConsentAndExactDeduplication = true;
  current = { ...current, authorized: false };
  await open();
  await expect(
    page.getByText("Connexion nécessaire", { exact: true }),
  ).toBeVisible();
  current = { ...current, authorized: true, error: "DATA_UNAVAILABLE" };
  await open();
  await expect(
    page.getByText("Synchronisation en attente", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/reprendra automatiquement/)).toBeVisible();
  report.checks.connectionAndOfflineStateWithoutMutation = true;
  current = { ...current, error: "REMOTE_CHANGED" };
  await open();
  await expect(
    page.getByText(/aucun contenu distant n’est écrasé/),
  ).toBeVisible();
  expect(writes.length).toBe(0);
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
