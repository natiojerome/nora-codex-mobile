import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/event-rules";
const server = createServer(async (req, res) => {
  try {
    const file = path.resolve(
      dist,
      "." + fixturePath(new URL(req.url, "http://local").pathname),
    );
    if (!file.startsWith(dist + path.sep)) return res.writeHead(403).end();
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
const origin = "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true }),
  page = await browser.newPage({ viewport: { width: 390, height: 700 } });
const owner = randomUUID(),
  sessionId = randomUUID(),
  a = randomUUID(),
  b = randomUUID(),
  profile = {
    provider: "chatgpt",
    model: "fixture",
    effort: "low",
    name: "Fixture",
    timezone: "UTC",
  };
const missions = [
    {
      id: randomUUID(),
      sessionId,
      prompt: "Conversation de projet avec un intitulé très long",
      engine: profile,
      status: "succeeded",
      result: "Prêt.",
      cancelRequested: false,
      createdAt: "2026-12-01T10:00:00Z",
    },
  ],
  sessions = sessionFixture(missions, () => profile);
const makeTask = (id, name) => ({
  id,
  name,
  version: 1,
  prompt: "Compter les entrées.",
  sessionId,
  workspace: "demo",
  schedule: null,
  action: { kind: "script", scriptId: "workspace-summary" },
  active: true,
  archived: false,
  notify: false,
  nextAt: null,
  unread: 0,
});
const tasks = new Map([
    [a, makeTask(a, "Source · contrôle du dossier")],
    [b, makeTask(b, "Cible · bilan après contrôle")],
  ]),
  rules = new Map(),
  history = new Map();
let writes = 0,
  modelCalls = 0,
  lose = false,
  conflict = false,
  unavailable = false;
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
page.on("pageerror", (e) => report.errors.push(e.message));
await page.route("**/ui/**", async (r) => {
  const req = r.request(),
    url = new URL(req.url()),
    p = url.pathname,
    send = (json, status = 200) => r.fulfill({ json, status });
  if (p === "/ui/event-rules")
    return unavailable
      ? send({ error: { code: "UNAVAILABLE" } }, 503)
      : send([...rules.values()]);
  const match = /^\/ui\/event-rules\/([^/]+)$/.exec(p);
  if (match) {
    const id = match[1];
    if (req.method() === "PUT") {
      writes++;
      const data = req.postDataJSON(),
        old = rules.get(id);
      if (conflict) {
        conflict = false;
        old.version++;
        return send({ error: { code: "CONFLICT" } }, 409);
      }
      expect(data.expectedVersion).toBe(old?.version ?? 0);
      rules.set(id, {
        ...data.definition,
        id,
        version: (old?.version ?? 0) + 1,
        armedAt: "2026-12-01T12:00:00Z",
        lastTriggeredAt: null,
      });
      if (!history.has(id)) history.set(id, []);
      if (lose) {
        lose = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      return send(rules.get(id));
    }
    return rules.has(id)
      ? send({ rule: rules.get(id), deliveries: history.get(id) })
      : send({ error: { code: "NOT_FOUND" } }, 404);
  }
  if (p === "/ui/automations") return send([...tasks.values()]);
  const tm = /^\/ui\/automations\/([^/]+)$/.exec(p);
  if (tm) {
    const id = tm[1];
    if (req.method() === "PUT") {
      const data = req.postDataJSON();
      tasks.set(id, {
        ...data.definition,
        id,
        version: (tasks.get(id)?.version ?? 0) + 1,
        workspace: "demo",
        nextAt: data.definition.schedule ? "2026-12-02T09:00:00Z" : null,
        unread: 0,
      });
      return send(tasks.get(id));
    }
    return send({ task: tasks.get(id), runs: [] });
  }
  if (await sessions(r)) return;
  if (p === "/ui/session")
    return send({
      authenticated: true,
      accountRequired: true,
      configured: true,
      account: { id: owner },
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
  if (p === "/ui/data/status") return send({ services: [] });
  if (p === "/ui/projects") return send({ items: [], nextCursor: null });
  if (p === "/ui/missions") {
    if (req.method() !== "GET") modelCalls++;
    return send({ items: missions, nextAfter: null });
  }
  return send({ error: { code: "NOT_FOUND" } }, 404);
});
try {
  await mkdir(folder, { recursive: true });
  await page.goto(origin + "/taches");
  await page.locator('[data-action="rule-tab-rules"]').click();
  await expect(page.getByText("Aucune règle", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Ajouter une règle", exact: true })
    .click();
  await page
    .locator('[name="name"]')
    .fill("Après contrôle <script>window.pwned=1</script>");
  await page.locator('[name="sourceId"]').selectOption(a);
  await page.locator('[name="targetTaskId"]').selectOption(b);
  await page.locator('[name="active"]').check();
  lose = true;
  const before = writes;
  await page.locator('[data-action="rule-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(writes - before).toBe(1);
  expect(rules.size).toBe(1);
  expect(modelCalls).toBe(0);
  report.checks.explicitRuleAndLostResponseReconciled = true;
  const id = [...rules.keys()][0];
  const event = {
    specversion: "1.0",
    id: randomUUID(),
    source: "urn:nora:missions",
    type: "nora.mission.succeeded",
    subject: randomUUID(),
    time: "2026-12-01T12:10:00Z",
    data: {
      missionId: missions[0].id,
      sessionId,
      rootId: randomUUID(),
      taskPath: [a],
    },
  };
  history.set(id, [
    {
      event,
      ruleVersion: 1,
      status: "enqueued",
      reason: null,
      runId: randomUUID(),
      runStatus: "succeeded",
      createdAt: event.time,
    },
    {
      event: { ...event, id: randomUUID() },
      ruleVersion: 1,
      status: "ignored",
      reason: "CYCLE",
      runId: null,
      runStatus: null,
      createdAt: event.time,
    },
  ]);
  await page.reload();
  await page.locator('[data-action="rule-tab-rules"]').click();
  await page.locator('[data-action="rule-open"]').click();
  await expect(page.locator("#settings")).toContainText("Déclenchée");
  await expect(page.locator("#settings")).toContainText("déjà dans la chaîne");
  expect(await page.evaluate(() => window.pwned)).toBeUndefined();
  report.checks.namedSourcesActualHistoryAndCycleReason = true;
  await page.locator('[data-action="rule-toggle"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(rules.get(id).active).toBe(false);
  await page.locator('[data-action="rule-open"]').click();
  await page.locator('[data-action="rule-edit"]').click();
  await page.locator('[name="name"]').fill("Édition conservée après conflit");
  conflict = true;
  await page.locator('[data-action="rule-save"]').click();
  await expect(page.locator('[role="alert"]')).toBeVisible();
  await expect(page.locator('[name="name"]')).toHaveValue(
    "Édition conservée après conflit",
  );
  await page.locator('[data-action="rule-reread"]').click();
  await page.locator('[data-action="rule-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  report.checks.casDraftAndExplicitReread = true;
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 568 : 900 });
    await page.screenshot({ path: folder + "/list-" + width + ".png" });
    await page.locator('[data-action="rule-open"]').click();
    await page.locator('[data-action="rule-edit"]').click();
    const g = await page.locator("#settings").evaluate((el) => ({
      right: el.getBoundingClientRect().right,
      bottom: el.getBoundingClientRect().bottom,
      width: innerWidth,
      height: innerHeight,
      pageFits: document.documentElement.scrollWidth <= innerWidth,
    }));
    expect(g.pageFits).toBe(true);
    expect(g.right).toBeLessThanOrEqual(g.width);
    expect(g.bottom).toBeLessThanOrEqual(g.height);
    await page.screenshot({ path: folder + "/editor-" + width + ".png" });
    await page.getByRole("button", { name: "Fermer", exact: true }).click();
  }
  report.checks.mobileDesktopOverlayAndFixedToolbar = true;
  await page.locator('[data-action="rule-open"]').click();
  await page.locator('[data-action="rule-target"]').click();
  await expect(page.locator("#settings")).toContainText("Cible · bilan");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.locator('[data-action="rule-open"]').click();
  await page.locator('[data-action="rule-archive"]').click();
  await page.locator('[data-action="rule-confirm-cancel"]').click();
  expect(rules.get(id).archived).toBe(false);
  await page.locator('[data-action="rule-archive"]').click();
  await page.locator('[data-action="rule-confirm-archive"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(rules.get(id).archived).toBe(true);
  report.checks.pauseArchiveAndTargetNavigation = true;
  await page.locator('[data-action="rule-tab-tasks"]').click();
  await page
    .getByRole("button", { name: "Ajouter une tâche", exact: true })
    .click();
  await page.locator('[name="name"]').fill("Événements uniquement");
  await page.locator('[name="sessionId"]').selectOption(sessionId);
  await page.locator('[name="prompt"]').fill("Résumé déterministe du dossier.");
  await page.locator('[name="frequency"]').selectOption("event");
  await expect(page.locator('[name="time"]')).toHaveCount(0);
  await expect(page.locator('[name="timezone"]')).toHaveCount(0);
  await page.locator('[name="active"]').check();
  await page.locator('[data-action="automation-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  const eventTask = [...tasks.values()].find(
    (t) => t.name === "Événements uniquement",
  );
  expect(eventTask.schedule).toBeNull();
  expect(eventTask.nextAt).toBeNull();
  await page
    .locator('[data-action="automation-open"][data-id="' + eventTask.id + '"]')
    .click();
  await expect(page.locator("#settings")).toContainText("Sur événement");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  report.checks.noInventedScheduleForEventOnlyTask = true;
  await page.locator('[data-action="rule-tab-rules"]').click();
  unavailable = true;
  await page.locator('[data-action="rule-refresh"]').click();
  await expect(page.locator('[role="alert"]')).toBeVisible();
  await page.reload();
  await page.locator('[data-action="rule-tab-rules"]').click();
  await expect(page.locator('[role="alert"]')).toBeVisible();
  await expect(page.getByText("Aucune règle", { exact: true })).toHaveCount(0);
  report.checks.unavailableDistinctFromEmpty = true;
  expect(modelCalls).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    folder + "/report.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
