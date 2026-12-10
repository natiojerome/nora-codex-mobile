import { resolvePersona } from "../../dist/server/core/personas.js";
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
  if (
    p === "/ui/sessions/10000000-0000-4000-8000-000000000001" &&
    method === "GET"
  )
    return r.fulfill({
      json: {
        id: "10000000-0000-4000-8000-000000000001",
        workspace: "project-one",
        title: "Contexte de projet",
        engine: profile,
        createdAt: "2026-11-28T10:00:00Z",
        updatedAt: "2026-11-28T10:00:00Z",
      },
    });
  if (p === "/ui/personas" && method === "GET")
    return r.fulfill({
      json: personaSettings(u.searchParams.get("sessionId")),
    });
  if (p === "/ui/personas" && method === "POST") {
    const input = request.postDataJSON();
    personaWrites.push(input);
    const key =
      input.scope === "conversation"
        ? "conversation:" + input.sessionId
        : input.scope;
    if (conflictPersona) {
      conflictPersona = false;
      personaVersions.set(key, (personaVersions.get(key) ?? 0) + 1);
      personaValues.set(key, {
        mode: "custom",
        name: "Autre version",
        instructions: "Une autre préférence enregistrée.",
        preferences: { tone: "warm" },
      });
    }
    if (
      input.expectedRevision !==
      String(personaVersions.get(key) ?? 0).padStart(64, "0")
    )
      return r.fulfill({ status: 409, json: { error: { code: "CONFLICT" } } });
    personaValues.set(key, input.document);
    personaVersions.set(key, (personaVersions.get(key) ?? 0) + 1);
    if (unknownPersona) {
      unknownPersona = false;
      return r.fulfill({
        status: 503,
        json: { error: { code: "UNAVAILABLE" } },
      });
    }
    return r.fulfill({ json: personaSettings(input.sessionId) });
  }
  if (await sessions(r)) return;
  const send = (body, status = 200) => r.fulfill({ status, json: body });
  if (p === "/ui/skills" && method === "GET") {
    if (failList) return send({ error: { code: "UNAVAILABLE" } }, 503);
    lastWorkspace = u.searchParams.get("workspace");
    return send(skillCatalog());
  }
  if (p === "/ui/skills/config") {
    const input = request.postDataJSON();
    skillWrites.push(input);
    if (conflict) {
      conflict = false;
      skillRevision++;
      return send({ error: { code: "CONFLICT" } }, 409);
    }
    if (input.revision !== String(skillRevision).padStart(64, "0"))
      return send({ error: { code: "CONFLICT" } }, 409);
    skillEnabled = input.enabled;
    skillRevision++;
    if (unknown) {
      unknown = false;
      return send({ error: { code: "OUTCOME_UNKNOWN" } }, 503);
    }
    return send(skillCatalog());
  }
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
  if (p === "/ui/mcp/policy") return send({ projectTools: false });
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
const folder = "qualification/ui/personas";
const personaValues = new Map(),
  personaVersions = new Map(),
  personaWrites = [];
let conflictPersona = false,
  unknownPersona = false;
const blank = () => ({
  mode: "inherit",
  name: "Nora",
  instructions: "",
  preferences: {},
});
const layer = (key, scope) => ({
  scope,
  revision: String(personaVersions.get(key) ?? 0).padStart(64, "0"),
  document: personaValues.get(key) ?? blank(),
});
function personaSettings(session) {
  const layers = [layer("installation", "installation")];
  if (session) {
    layers.push(
      layer("project", "project"),
      layer("conversation:" + session, "conversation"),
    );
  }
  const { instructions, ...effective } = resolvePersona("FIXTURE_BASE", layers);
  return { layers, effective };
}

let skillEnabled = true,
  skillRevision = 0,
  conflict = false,
  unknown = false,
  failList = false;
