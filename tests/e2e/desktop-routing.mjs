import { devTeam } from "../../dist/server/core/dev-team.js";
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
        ".ttf": "font/ttf",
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
  if (p === "/ui/team")
    return r.fulfill({
      json: {
        version: 0,
        agents: devTeam.map((a) => ({
          ...a,
          enabled: true,
          selectedSkills: a.skills.map((s) => s.name),
        })),
      },
    });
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
  if (p === "/ui/data/status")
    return send({
      services: [
        { id: "projects", configured: true, connected: true, tools: 2 },
        { id: "memory", configured: true, connected: true, tools: 0 },
      ],
    });
  if (p === "/ui/memories") return send({ items: [], nextCursor: null });
  if (p === "/ui/mcp/policy") return send({ projectTools: false });
  if (p === "/ui/projects")
    return send({
      items: [
        {
          id: "20000000-0000-4000-8000-000000000001",
          name: "Nora mobile",
          objective: "Piloter les projets et le quotidien avec Nora.",
          nextAction: "Valider les parcours",
          description: "",
          status: "active",
          version: 1,
          updatedAt: "2026-11-28T12:00:00Z",
        },
        {
          id: "20000000-0000-4000-8000-000000000002",
          name: "Site Natio",
          objective:
            "Préparer les contenus et relire les pages avant publication.",
          nextAction: "Relire l’accueil",
          description: "",
          status: "planning",
          version: 1,
          updatedAt: "2026-11-28T11:00:00Z",
        },
        {
          id: "20000000-0000-4000-8000-000000000003",
          name: "Organisation de la semaine et priorités des projets en cours",
          objective:
            "Garder les prochaines actions visibles et réserver le temps nécessaire.",
          nextAction: "Faire le point",
          description: "",
          status: "active",
          version: 1,
          updatedAt: "2026-11-28T10:00:00Z",
        },
      ],
      nextCursor: null,
    });
  if (p === "/ui/projects")
    return send({
      items: [
        {
          id: "20000000-0000-4000-8000-000000000001",
          name: "Nora mobile",
          objective: "Piloter les projets avec Nora",
          nextAction: "Valider le composeur",
          description: "Une assistante mobile",
          status: "active",
          version: 1,
          updatedAt: "2026-11-28T10:00:00Z",
        },
      ],
      nextCursor: null,
    });
  if (p.startsWith("/ui/projects/"))
    return send({
      project: {
        id: "20000000-0000-4000-8000-000000000001",
        name: "Nora mobile",
        objective: "Piloter les projets avec Nora",
        nextAction: "Valider le composeur",
        description: "Une assistante mobile",
        status: "active",
        version: 1,
        updatedAt: "2026-11-28T10:00:00Z",
      },
      items: [],
      statistics: [],
      nextCursor: null,
    });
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
const folder = "qualification/ui/desktop-routing";
const session = "10000000-0000-4000-8000-000000000001";
missions.push({
  id: "30000000-0000-4000-8000-000000000001",
  sessionId: session,
  prompt: "Prépare les prochaines étapes du projet Nora.",
  displayPrompt: "Prépare les prochaines étapes du projet Nora.",
  status: "succeeded",
  result:
    "Le socle est prêt. Voici les prochaines étapes utiles.\n\n• Relire les parcours de conversation et de projet.\n• Garder les prompts et les modèles accessibles depuis le fil.\n• Raccorder ensuite les skills et la délégation.\n\nTu gardes un seul interlocuteur : je coordonne la suite avec toi.",
  createdAt: "2026-11-28T12:00:00Z",
  updatedAt: "2026-11-28T12:00:02Z",
  engine: { provider: "chatgpt", model: "small", effort: "low" },
  cancelRequested: false,
});
await mkdir(folder, { recursive: true });
try {
  const ctx = await browser.newContext();
  await ctx.route("**/ui/**", backend);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") report.errors.push(m.text());
  });
  const response = await page.goto(origin + "/conversations/" + session);
  expect(response.status()).toBe(200);
  await expect(page.locator(".bubble.nora")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  expect(puts.length).toBe(0);
  const mapping = await page.evaluate(async () => {
    const routing = await import("/assets/router.js"),
      catalog = await import("/assets/catalog.js");
    const original = location.href,
      results = [];
    try {
      for (const screen of catalog.productScreens) {
        const params = {
          session: "10000000-0000-4000-8000-000000000001",
          project: "20000000-0000-4000-8000-000000000001",
          mission: "30000000-0000-4000-8000-000000000001",
          prompt: "40000000-0000-4000-8000-000000000001",
        };
        const url = routing.href(screen.id, params);
        history.replaceState(history.state, "", url);
        const decoded = routing.route();
        results.push({
          expected: screen.id,
          actual: decoded.id,
          url,
          session: decoded.session,
        });
      }
      for (const invalid of [
        "/conversations/not-a-uuid",
        "/projets/%2Fetc",
        "/prompts/%E0%A4%A/modifier",
      ]) {
        history.replaceState(history.state, "", invalid);
        results.push({ invalid, actual: routing.route().id });
      }
    } finally {
      history.replaceState(history.state, "", original);
    }
    return results;
  });
  for (const item of mapping) {
    if (item.invalid) {
      expect(item.actual).toBe("S003");
    } else {
      expect(item.actual).toBe(item.expected);
      expect(item.url).not.toMatch(/#|S[0-9]{3}/);
      expect(item.session).toBe(session);
    }
  }
  report.checks.allRoutePatternsAndMalformedPaths = true;
  await page.locator("#prompt").fill("Brouillon à conserver");
  report.desktop = [];
  for (const [width, height] of [
    [1100, 800],
    [1280, 900],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      (h) =>
        Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--app-height",
          ),
        ) === h,
      height,
    );
    await expect(page.locator(".desktop-sidebar")).toBeVisible();
    await expect(page.locator(".menu-trigger")).toBeHidden();
    if (width >= 1440)
      await expect(page.locator(".desktop-context")).toBeVisible();
    else await expect(page.locator(".desktop-context")).toBeHidden();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const left = await page.locator(".desktop-sidebar").boundingBox(),
      main = await page.locator(".app.actual").boundingBox();
    expect(left.x + left.width).toBeLessThan(main.x);
    expect(main.width).toBeGreaterThan(640);
    expect(
      (await page.locator(".message-body").first().boundingBox()).width,
    ).toBeLessThanOrEqual(920);
    const top = (await page.locator(".app-head").boundingBox()).y;
    await page
      .locator(".content")
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    expect((await page.locator(".app-head").boundingBox()).y).toBe(top);
    await page.locator(".content").evaluate((el) => (el.scrollTop = 0));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: folder + "/conversation-" + width + ".png" });
    report.desktop.push({ width, height, sidebar: left, main });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const start = await page.evaluate(() => performance.timeOrigin);
  await page.locator('.desktop-sidebar a[href="/projets"]').click();
  await expect(page).toHaveURL(origin + "/projets");
  await expect(page.locator(".project-card")).toHaveCount(3);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(start);
  expect(
    await page
      .locator(".project-grid")
      .evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
      ),
  ).toBe(2);
  await page.screenshot({ path: folder + "/projects-1440.png" });
  await page.locator(".project-card").first().click();
  await expect(page).toHaveURL(/\/projets\/20000000-/);
  await expect(page.locator(".content")).toContainText("Valider le composeur");
  await page.reload();
  await expect(page.locator(".content")).toContainText("Valider le composeur");
  expect(new URL(page.url()).pathname).toBe(
    "/projets/20000000-0000-4000-8000-000000000001",
  );
  await page.locator('.desktop-sidebar a[href="/conversations"]').click();
  await expect(page.locator(".conversation-entry")).toHaveCount(1);
  await page.locator(".conversation-entry").click();
  await expect(page.locator("#prompt")).toHaveValue("Brouillon à conserver");
  expect(new URL(page.url()).pathname).toBe("/conversations/" + session);
  await page.goBack();
  await expect(page).toHaveURL(origin + "/conversations");
  await expect(page.locator(".conversation-entry")).toBeVisible();
  await page.goForward();
  await expect(page.locator("#prompt")).toHaveValue("Brouillon à conserver");
  await page.getByRole("button", { name: "Joindre un fichier texte" }).click();
  await expect(page).toHaveURL(
    origin + "/conversations/" + session + "/pieces-jointes",
  );
  await expect(page.locator("#settings")).toContainText("Pièces jointes");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page).toHaveURL(origin + "/conversations/" + session);
  // An old bookmark and a fresh deep link both retain the same resource.
  await page.goto(origin + "/#/S021?session=" + session);
  await expect(page.locator(".bubble.nora")).toBeVisible();
  await expect(page).toHaveURL(origin + "/conversations/" + session);
  await page.reload();
  await expect(page.locator(".bubble.nora")).toBeVisible();
  expect(puts.length).toBe(0);
  for (const [path, id] of [
    ["/prompts", "S109"],
    ["/agents", "S150"],
    ["/reglages/fournisseurs", "S055"],
    ["/connexions", "S061"],
    ["/runs", "S037"],
    ["/reglages", "S079"],
  ]) {
    const result = await page.goto(origin + path);
    expect(result.status()).toBe(200);
    if (id === "S109") {
      await expect(
        page.locator('#settings[data-overlay="prompt-library"]'),
      ).toBeVisible();
      await expect(page.locator('[data-screen="S003"]')).toBeVisible();
    } else
      await expect(
        page.locator('[data-screen="' + id + '"]').first(),
      ).toBeVisible();
    expect(new URL(page.url()).hash).toBe("");
  }
  await page.goto(origin + "/agents");
  await page.screenshot({ path: folder + "/agents-1440.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/conversations/" + session);
  await expect(page.locator("#prompt")).toBeVisible();
  await expect(page.locator(".desktop-sidebar")).toBeHidden();
  await expect(page.locator(".menu-trigger")).toBeVisible();
  await page.screenshot({ path: folder + "/conversation-390.png" });
  report.checks = {
    ...report.checks,
    desktopFourWidths: true,
    semanticPathsAndDirectRefresh: true,
    legacyBookmarksPreserveIdentity: true,
    historyBackForwardWithoutReload: true,
    overlayUrlsRetainConversation: true,
    mobileUnchanged: true,
  };
  expect(posts.length).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(
  JSON.stringify({
    passed: report.passed,
    checks: report.checks,
    errors: report.errors,
  }),
);
