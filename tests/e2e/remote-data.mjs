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
const report = {
  at: new Date().toISOString(),
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  errors: [],
  checks: {},
  screens: [],
};
const ownerId = randomUUID();
const projectId = randomUUID(),
  threadId = randomUUID(),
  messageId = randomUUID(),
  durableSession = randomUUID();
let projects = [
    {
      id: projectId,
      name: "Projet de qualification",
      objective: "Un résultat clair",
      objectiveExcerpt: "Un résultat clair",
      description: "Données synthétiques",
      nextAction: "Définir les étapes",
      status: "active",
      version: 1,
      updatedAt: "2026-11-27T17:00:00Z",
    },
  ],
  items = [],
  missions = [],
  connected = false,
  firstCreateLost = true,
  createCalls = 0,
  firstPayload = null,
  conflict = false;
const receipts = new Map(),
  shared = [
    {
      id: threadId,
      title: "Historique partagé de qualification",
      lastSequence: 2,
      updatedAt: "2026-11-27T17:00:00Z",
    },
  ];
try {
  await mkdir("qualification/ui/onde-product/regression/remote-data", {
    recursive: true,
  });
  const ctx = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  const sessions = sessionFixture(missions, () => ({
    provider: "chatgpt",
    model: "fixture-model",
    effort: "medium",
  }));
  const backend = async (r) => {
    if (await sessions(r)) return;
    const u = new URL(r.request().url()),
      p = u.pathname,
      method = r.request().method(),
      body = r.request().postDataJSON();
    const ok = (x) => r.fulfill({ json: x }),
      fail = (status, code) => r.fulfill({ status, json: { error: { code } } });
    if (p === "/ui/session")
      return ok({
        authenticated: true,
        accountRequired: true,
        configured: true,
        profileManagement: true,
        mcpConnections: true,
        account: { id: ownerId, email: "fixture@example.test" },
        services: ["memory", "projects", "vault"],
      });
    if (p === "/ui/engine")
      return ok({
        required: false,
        ready: true,
        available: true,
        version: "0.167.0",
        login: null,
        profile: {
          provider: "chatgpt",
          model: "fixture-model",
          effort: "medium",
          name: "Qualification",
          timezone: "UTC",
        },
        providers: [
          { id: "chatgpt", name: "ChatGPT", configured: true, connected: true },
        ],
      });
    if (p === "/ui/missions") {
      if (method === "GET") return ok({ items: missions, nextAfter: null });
      firstPayload = body;

      const m = {
        ...body,
        id: randomUUID(),
        sessionId: body.sessionId ?? durableSession,
        status: "succeeded",
        result: "Réponse synthétique",
        cancelRequested: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      missions.push(m);
      return ok(m);
    }
    if (p === "/ui/capabilities")
      return ok({
        version: 1,
        engine: { name: "codex", policies: ["read-only"] },
        voice: false,
        interactiveApprovals: false,
        remoteDataConnections: false,
      });
    if (p === "/ui/mcp/policy") return ok({ projectTools: false });
    if (p === "/ui/sessions") return ok({ items: [], nextAfter: null });
    if (p.endsWith("/events")) return ok({ items: [], nextAfter: null });
    if (p === "/ui/mcp/connections")
      return ok({
        items: ["projects", "conversations"].map((service) => ({
          id: service === "projects" ? projectId : threadId,
          managedService: service,
          name: service === "projects" ? "Projets" : "Conversations",
          url: "https://mcp.example.test/" + service,
          auth: "bearer",
          enabled: true,
          required: true,
          configured: service === "projects" || connected,
          status:
            service === "projects" || connected ? "connected" : "auth_required",
          version: 1,
          tools: 14,
          allowedTools: 0,
          projectIds: null,
        })),
      });
    if (p === "/ui/data/status")
      return ok({
        services: [
          { id: "projects", configured: true, connected: true, tools: 14 },
          {
            id: "conversations",
            configured: connected,
            connected,
            tools: connected ? 14 : 0,
          },
        ],
      });
    if (p === "/ui/data/conversations/reconnect") {
      if (body.password === "wrong") return ok({ status: "auth_failed" });
      connected = true;
      return ok({ status: "connected" });
    }
    if (p === "/ui/projects") {
      if (method === "GET")
        return ok({
          items: projects.filter(
            (x) =>
              (!u.searchParams.get("query") ||
                x.name.includes(u.searchParams.get("query"))) &&
              (!u.searchParams.get("status") ||
                x.status === u.searchParams.get("status")),
          ),
          nextCursor: null,
        });
      createCalls++;
      if (receipts.has(body.operationId))
        return ok(receipts.get(body.operationId));
      const x = {
        ...body,
        id: randomUUID(),
        version: 1,
        updatedAt: new Date().toISOString(),
      };
      projects.push(x);
      receipts.set(body.operationId, x);
      if (firstCreateLost) {
        firstCreateLost = false;
        return r.abort("failed");
      }
      return ok(x);
    }
    if (p.startsWith("/ui/projects/")) {
      const id = p.split("/")[3],
        project = projects.find((x) => x.id === id);
      if (!project) return fail(404, "DATA_NOT_FOUND");
      if (p.endsWith("/items") && method === "POST") {
        const item = {
          ...body,
          id: randomUUID(),
          projectId: id,
          version: 1,
          status: body.status ?? "proposed",
        };
        items.push(item);
        return ok(item);
      }
      if (method === "PATCH") {
        if (conflict || body.expectedVersion !== project.version)
          return fail(409, "DATA_CONFLICT");
        Object.assign(project, body, { version: project.version + 1 });
        return ok(project);
      }
      return ok({
        project,
        items,
        statistics: items.length
          ? [{ kind: "goal", status: "active", count: items.length }]
          : [],
        nextCursor: null,
      });
    }
    if (p.startsWith("/ui/project-items/")) {
      const item = items.find((x) => x.id === p.split("/")[3]);
      if (method === "PATCH")
        Object.assign(item, body, { version: item.version + 1 });
      return ok(item);
    }
    if (p === "/ui/shared-conversations")
      return ok({ items: shared, nextAfterId: null });
    if (p.endsWith("/messages"))
      return ok({
        items: [
          {
            id: messageId,
            role: "user",
            content: "Texte <script>non exécutable</script>",
            createdAt: "2026-11-27T17:01:00Z",
            sequence: 1,
          },
          {
            id: randomUUID(),
            role: "assistant",
            content: "Réponse historique synthétique",
            createdAt: "2026-11-27T17:02:00Z",
            sequence: 2,
          },
        ],
        nextAfter: null,
        throughSequence: 2,
      });
    return fail(404, "UNAVAILABLE");
  };
  await ctx.route("**/ui/**", backend);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /Content Security Policy|Refused to/.test(m.text())
    )
      report.errors.push(m.text());
  });
  const capture = async (name) => {
    await expect(page.locator("#notice")).not.toHaveClass(/visible/, {
      timeout: 7000,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const file =
      "qualification/ui/onde-product/regression/remote-data/" +
      name +
      "-320.png";
    await page.screenshot({ path: file });
    report.screens.push(file);
  };
  await page.goto(origin + "/#/S007", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("heading", { name: "Projet de qualification", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".project-card").first()).toBeInViewport({
    ratio: 1,
  });
  await capture("projects");
  await page
    .getByRole("link", { name: "Projet de qualification", exact: false })
    .click();
  await expect(
    page.getByRole("heading", { name: "Prochaine action", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "+ Objectif", exact: true }).click();
  await page.getByLabel("Titre", { exact: true }).fill("Objectif mesurable");
  await page
    .getByLabel("Critères de réussite", { exact: true })
    .fill("Une preuve de validation");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Objectif mesurable", exact: true }),
  ).toBeVisible();
  await capture("project");
  await page
    .getByRole("link", { name: "Réglages du projet", exact: false })
    .click();
  await page
    .getByLabel("Prochaine action", { exact: true })
    .fill("Action corrigée");
  conflict = true;
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("a changé");
  await expect(
    page.getByLabel("Prochaine action", { exact: true }),
  ).toHaveValue("Action corrigée");
  report.checks.versionConflictPreservesDraft = true;
  conflict = false;
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(
    page.getByText("Action corrigée", { exact: true }),
  ).toBeVisible();
  report.checks.projectAndGoalWrites = true;
  await page.goto(origin + "/#/S007", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Nouveau projet", exact: true }).click();
  await expect(page.locator("#settings #data-project-form")).toBeVisible();
  await page
    .getByLabel("Nom du projet", { exact: true })
    .fill("Projet après coupure");
  await page
    .getByLabel("Résultat attendu", { exact: true })
    .fill("Un seul projet créé");
  await page
    .getByRole("button", { name: "Créer le projet", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Vérifier la création", exact: true }),
  ).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await page
    .getByRole("button", { name: "Vérifier la création", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Vérifier la création", exact: true }),
  ).toHaveCount(0);
  expect(createCalls).toBe(2);
  expect(projects.filter((p) => p.name === "Projet après coupure").length).toBe(
    1,
  );
  report.checks.lostCreateReplaysSameReceiptAfterReload = true;
  await page.goto(origin + "/#/S007", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("heading", { name: "Projet après coupure", exact: true }),
  ).toBeVisible();
  report.checks.reloadPersistence = true;
  const second = await browser.newContext({
    viewport: { width: 360, height: 648 },
  });
  await second.route("**/ui/**", backend);
  const secondPage = await second.newPage();
  await secondPage.goto(origin + "/#/S007", { waitUntil: "networkidle" });
  await expect(
    secondPage.getByRole("heading", {
      name: "Projet après coupure",
      exact: true,
    }),
  ).toBeVisible();
  expect(
    await secondPage.evaluate(() =>
      sessionStorage.getItem("nora-project-create"),
    ),
  ).toBeNull();
  await second.close();
  report.checks.secondBrowserReadsServerData = true;

  await page.goto(origin + "/#/S061", { waitUntil: "networkidle" });
  await page
    .locator('.connection-service[data-service="conversations"]')
    .getByRole("button", { name: "Reconnecter", exact: true })
    .click();
  await page
    .getByLabel("Mot de passe du compte Nora", { exact: true })
    .fill("wrong");
  await page.locator('button[form="connection-form"]').click();
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await expect(
    page.getByLabel("Mot de passe du compte Nora", { exact: true }),
  ).toHaveValue("");
  await capture("connections");
  await page
    .getByLabel("Mot de passe du compte Nora", { exact: true })
    .fill("synthetic-password-fixture");
  await page.locator('button[form="connection-form"]').click();
  await expect(
    page.locator(
      '[data-service="conversations"] .connection-service-heading .badge',
    ),
  ).toHaveText("Connecté");
  const storage = await page.evaluate(() =>
    JSON.stringify({ ...sessionStorage, ...localStorage }),
  );
  expect(storage).not.toContain("synthetic-password-fixture");
  report.checks.passwordClearedAndNotStored = true;
  await page.goto(origin + "/conversations");
  await page
    .getByRole("link", {
      name: "Historique partagé de qualification",
      exact: false,
    })
    .click();
  await expect(
    page.getByText("Texte <script>non exécutable</script>", { exact: true }),
  ).toBeVisible();
  await capture("shared-history");
  await expect(
    page.getByRole("heading", {
      name: "Conversation du compte",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator(".data-history-message time").first()).toHaveText(
    /^\d{2}\/\d{2} \d{2}:\d{2}$/,
  );
  report.checks.sharedHistoryEscaped = true;
  await page.goto(origin + "/#/S122", { waitUntil: "networkidle" });
  await page
    .getByRole("button", { name: "Créer la conversation", exact: true })
    .click();
  await expect(page.locator("#prompt")).toBeVisible();
  const temporary = await page.evaluate(
    () => /^\/conversations\/([0-9a-f-]{36})/.exec(location.pathname)?.[1],
  );
  await page.evaluate((id) => {
    localStorage.setItem(
      "nora-station-v1:prompts",
      JSON.stringify([
        {
          id: crypto.randomUUID(),
          name: "Prompt de test",
          body: "Prompt synthétique",
          usage: "active",
          scope: "conversation",
          sessionId: id,
          active: true,
          updatedAt: new Date().toISOString(),
        },
      ]),
    );
  }, temporary);
  await page.locator("#prompt").fill("Premier message");
  await page.locator('#composer button[type="submit"]').click();
  await expect(
    page.getByText("Réponse synthétique", { exact: true }),
  ).toBeVisible();
  expect(firstPayload.sessionId).toBe(temporary);
  expect(firstPayload.prompt).toContain("Prompt synthétique");
  const scope = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("nora-station-v1:prompts"))[0].sessionId,
  );
  expect(scope).toBe(firstPayload.sessionId);
  report.checks.firstMessageCreatesServerSessionAndKeepsPromptScope = true;
  await capture("first-message");
  for (const [width, height] of [
    [360, 648],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(origin + "/#/S007", { waitUntil: "networkidle" });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(
      page.getByRole("heading", { name: "Projet après coupure", exact: true }),
    ).toBeVisible();
  }
  report.checks.mobileTabletDesktop = true;
  await ctx.close();
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    "qualification/ui/onde-product/regression/remote-data/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
