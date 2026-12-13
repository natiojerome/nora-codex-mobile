import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { devTeam } from "../../dist/server/core/dev-team.js";
import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
const folder = process.env.NORA_LIST_OUTPUT ?? "output/playwright/list-refresh";
await mkdir(folder, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    const file = path.resolve(
      "apps/web/dist",
      "." + fixturePath(new URL(req.url, "http://fixture").pathname),
    );
    if (!file.startsWith(path.resolve("apps/web/dist") + path.sep))
      throw Error();
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".ttf": "font/ttf",
      }[path.extname(file)] ?? "application/octet-stream",
    );
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch();
const owner = randomUUID(),
  session = randomUUID(),
  mission = randomUUID();
const item = {
  id: mission,
  sessionId: session,
  workspace: "demo",
  prompt: "Demande de qualification avec un titre long pour vérifier la liste",
  displayPrompt:
    "Demande de qualification avec un titre long pour vérifier la liste",
  status: "succeeded",
  result: "Réponse visible",
  createdAt: "2026-12-09T05:00:00Z",
  updatedAt: "2026-12-09T05:00:01Z",
  engine: { provider: "chatgpt", model: "fixture", effort: "low" },
  cancelRequested: false,
};
const missions = [item],
  sessions = sessionFixture(missions);
let version = 1,
  docs = [
    {
      id: randomUUID(),
      name: "Prompt initial",
      body: "Texte initial",
      usage: "insert",
      scope: "personal",
      active: false,
      revision: 1,
      updatedAt: item.createdAt,
    },
  ],
  failPrefs = false,
  holdPrefs = false,
  releasePrefs,
  writes = 0,
  pending = 0,
  syncErrors = 0,
  failEngine = false,
  connected = true;
const reads = new Map(),
  unknown = [],
  errors = [];