const skillWrites = [];
let lastWorkspace = "demo";
function skillCatalog() {
  return {
    workspace: lastWorkspace,
    revision: String(skillRevision).padStart(64, "0"),
    items: [
      {
        id: "a".repeat(64),
        name: "quality-check",
        description: "Vérifier un résultat avec des preuves concrètes.",
        scope: "user",
        enabled: skillEnabled,
      },
      {
        id: "b".repeat(64),
        name: "project-review",
        description:
          '<img src=x onerror="window.skillInjected=true"> Instructions de relecture.',
        scope: "repo",
        enabled: false,
      },
    ],
    warnings: 0,
    truncated: false,
  };
}
await mkdir(folder, { recursive: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.route("**/ui/**", backend);
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.goto(origin + "/agents?agent=principal");
  await expect(page).toHaveURL(origin + "/agents?agent=principal");
  await page.locator('[data-action="agent-primary-persona"]').click();
  await page.locator('[name="persona-mode"]').selectOption("custom");
  await page.locator('[name="persona-name"]').fill("Nora directe");
  await page
    .locator('[name="persona-instructions"]')
    .fill("Répondre avec des preuves concrètes.");
  await page.locator('[name="persona-language"]').selectOption("fr");
  await page.locator('[name="persona-tone"]').selectOption("direct");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.locator("#settings")).toContainText("Nora directe");
  await page.reload();
  await expect(page.locator("#settings")).toContainText("Nora directe");
  expect(personaWrites.length).toBe(1);
  report.checks.installationPersistsOnServer = true;
  const session = "10000000-0000-4000-8000-000000000001";
  await page.goto(origin + "/conversations/" + session);
  await page.locator("#prompt").fill("Brouillon conservé");
  await page
    .getByRole("button", { name: "Réglages de la conversation", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Personnalité de la conversation", exact: true })
    .click();
  await expect(page).toHaveURL(
    new RegExp("/reglages/personnalite\\?conversation=" + session),
  );
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Gérer Nora", exact: true }),
  ).toHaveAttribute("href", "/agents?agent=principal");
  await expect(
    page.getByRole("button", { name: "Modifier", exact: true }),
  ).toHaveCount(0);
  report.checks.inheritedPrincipalManagedOnlyFromAgentProfile = true;
  await page.getByRole("button", { name: "Projet", exact: true }).click();
  await page.getByRole("button", { name: "Modifier", exact: true }).click();
  await page.locator('[name="persona-mode"]').selectOption("custom");
  await page.locator('[name="persona-name"]').fill("Nora projet");
  await page
    .locator('[name="persona-instructions"]')
    .fill("Expliquer les choix du projet.");
  await page.locator('[name="persona-language"]').selectOption("en");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page.getByRole("button", { name: "Ce fil", exact: true }).click();
  await page.getByRole("button", { name: "Modifier", exact: true }).click();
  await page.locator('[name="persona-mode"]').selectOption("base");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.locator(".content")).toContainText("Anglais");
  await expect(page.locator(".content")).toContainText("Direct");
  report.checks.scopeInheritanceAndBaseReset = true;
  await page.getByRole("button", { name: "Modifier", exact: true }).click();
  await page.locator('[name="persona-mode"]').selectOption("custom");
  await page.locator('[name="persona-name"]').fill("Nora exploratrice");
  await page
    .locator('[name="persona-instructions"]')
    .fill("Comparer les pistes avant de conclure.");
  conflictPersona = true;
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.locator('#settings [role="alert"]')).toBeVisible();
  await expect(page.locator('[name="persona-instructions"]')).toHaveValue(
    "Comparer les pistes avant de conclure.",
  );
  await page
    .getByRole("button", { name: "Relire la version actuelle", exact: true })
    .click();
  await expect(page.locator("#settings")).toContainText("Autre version");
  await expect(page.locator('[name="persona-instructions"]')).toHaveValue(
    "Comparer les pistes avant de conclure.",
  );
  await page
    .getByRole("button", { name: "Enregistrer ce brouillon", exact: true })
    .click();
  await expect(page.locator("#settings")).not.toBeVisible();
  report.checks.conflictRequiresReviewAndPreservesDraft = true;
  await page.getByRole("button", { name: "Modifier", exact: true }).click();
  await page.locator('[name="persona-verbosity"]').selectOption("concise");
  unknownPersona = true;
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.locator('#settings [role="alert"]')).toBeVisible();
  const writes = personaWrites.length;
  await page
    .getByRole("button", { name: "Relire la version actuelle", exact: true })
    .click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(personaWrites.length).toBe(writes);
  report.checks.unknownWriteConfirmedWithoutReplay = true;
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exporter le Markdown", exact: true })
    .click();
  const download = await downloadEvent;
  const exported = await readFile(await download.path(), "utf8");
  expect(exported).toContain("Nora exploratrice");
  expect(exported).not.toContain("FIXTURE_BASE");
  report.checks.portableMarkdownExport = true;
  await page.getByRole("button", { name: "Modifier", exact: true }).click();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(
      page.getByRole("button", { name: "Enregistrer", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/editor-" + width + ".png" });
  }
  await page.keyboard.press("Escape");
  await page.goto(origin + "/conversations/" + session);
  await expect(page.locator("#prompt")).toHaveValue("Brouillon conservé");
  await page.goto(origin + "/agents?agent=principal");
  await expect(page).toHaveURL(origin + "/agents?agent=principal");
  const clean = await browser.newContext();
  await clean.route("**/ui/**", backend);
  const fresh = await clean.newPage();
  await fresh.goto(origin + "/reglages/personnalite");
  await expect(fresh.locator("#settings")).toContainText("Nora directe");
  await clean.close();
  report.checks.cleanBrowserAndConversationDraftPreserved = true;
  report.checks.mobileDesktopOverlay = true;
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  server.close();
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
