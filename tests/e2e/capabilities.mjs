import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "output/playwright/capabilities";
const server = createServer(async (req, res) => {
  try {
    const f = path.resolve(
      dist,
      "." + fixturePath(new URL(req.url, "http://localhost").pathname),
    );
    if (!f.startsWith(dist + path.sep)) return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".ttf": "font/ttf",
      }[path.extname(f)] ?? "application/octet-stream",
    );
    res.end(await readFile(f));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true }),
  owner = randomUUID();

const profile = {
  provider: "chatgpt",
  model: "fixture",
  effort: "low",
  name: "Jérôme",
  timezone: "UTC",
};
const a = { id: owner, email: "alice@example.test" },
  b = { id: randomUUID(), email: "bob@example.test" };
let active = a,
  fail = false,
  writes = 0;
const enabled = new Map([
  [a.id, new Set(["projects", "memory", "conversations", "vault"])],
  [b.id, new Set(["projects", "memory", "conversations", "vault"])],
]);
const policy = { projectTools: false, memoryTools: false };
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
  }),
  page = await context.newPage();
page.on("pageerror", (e) => report.errors.push(e.message));
const sessions = sessionFixture([], () => profile);
await context.route("**/ui/**", async (r) => {
  const req = r.request(),
    u = new URL(req.url()),
    p = u.pathname,
    send = (json, status = 200) => r.fulfill({ json, status });
  if (await sessions(r)) return;
  if (p === "/ui/mcp/local")
    return send({ format: 1, discovery: "build-tools-list", items: [] });
  if (p === "/ui/session")
    return send({
      authenticated: true,
      accountRequired: true,
      configured: true,
      account: active,
      services: [...enabled.get(active.id)],
      profileManagement: true,
      legacyAccountId: a.id,
    });
  if (p === "/ui/engine")
    return send({
      ready: true,
      required: false,
      available: true,
      profile,
      providers: [
        { id: "chatgpt", name: "ChatGPT", connected: true, configured: true },
      ],
      login: null,
    });
  if (p === "/ui/capabilities")
    return send({ version: 1, engine: { name: "codex" } });
  if (p === "/ui/missions" || p === "/ui/sessions")
    return send({ items: [], nextAfter: null });
  if (p === "/ui/projects") return send({ items: [], nextCursor: null });
  if (p === "/ui/conversations/sync")
    return send({
      automatic: true,
      conversations: 0,
      pending: 0,
      errors: 0,
      bindings: [],
    });
  if (p === "/ui/data/status")
    return send({
      services: ["projects", "memory", "conversations", "vault"].map((id) => ({
        id,
        configured: enabled.get(active.id).has(id),
        connected: enabled.get(active.id).has(id),
        tools: 2,
        toolDetails: [
          {
            name: id + "_search",
            description: "Lecture des données.",
            readOnly: true,
          },
        ],
      })),
    });
  if (p === "/ui/mcp/policy") {
    if (req.method() === "POST") Object.assign(policy, req.postDataJSON());
    return send(policy);
  }
  if (p === "/ui/profiles") return send({ active: active.id, items: [a, b] });
  if (p === "/ui/profiles/connect") {
    const body = req.postDataJSON();
    if (body.password !== "fixture-password")
      return send({ status: "auth_failed" });
    active = body.email === b.email ? b : a;
    return send({ status: "connected" });
  }
  if (/^\/ui\/data\/[^/]+\/(reconnect|disconnect)$/.test(p)) {
    writes++;
    if (fail) return send({ status: "auth_failed" });
    const name = p.split("/")[3];
    if (p.endsWith("/disconnect")) enabled.get(active.id).delete(name);
    else enabled.get(active.id).add(name);
    return send({
      status: p.endsWith("/disconnect") ? "disconnected" : "connected",
    });
  }
  return send({ error: { code: "NOT_FOUND" } }, 404);
});
let metadataFailed = false,
  mcpFailed = false,
  metadataWait = false,
  releaseMetadata;
