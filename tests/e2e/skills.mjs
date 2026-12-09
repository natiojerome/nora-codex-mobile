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
const folder = "qualification/ui/skills";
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
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /Content Security Policy|Refused to/.test(m.text())
    )
      report.errors.push(m.text());
  });
  await page.goto(origin + "/skills");
  await expect(page).toHaveTitle("Skills · Nora");
  await expect(
    page.getByRole("switch", { name: "quality-check" }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".skill-row")).toHaveCount(2);
  expect(await page.locator(".skill-row img").count()).toBe(0);
  expect(await page.evaluate(() => window.skillInjected)).toBeUndefined();
  await page.locator("#skill-search").fill("quality");
  await expect(page.locator(".skill-row")).toHaveCount(1);
  await page.locator("#skill-search").fill("");
  await page.getByRole("button", { name: "Inactifs", exact: true }).click();
  await expect(page.locator(".skill-row")).toHaveCount(1);
  await expect(page.locator(".skill-row")).toContainText("project-review");
  await page.getByRole("button", { name: "Tous", exact: true }).click();
  await page.getByRole("switch", { name: "quality-check" }).click();
  await expect(
    page.getByRole("switch", { name: "quality-check" }),
  ).toHaveAttribute("aria-checked", "false");
  expect(skillWrites.length).toBe(1);
  expect(skillWrites[0].enabled).toBe(false);
  expect("path" in skillWrites[0]).toBe(false);
  await page.reload();
  await expect(
    page.getByRole("switch", { name: "quality-check" }),
  ).toHaveAttribute("aria-checked", "false");
  conflict = true;
  await page.getByRole("switch", { name: "quality-check" }).click();
  await expect(page.getByRole("alert")).toContainText("changé ailleurs");
  await expect(
    page.getByRole("switch", { name: "quality-check" }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Actualiser les skills", exact: true })
    .click();
  await expect(
    page.getByRole("switch", { name: "quality-check" }),
  ).toBeEnabled();
  unknown = true;
  await page.getByRole("switch", { name: "quality-check" }).click();
  await expect(page.getByRole("alert")).toContainText("à vérifier");
  const afterUnknown = skillWrites.length;
  await page
    .getByRole("button", { name: "Actualiser les skills", exact: true })
    .click();
  await expect(
    page.getByRole("switch", { name: "quality-check" }),
  ).toHaveAttribute("aria-checked", "true");
  expect(skillWrites.length).toBe(afterUnknown);
  await page
    .getByRole("button")
    .filter({ has: page.locator("strong", { hasText: "quality-check" }) })
    .click();
  await expect(page.locator("#settings")).toContainText("ne donne aucun droit");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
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
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const y = (await page.locator(".app-head").boundingBox()).y;
    await page
      .locator(".content")
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    expect((await page.locator(".app-head").boundingBox()).y).toBe(y);
    await page.locator(".content").evaluate((el) => (el.scrollTop = 0));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: folder + "/catalogue-" + width + ".png" });
  }
  failList = true;
  await page
    .getByRole("button", { name: "Actualiser les skills", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("pas disponible");
  expect(await page.locator(".skill-row").count()).toBe(0);
  failList = false;
  await page
    .getByRole("button", { name: "Actualiser les skills", exact: true })
    .click();
  await expect(page.locator(".skill-row")).toHaveCount(2);
  const session = "10000000-0000-4000-8000-000000000001";
  await page.goto(origin + "/conversations/" + session);
  await expect(page.locator("#prompt")).toBeVisible();
  await page.locator("#prompt").fill("Brouillon du projet à conserver");
  await page.getByRole("link", { name: "Skills", exact: true }).click();
  await expect(page).toHaveURL(origin + "/skills?conversation=" + session);
  await expect(page.locator(".skill-row")).toHaveCount(2);
  expect(lastWorkspace).toBe("project-one");
  await page.reload();
  await expect(page.locator(".skill-row")).toHaveCount(2);
  expect(lastWorkspace).toBe("project-one");
  await page.goto(origin + "/conversations/" + session);
  await expect(page.locator("#prompt")).toHaveValue(
    "Brouillon du projet à conserver",
  );
  expect(puts.length).toBe(0);
  expect(posts.length).toBe(0);
  report.checks = {
    realRouteAndLoadedState: true,
    searchFiltersAndEscaping: true,
    desiredStateAndNoPathsInMutation: true,
    reloadPersistence: true,
    conflictReloadWithoutOverwrite: true,
    unknownOutcomeNoAutomaticReplay: true,
    detailsOverlay: true,
    conversationWorkspaceAndDraftSurviveReload: true,
    mobileDesktopAndFixedHeader: true,
    unavailableDistinctFromEmpty: true,
  };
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