const agents = devTeam.map((a) => ({
  ...a,
  enabled: true,
  selectedSkills: a.skills.map((s) => s.name),
}));
const events = [
  {
    id: randomUUID(),
    missionId: mission,
    sequence: 1,
    kind: "created",
    data: {},
    createdAt: item.createdAt,
  },
];
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors,
};
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.route("**/ui/**", async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      p = u.pathname;
    if (p === "/ui/lookup" && req.method() === "POST") {
      const { q } = req.postDataJSON();
      return route.fulfill({
        json: {
          pending: 0,
          busy: 0,
          next: null,
          items: missions
            .filter((m) => m.prompt.includes(q))
            .map((m) => ({
              title: "Résultat",
              sessionId: m.sessionId,
              ref: m.id,
              prompt: m.prompt,
              answer: m.result ?? "",
              status: m.status,
              at: m.createdAt,
            })),
        },
      });
    }
    if (req.method() !== "GET") {
      writes++;
      return route.fulfill({
        status: 400,
        json: { error: { code: "WRITE_NOT_EXPECTED" } },
      });
    }
    reads.set(p, (reads.get(p) ?? 0) + 1);
    const send = (json) => route.fulfill({ json });
    if (p === "/ui/session")
      return send({
        authenticated: true,
        accountRequired: true,
        profilePreferences: true,
        configured: true,
        account: { id: owner, email: "fixture@example.test" },
      });
    if (p === "/ui/preferences") {
      if (holdPrefs)
        await new Promise((r) => {
          releasePrefs = r;
          setTimeout(r, 15000);
        });
      if (failPrefs)
        return route.fulfill({
          status: 503,
          json: { error: { code: "PREFERENCES_UNAVAILABLE" } },
        });
      return send({
        version,
        data: { prompts: docs, preferences: { name: "Fixture" }, archived: [] },
      });
    }
    if (p === "/ui/engine")
      return failEngine
        ? route.fulfill({
            status: 503,
            json: { error: { code: "ENGINE_UNAVAILABLE" } },
          })
        : send({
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
              { id: "chatgpt", name: "ChatGPT", configured: true, connected },
            ],
            login: null,
          });
    if (p === "/ui/engine/models")
      return send([
        {
          id: "fixture",
          name: "fixture",
          efforts: ["low"],
          defaultEffort: "low",
          isDefault: true,
        },
      ]);
    if (p === "/ui/team") return send({ version: 1, agents });
    if (p === "/ui/capabilities")
      return send({ version: 1, engine: { name: "codex" } });
    if (p === "/ui/data/status")
      return send({
        services: [
          { id: "conversations", configured: true, connected: true, tools: 0 },
        ],
      });
    if (p === "/ui/conversations/sync")
      return send({
        automatic: true,
        conversations: missions.length,
        pending,
        errors: syncErrors,
        bindings: [],
      });
    if (p === "/ui/shared-conversations")
      return send({ items: [], nextAfter: null });
    if (p === "/ui/missions")
      return send({
        items: missions.filter(
          (m) =>
            !u.searchParams.get("sessionId") ||
            m.sessionId === u.searchParams.get("sessionId"),
        ),
        nextAfter: null,
      });
    if (p.endsWith("/events")) return send({ items: events, nextAfter: null });
    if (await sessions(route)) return;
    unknown.push(p);
    return route.fulfill({
      status: 404,
      json: { error: { code: "UNKNOWN_FIXTURE" } },
    });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin + "/prompts?conversation=" + session);
  await expect(page.locator(".prompt-item")).toHaveCount(1);
  await expect(
    page.getByText("Prompts enregistrés dans ton profil Nora.", {
      exact: true,
    }),
  ).toHaveCount(0);
  await page.locator("#prompt-search").fill("Prompt");
  const before = reads.get("/ui/preferences") ?? 0;
  docs.push({
    ...docs[0],
    id: randomUUID(),
    name: "Prompt ajouté sur le service",
  });
  version++;
  // A read must not retry a pending profile operation.
  const key = "nora-station-v1:profile:" + owner + ":pending-operations";
  await page.evaluate(
    ({ key, id }) =>
      localStorage.setItem(
        key,
        JSON.stringify([
          {
            id,
            operation: { type: "preferences", patch: { name: "En attente" } },
          },
        ]),
      ),
    { key, id: randomUUID() },
  );
  holdPrefs = true;
  await page.locator("[data-action=prompts-refresh]").evaluate((button) => {
    button.click();
    button.click();
  });
  await expect(page.locator(".page-refresh")).toBeDisabled();
  await expect.poll(() => typeof releasePrefs).toBe("function");
  expect(reads.get("/ui/preferences") - before).toBe(1);
  holdPrefs = false;
  releasePrefs();
  await expect(page.locator(".prompt-item")).toHaveCount(2);
  await expect(page.locator("#prompt-search")).toHaveValue("Prompt");
  expect(writes).toBe(0);
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)).length,
      key,
    ),
  ).toBe(1);
  await page.evaluate((key) => localStorage.removeItem(key), key);
  report.checks.readOnlyPromptReloadPreservesSearchAndPendingOperationsAndDeduplicates = true;
  failPrefs = true;
  await page.locator("[data-action=prompts-refresh]").click();
  await expect(page.locator(".page-refresh-error")).toBeVisible();
  await expect(page.locator(".prompt-item")).toHaveCount(2);
  failPrefs = false;
  await page.locator("[data-action=prompts-refresh]").click();
  await expect(page.locator(".page-refresh-error")).toHaveCount(0);
  report.checks.errorKeepsItemsAndRetryClearsFeedback = true;
  await page.goto(origin + "/agents");
  agents[0].name = "Atlas renommé depuis le service";
  await page.locator("[data-action=team-refresh]").click();
  await expect(page.getByText(agents[0].name, { exact: true })).toBeVisible();
  await expect(page.locator(".character-note")).toHaveCount(0);
  await page.goto(origin + "/conversations");
  await expect(page.locator(".conversation-sync-status")).toHaveCount(0);
  missions.push({
    ...item,
    id: randomUUID(),
    sessionId: randomUUID(),
    prompt: "Conversation ajoutée depuis le service",
    displayPrompt: "Conversation ajoutée depuis le service",
  });
  await page.locator("[data-action=conversations-refresh]").click();
  await expect(page.locator(".conversation-entry")).toHaveCount(2);
  pending = 1;
  await page.locator("[data-action=conversations-refresh]").click();
  await expect(page.locator(".conversation-sync-status")).toContainText(
    "en attente",
  );
  pending = 0;
  syncErrors = 1;
  await page.locator("[data-action=conversations-refresh]").click();
  await expect(page.locator(".conversation-sync-status")).toContainText(
    "à vérifier",
  );
  syncErrors = 0;
  await page.locator("[data-action=conversations-refresh]").click();
  await expect(page.locator(".conversation-sync-status")).toHaveCount(0);
  report.checks.sessionsReloadAndOnlyActionableBackupStates = true;
  await page.goto(origin + "/recherche");
  await page
    .locator("#overview-search [name=q]")
    .fill("Demande de qualification");
  await page.locator("[data-action=refresh]").click();
  await expect(page.locator("#overview-search [name=q]")).toHaveValue(
    "Demande de qualification",
  );
  await expect(page.locator(".review-line:visible")).toHaveCount(1);
  await page.goto(
    origin + "/runs/" + mission + "/journal?conversation=" + session,
  );
  events.push({
    ...events[0],
    id: randomUUID(),
    sequence: 2,
    kind: "completed",
  });
  await page.locator("[data-action=journal-refresh]").click();
  await expect(
    page.getByRole("heading", { name: "completed", exact: true }),
  ).toBeVisible();
  report.checks.searchAndJournalReloadOwnSources = true;
  await page.goto(origin + "/reglages/fournisseurs");
  await expect(
    page.getByRole("heading", { name: "Connexions fournisseurs", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".provider-connection")).toHaveCount(1);
  failEngine = true;
  await page.locator("[data-action=engine-refresh]").click();
  await expect(page.locator(".content [role=alert]")).toBeVisible();
  await expect(page.locator(".provider-connection")).toHaveCount(1);
  failEngine = false;
  connected = false;
  await page.locator("[data-action=engine-refresh]").click();
  await expect(page.locator(".content [role=alert]")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Connecter", exact: true }),
  ).toBeVisible();
  report.checks.providersReadFailurePreservesRowsAndRetryReadsSource = true;

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + "/prompts?conversation=" + session);
  await expect(page.locator(".prompt-item")).toHaveCount(2);
  holdPrefs = true;
  releasePrefs = undefined;
  await page.locator("[data-action=prompts-refresh]").click();
  await expect.poll(() => typeof releasePrefs).toBe("function");
  await page.locator('.desktop-sidebar a[href="/agents"]').click();
  await expect(page.locator("#team-toolbar")).toBeVisible();
  const late = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/ui/preferences" && r.status() === 503,
  );
  failPrefs = true;
  holdPrefs = false;
  releasePrefs();
  await (await late).finished();
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  await expect(page.locator(".page-refresh-error")).toHaveCount(0);
  failPrefs = false;
  await page.goBack();
  await expect(page.locator(".prompt-item")).toHaveCount(2);
  await expect(page.locator(".page-refresh-error")).toHaveCount(0);
  report.checks.lateFailureNeverAppearsOnAnotherPage = true;
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [name, target] of [
      ["agents", "/agents"],
      ["prompts", "/prompts"],
      ["active-prompts", "/prompts/actifs?conversation=" + session],
      ["conversations", "/conversations"],
      ["activity", "/runs"],
      ["search", "/recherche"],
      ["journal", "/runs/" + mission + "/journal?conversation=" + session],
      ["home", "/"],
      ["providers", "/reglages/fournisseurs"],
    ]) {
      await page.goto(origin + target);
      await expect(page.locator(".page-refresh"), target).toHaveCount(1);
      await expect(page.locator(".app-header .page-refresh")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if ([320, 1440].includes(width))
        await page.screenshot({
          path: folder + "/" + name + "-" + width + ".png",
        });
    }
  }
  report.checks.everyAddedListHasOneHeaderRefreshAndFitsFourFormats = true;
  expect(unknown).toEqual([]);
  expect(errors).toEqual([]);
  expect(writes).toBe(0);
  report.passed = true;
} catch (e) {
  report.failure = String(e);
  throw e;
} finally {
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  await browser.close();
  await new Promise((r) => server.close(r));
}
console.log(JSON.stringify(report));