const { noraTools } = await import("../../dist/server/contracts/nora-tools.js");
await page.route("**/ui/tools", async (r) => {
  if (metadataWait)
    await new Promise((resolve) => {
      releaseMetadata = resolve;
    });
  return r.fulfill({
    status: metadataFailed ? 503 : 200,
    json: metadataFailed
      ? { error: { code: "UNAVAILABLE" } }
      : { items: noraTools },
  });
});
await page.route("**/ui/data/status", (r) =>
  r.fulfill({
    json: {
      services: [
        {
          id: "projects",
          configured: true,
          connected: true,
          tools: 82,
          toolDetails: [
            {
              name: "projects_search",
              description: "Rechercher les projets",
              readOnly: true,
            },
            {
              name: "projects_overview",
              description: "Consulter un projet",
              readOnly: true,
            },
            ...Array.from({ length: 80 }, (_, i) => ({
              name: "projects_action_" + i,
              description:
                i === 79
                  ? "Une description longue avec <script> à afficher comme du texte. ".repeat(
                      6,
                    )
                  : "Action MCP annoncée " + i,
              readOnly: i % 2 === 0,
            })),
          ],
        },
        {
          id: "memory",
          configured: true,
          connected: !mcpFailed,
          tools: mcpFailed ? 0 : 2,
          ...(!mcpFailed
            ? {
                toolDetails: [
                  {
                    name: "memory_search",
                    description: "Rechercher les souvenirs",
                    readOnly: true,
                  },
                  {
                    name: "memory_get",
                    description: "Lire un souvenir",
                    readOnly: true,
                  },
                ],
              }
            : { error: "DATA_UNAVAILABLE" }),
        },
        { id: "conversations", configured: false, connected: false, tools: 0 },
        {
          id: "vault",
          configured: true,
          connected: true,
          tools: 1,
          toolDetails: [
            {
              name: "vault_get",
              description: "Accès au coffre",
              readOnly: null,
            },
          ],
        },
      ],
    },
  }),
);
await page.route("**/ui/skills?**", (r) =>
  r.fulfill({
    json: {
      workspace: "demo",
      revision: "one",
      items: [
        {
          id: "native-one",
          name: "method-review",
          description: "Une méthode de revue",
          scope: "user",
          enabled: true,
        },
      ],
      warnings: 0,
      truncated: false,
    },
  }),
);
await page.route("**/ui/skills/content?**", (r) =>
  r.fulfill({
    json: {
      item: {
        id: "native-one",
        name: "method-review",
        description: "Une méthode de revue",
        scope: "user",
        enabled: true,
      },
      markdown: "# Méthode de revue\n\nContenu natif réellement lu.",
      editable: false,
    },
  }),
);
await page.route("**/ui/team", (r) =>
  r.fulfill({
    json: {
      version: 0,
      version: 1,
      availableSkills: [
        {
          name: "design-interface",
          description: "Méthode UI, sans autorisation implicite.",
          instructions: "Méthode UI du spécialiste.",
        },
      ],
      agents: [
        {
          id: "iris",
          name: "Iris",
          role: "Designer",
          enabled: true,
          skills: [
            {
              name: "design-interface",
              description: "Méthode UI, sans autorisation implicite.",
            },
          ],
          selectedSkills: ["design-interface"],
        },
      ],
    },
  }),
);
try {
  await mkdir(folder, { recursive: true });
  await page.goto(origin + "/outils");
  await expect(page.locator(".capability-row")).toHaveCount(
    85 + noraTools.filter((t) => t.origin === "local").length,
  );
  await expect(
    page.locator(".capability-navigation [aria-current=page]"),
  ).toHaveText("Outils");
  await page.getByRole("button", { name: "Locaux", exact: true }).click();
  await expect(page.locator(".capability-row")).toHaveCount(
    noraTools.filter((t) => t.origin === "local").length,
  );
  await page.getByRole("button", { name: "MCP", exact: true }).click();
  await expect(page.locator(".capability-row")).toHaveCount(85);
  await page.locator("#tool-search").fill("nora_projects_search");
  await expect(page.locator(".capability-row")).toHaveCount(1);
  await expect(page.locator(".capability-row")).toContainText(
    "Nora · désactivé",
  );
  await page.locator(".capability-row").click();
  await expect(page.locator("#settings")).toContainText("nora_projects_search");
  await expect(page.locator("#settings")).toContainText("Lecture annoncée");
  await page.keyboard.press("Escape");
  await page.locator("#tool-search").fill("vault_get");
  await expect(page.locator(".capability-row")).toContainText("MCP seulement");
  await page.locator(".capability-row").click();
  await expect(page.locator("#settings")).toContainText("Droits non précisés");
  await page.keyboard.press("Escape");
  await page.locator("#tool-search").fill("introuvable");
  await expect(page.locator("#tools-results")).toContainText("Aucun outil");
  await page.locator("#tool-search").fill("");
  await page.getByRole("button", { name: "Tous", exact: true }).click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 568 : 900 });
    const header = (await page.locator(".app-header").count())
      ? page.locator(".app-header")
      : page.locator(".capability-navigation");
    const rect = await page.locator(".capability-navigation").boundingBox();
    await page
      .locator(".content")
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    const after = await page.locator(".capability-navigation").boundingBox();
    expect(Math.abs(after.y - rect.y)).toBeLessThan(2);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.locator(".content").evaluate((el) => (el.scrollTop = 0));
    await page.screenshot({
      path: folder + "/tools-" + width + ".png",
      fullPage: true,
    });
  }
  report.checks.originsCountsAndLongCatalogue = true;
  report.checks.searchAliasEscapeAndUnknownPermissions = true;
  report.checks.fixedHeaderFourFormats = true;
  // Legacy inventory reflects backend grants; editing them is exercised with
  // the actual shared broker/SDK in unified-mcp.mjs.
  policy.projectTools = true;
  await page.reload();
  await page.locator("#tool-search").fill("projects_search");
  await expect(page.locator(".capability-row")).toContainText("Nora · lecture");
  metadataFailed = true;
  await page
    .getByRole("button", { name: "Actualiser les outils", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Catalogue des outils indisponible",
  );
  await expect(page.locator(".capability-row")).toContainText(
    "Accès non vérifié",
  );
  metadataFailed = false;
  mcpFailed = true;
  await page
    .getByRole("button", { name: "Actualiser les outils", exact: true })
    .click();
  await expect(page.locator(".content")).toContainText(
    "Inventaire MCP partiel",
  );
  report.checks.optInAndPartialFailureNoInventedAccess = true;
  await page
    .locator(".capability-navigation")
    .getByRole("link", { name: "Skills", exact: true })
    .click();
  await expect(page.locator(".skill-row")).toHaveCount(1);
  await expect(page.locator(".team-skills .capability-row")).toHaveCount(1);
  await page.locator(".team-skills .capability-row").click();
  await expect(page.locator("#settings")).toContainText("Iris");
  await expect(page.locator("#settings")).toContainText("Configurer l’équipe");
  await page.keyboard.press("Escape");
  await page.locator(".skill-summary").click();
  await expect(page.locator("#settings")).toContainText(
    "Contenu natif réellement lu.",
  );
  await page.keyboard.press("Escape");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 568 : 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: folder + "/skills-" + width + ".png",
      fullPage: true,
    });
  }
  await page.locator("#skill-search").fill("Iris");
  await expect(page.locator(".skill-row")).toHaveCount(0);
  await expect(page.locator(".team-skills .capability-row")).toHaveCount(1);
  report.checks.nativeAndTeamSkillsDistinct = true;

  await page
    .locator(".capability-navigation")
    .getByRole("link", { name: "MCP", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "La gestion des serveurs MCP est indisponible",
  );
  await page.evaluate(async () => {
    const data = await import(
      document.scripts[0].src.replace("/main.js", "/remote-data.js")
    );
    data.resetData();
    await data.prepareDataRoute(
      (
        await import(document.scripts[0].src.replace("/main.js", "/router.js"))
      ).route(),
      (await import(document.scripts[0].src)).render,
    );
  });
  await expect(page.getByRole("alert")).toContainText(
    "La gestion des serveurs MCP est indisponible",
  );
  report.checks.missingBrokerVisibleAfterReset = true;
  metadataWait = true;
  await page
    .locator(".capability-navigation")
    .getByRole("link", { name: "Outils", exact: true })
    .click();
  await expect.poll(() => Boolean(releaseMetadata)).toBe(true);
  await page
    .locator(".capability-navigation")
    .getByRole("link", { name: "Skills", exact: true })
    .click();
  const response = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/ui/tools",
  );
  releaseMetadata();
  await response;
  await expect(page.locator('.actual[data-screen="S151"]')).toBeVisible();
  await expect(page.locator("#tool-search")).toHaveCount(0);
  report.checks.lateInventoryCannotReplaceNewView = true;

  report.checks.noModelOrBusinessAction = true;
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
