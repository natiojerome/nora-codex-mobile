import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { randomUUID } from "node:crypto";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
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
const missions = [],
  puts = [],
  posts = [],
  updates = [];
let profile = {
    provider: "chatgpt",
    model: "small",
    effort: "low",
    name: "Jérôme",
    timezone: "UTC",
  },
  defaultWrites = 0,
  failRename = false;
const sessions = sessionFixture(missions, () => ({
  provider: profile.provider,
  model: profile.model,
  effort: profile.effort,
}));
const report = {
  at: new Date().toISOString(),
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
function engine() {
  return {
    ready: true,
    required: false,
    available: true,
    profile,
    providers: [
      { id: "chatgpt", name: "ChatGPT", connected: true, configured: true },
      {
        id: "openai-api",
        name: "OpenAI API",
        connected: false,
        configured: false,
      },
      {
        id: "openrouter",
        name: "OpenRouter",
        connected: false,
        configured: false,
      },
    ],
    login: null,
  };
}
async function backend(r) {
  const request = r.request(),
    u = new URL(request.url()),
    p = u.pathname,
    method = request.method();
  if (p.startsWith("/ui/sessions/") && method === "PUT") puts.push(p);
  if (p.startsWith("/ui/sessions/") && method === "PATCH")
    updates.push(request.postDataJSON());
  if (
    p.startsWith("/ui/sessions/") &&
    method === "PATCH" &&
    request.postDataJSON()?.title &&
    failRename
  )
    return r.fulfill({
      status: 503,
      json: { error: { code: "TEMPORARILY_UNAVAILABLE" } },
    });
  if (await sessions(r)) return;
  const send = (body, status = 200) => r.fulfill({ status, json: body });
  if (p === "/ui/session")
    return send({
      authenticated: true,
      accountRequired: true,
      configured: true,
      account: {
        id: "10000000-0000-4000-8000-000000000001",
        email: "fixture@example.test",
      },
    });
  if (p === "/ui/engine") return send(engine());
  if (p === "/ui/engine/models")
    return send(
      ["small", "large", "medium"].map((id) => ({
        id,
        name: id,
        efforts: ["low", "high"],
        defaultEffort: "low",
        isDefault: id === "small",
      })),
    );
  if (p === "/ui/engine/save") {
    defaultWrites++;
    profile = { ...profile, ...request.postDataJSON() };
    return send(engine());
  }
  if (p === "/ui/engine/key")
    return send({ error: { code: "INVALID_KEY" } }, 503);
  if (p === "/ui/capabilities")
    return send({ version: 1, engine: { name: "codex" } });
  if (p === "/ui/data/status") return send({ services: [] });
  if (p === "/ui/missions" && method === "GET")
    return send({
      items: u.searchParams.has("sessionId")
        ? missions.filter(
            (m) => m.sessionId === u.searchParams.get("sessionId"),
          )
        : missions,
      nextAfter: null,
    });
  if (p === "/ui/missions" && method === "POST") {
    const input = request.postDataJSON();
    posts.push(input);
    const m = {
      ...input,
      id: randomUUID(),
      sessionId: input.sessionId,
      status: "succeeded",
      result: "Réponse de test " + posts.length,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      cancelRequested: false,
    };
    missions.push(m);
    return send(m, 201);
  }
  if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
  return send({ error: { code: "NOT_FOUND" } }, 404);
}
try {
  const ctx = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  await ctx.route("**/ui/**", backend);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.goto(origin + "/#/S003");
  await page
    .getByRole("button", { name: "Nouvelle conversation", exact: true })
    .last()
    .click();
  await page
    .getByRole("button", { name: "Créer la conversation", exact: true })
    .click();
  await expect(page).toHaveURL(/\/conversations\/[0-9a-f-]{36}/);
  const first = sessionInUrl(page.url());
  await page.reload();
  await expect(page.locator("#prompt")).toBeVisible();
  expect(sessionInUrl(page.url())).toBe(first);
  expect(puts.length).toBe(1);
  await page.locator("#prompt").fill("Premier message durable");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.locator(".bubble.nora")).toContainText("Réponse de test 1");
  expect(posts[0].sessionId).toBe(first);
  await page.goto(origin + "/#/S003");
  await page
    .getByRole("link", { name: "Reprendre la conversation", exact: true })
    .click();
  await expect(page.locator(".bubble.user")).toContainText(
    "Premier message durable",
  );
  expect(sessionInUrl(page.url())).toBe(first);
  await page
    .getByRole("button", { name: "Réglages de la conversation", exact: true })
    .click();
  await expect(page.locator("#settings[open]")).toContainText(
    "Cette conversation",
  );
  await page
    .getByRole("button", { name: "Fournisseur et modèle", exact: true })
    .click();
  await page.locator('[data-model="large"]').click();
  await page.locator("#conversation-model-form select").selectOption("high");
  await page.locator("#conversation-model-form button.primary").click();
  await expect
    .poll(() => updates.some((p) => p.engine?.model === "large"))
    .toBe(true);
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page.locator(".engine-model-label")).toHaveText("large");
  expect(defaultWrites).toBe(0);
  await page
    .getByRole("button", { name: "Prompts rapides", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Gérer les prompts", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Créer un prompt", exact: false })
    .click();
  await expect(page.locator("#settings #prompt-form")).toBeVisible();
  expect(await page.locator(".content #prompt-form").count()).toBe(0);
  await page.locator('[name="name"]').fill("Mon prompt");
  await page.locator('[name="body"]').fill("Texte à insérer");
  await page
    .getByRole("button", { name: "Enregistrer le prompt", exact: true })
    .click();
  await page.getByRole("button", { name: "Insérer", exact: true }).click();
  await expect(page.locator("#prompt")).toHaveValue("Texte à insérer");
  await page.reload();
  await expect(page.locator("#prompt")).toHaveValue("Texte à insérer");
  expect(sessionInUrl(page.url())).toBe(first);
  report.checks.resumeReloadAndPromptReturn = true;
  await page.goto(origin + "/agents?agent=principal");
  await page
    .getByRole("button", { name: "Modifier le profil", exact: true })
    .waitFor({ state: "visible" });
  await expect(
    page.getByRole("button", { name: "Modifier le profil", exact: true }),
  ).toBeEnabled();
  await page.locator('[data-action="agent-primary-model"]').click();
  await expect(page.locator("#settings")).toContainText(
    "Défaut des nouvelles conversations",
  );
  await page.locator('[data-model="medium"]').click();
  await page.locator("#conversation-model-form button.primary").click();
  await expect(
    page.locator('[data-action="agent-primary-model"]'),
  ).toContainText("medium");
  expect(defaultWrites).toBe(1);
  await page.goto(origin + "/#/S021?session=" + first);
  await expect(page.locator(".engine-model-label")).toHaveText("large");
  report.checks.defaultIsSeparateFromConversation = true;
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.locator('#navigation-menu a[href^="/conversations"]').click();
  await page
    .getByRole("button", { name: "Nouvelle conversation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Créer la conversation", exact: true })
    .click();
  await expect(page).toHaveURL(/\/conversations\/[0-9a-f-]{36}/);
  const second = sessionInUrl(page.url());
  expect(second).not.toBe(first);
  await expect(page.locator(".engine-model-label")).toHaveText("medium");
  await page.goto(origin + "/#/S019");
  await expect(
    page.locator(`.route-row[href*="/conversations/${second}"]`),
  ).toHaveCount(0);
  report.checks.emptyDraftHiddenUntilFirstMessage = true;
  const other = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  await other.route("**/ui/**", backend);
  const p2 = await other.newPage();
  p2.on("pageerror", (e) => report.errors.push(e.message));
  await p2.goto(origin + "/#/S019");
  await p2.locator(`.route-row[href*="/conversations/${first}"]`).click();
  await expect(p2.locator(".engine-model-label")).toHaveText("large");
  await expect(p2.locator(".topbar h1")).toHaveText("Premier message durable");
  await p2.reload();
  await p2.locator("#prompt").fill("Second message dans le même fil");
  await p2.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(p2.locator(".bubble.user")).toHaveCount(2);
  expect(posts[1].sessionId).toBe(first);
  expect(puts.length).toBe(2);
  report.checks.secondBrowserAndSecondMessage = true;
  await page.goto(origin + "/#/S055");
  await page
    .locator('[data-action="engine-connect"][data-provider="openai-api"]')
    .click();
  await expect(page.locator("#settings #engine-key-form")).toBeVisible();
  expect(await page.locator(".content #engine-key-form").count()).toBe(0);
  const button = await page
    .locator("#settings .overlay-actions button")
    .boundingBox();
  expect(button.y + button.height).toBeLessThanOrEqual(568);
  await page.locator('[name="key"]').fill("synthetic-provider-key-for-test");
  await page
    .getByRole("button", { name: "Enregistrer la connexion", exact: true })
    .click();
  await expect(page.locator('#settings [role="alert"]')).toBeVisible();
  await expect(page.locator('[name="key"]')).toHaveValue("");
  report.checks.providerOverlayAndVisibleError = true;
  await mkdir("qualification/ui/onde-product/regression/continuity", {
    recursive: true,
  });
  await page.screenshot({
    path: "qualification/ui/onde-product/regression/continuity/provider-overlay-320.png",
  });
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.screenshot({
    path: "qualification/ui/onde-product/regression/continuity/providers-320.png",
  });
  await page.goto(origin + "/#/S021?session=" + first);
  await page.locator("#prompt").fill("Brouillon pendant renommage");
  await page
    .getByRole("button", { name: "Renommer la conversation", exact: true })
    .click();
  await expect(page.locator('#rename-form [name="title"]')).toHaveValue(
    "Premier message durable",
  );
  await page
    .locator('#rename-form [name="title"]')
    .fill("Titre personnalisé et durable");
  failRename = true;
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.locator("#settings .overlay-feedback")).toBeVisible();
  await expect(page.locator('#rename-form [name="title"]')).toHaveValue(
    "Titre personnalisé et durable",
  );
  failRename = false;
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.locator(".topbar h1")).toHaveText(
    "Titre personnalisé et durable",
  );
  await expect(page.locator("#prompt")).toHaveValue(
    "Brouillon pendant renommage",
  );
  await page.reload();
  await expect(page.locator(".topbar h1")).toHaveText(
    "Titre personnalisé et durable",
  );
  await p2.goto(origin + "/#/S021?session=" + first);
  await expect(p2.locator(".topbar h1")).toHaveText(
    "Titre personnalisé et durable",
  );
  await page
    .getByRole("button", { name: "Réglages de la conversation", exact: true })
    .click();
  await page.getByRole("button", { name: "Renommer", exact: true }).click();
  await page
    .locator('#rename-form [name="title"]')
    .fill("Titre depuis les réglages");
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await expect(page.locator('#rename-form [name="title"]')).toHaveValue(
    "Titre depuis les réglages",
  );
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page).toHaveURL(new RegExp("/conversations/" + first));
  await expect(page.locator(".topbar h1")).toHaveText(
    "Titre depuis les réglages",
  );
  expect(posts.length).toBe(2);
  await mkdir("qualification/ui/onde-product/regression/fab-navigation", {
    recursive: true,
  });
  await page.locator("#notice.visible").waitFor({ state: "hidden" });
  await page.screenshot({
    path: "qualification/ui/onde-product/regression/fab-navigation/renamed-conversation-320.png",
  });
  report.checks.renamePersistsAndRecoversFromFailure = true;
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await mkdir("qualification/ui/onde-product/regression/continuity", {
    recursive: true,
  });
  await writeFile(
    "qualification/ui/onde-product/regression/continuity/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
