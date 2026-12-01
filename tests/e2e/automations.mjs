import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/automations";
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
  profile = {
    provider: "chatgpt",
    model: "fixture",
    effort: "low",
    name: "Fixture",
    timezone: "Europe/Paris",
  },
  missions = [
    {
      id: randomUUID(),
      sessionId,
      prompt: "Fil du projet de qualification avec un nom long",
      engine: profile,
      status: "succeeded",
      result: "Prêt.",
      cancelRequested: false,
      createdAt: "2026-12-01T10:00:00Z",
    },
  ],
  sessions = sessionFixture(missions, () => profile);
const tasks = new Map(),
  runs = new Map(),
  keys = new Map();
let writes = 0,
  modelCalls = 0,
  conflict = false,
  lose = false,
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
  if (p === "/ui/automations")
    return unavailable
      ? send({ error: { code: "UNAVAILABLE" } }, 503)
      : send([...tasks.values()]);
  if (p.startsWith("/ui/automations/") && p.endsWith("/seen")) {
    const id = p.split("/")[3];
    for (const row of runs.get(id) ?? []) row.seenAt = "2026-12-01T12:30:00Z";
    return send({ ok: true });
  }
  const match = /^\/ui\/automations\/([^/]+)(\/run)?$/.exec(p);
  if (match) {
    const [, id, run] = match;
    if (run) {
      const key = req.headers()["idempotency-key"];
      if (!keys.has(key)) {
        keys.set(key, randomUUID());
        runs.get(id).unshift({
          id: keys.get(key),
          scheduledAt: "2026-12-01T12:00:00Z",
          status: "succeeded",
          result:
            "Résumé du dossier : 2 fichiers, 0 dossier, 0 lien non suivi.",
          seenAt: null,
        });
      }
      return send({ id: keys.get(key) });
    }
    if (req.method() === "PUT") {
      writes++;
      const b = req.postDataJSON(),
        old = tasks.get(id);
      if (conflict) {
        conflict = false;
        old.version++;
        return send({ error: { code: "CONFLICT" } }, 409);
      }
      expect(b.expectedVersion).toBe(old?.version ?? 0);
      tasks.set(id, {
        ...b.definition,
        id,
        version: (old?.version ?? 0) + 1,
        workspace: "demo",
        nextAt: "2026-12-02T08:00:00Z",
        unread: 0,
      });
      if (!runs.has(id)) runs.set(id, []);
      if (lose) {
        lose = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      return send(tasks.get(id));
    }
    return tasks.has(id)
      ? send({ task: tasks.get(id), runs: runs.get(id) })
      : send({ error: { code: "NOT_FOUND" } }, 404);
  }
  if (p.startsWith("/ui/automation-runs/")) return send({ ok: true });
  if (p === "/ui/engine/models")
    return send([
      {
        id: "fixture",
        name: "Fixture",
        efforts: ["low"],
        defaultEffort: "low",
        isDefault: true,
        source: "provider",
        tools: true,
      },
    ]);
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
  await expect(page.getByText("Aucune tâche", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Ajouter une tâche", exact: true })
    .click();
  await page
    .locator('[name="name"]')
    .fill("Résumé <script>window.pwned=1</script>");
  await page.locator('[name="sessionId"]').selectOption(sessionId);
  await page
    .locator('[name="prompt"]')
    .fill("Compter les entrées, sans lire les fichiers.");
  await page.locator('[name="time"]').fill("09:00");
  await page.locator('[name="active"]').check();
  lose = true;
  const before = writes;
  await page.locator('[data-action="automation-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(writes - before).toBe(1);
  expect(tasks.size).toBe(1);
  const id = [...tasks.keys()][0];
  expect(tasks.get(id).schedule.timezone).toBe("Europe/Paris");
  expect(tasks.get(id).action.kind).toBe("script");
  report.checks.createAndLostReplySingleDefinition = true;
  await page.reload();
  await page.locator('[data-action="automation-open"]').click();
  await expect(page.locator("#settings")).toContainText("Sans LLM");
  expect(await page.evaluate(() => window.pwned)).toBeUndefined();
  await page.locator('[data-action="automation-toggle"]').click();
  await expect(page.locator("#settings .chip").first()).toHaveText("En pause");
  expect(tasks.get(id).active).toBe(false);
  await page.locator('[data-action="automation-run"]').click();
  await expect(page.locator(".automation-result")).toContainText("2 fichiers");
  await page.locator('[data-action="automation-seen-all"]').click();
  await expect(page.locator('[data-action="automation-seen"]')).toHaveCount(0);
  report.checks.pauseManualRunAndRealHistoryShape = true;
  await page.locator('[data-action="automation-edit"]').click();
  await page.locator('[name="prompt"]').fill("Édition conservée après conflit");
  conflict = true;
  await page.locator('[data-action="automation-save"]').click();
  await expect(page.locator('[role="alert"]')).toBeVisible();
  await expect(page.locator('[name="prompt"]')).toHaveValue(
    "Édition conservée après conflit",
  );
  await page.locator('[data-action="automation-reread"]').click();
  await page.locator('[data-action="automation-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  report.checks.conflictKeepsDraftAndExplicitReread = true;
  await page.locator('[data-action="automation-open"]').click();
  await page.locator('[data-action="automation-edit"]').click();
  await page.locator('[name="kind"]').selectOption("agent");
  await expect(page.locator("#team-model-provider")).toBeVisible();
  await expect(page.locator('[data-action="team-model-free"]')).toHaveCount(0);
  await page.locator('[data-action="team-model-confirm"]').click();
  await expect(page.locator("#settings")).toContainText("chatgpt · fixture");
  await page.locator('[data-action="automation-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(tasks.get(id).action.engine.model).toBe("fixture");
  report.checks.explicitAgentModelAndNoFreeInheritance = true;
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 568 : 900 });
    await page.screenshot({ path: folder + "/list-" + width + ".png" });
    await page.locator('[data-action="automation-open"]').click();
    await page.locator('[data-action="automation-edit"]').click();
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
  report.checks.fourFormatsOverlayAndNoHorizontalOverflow = true;
  await page.locator('[data-action="automation-open"]').click();
  await page.locator('[data-action="automation-archive"]').click();
  await page.locator('[data-action="automation-history-refresh"]').click();
  expect(tasks.get(id).archived).toBe(false);
  await page.locator('[data-action="automation-archive"]').click();
  await page.locator('[data-action="automation-confirm-archive"]').click();
  await expect(page.locator("#settings .chip").first()).toHaveText("Archivée");
  report.checks.archiveConfirmationAndPreservedHistory = true;
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  unavailable = true;
  await page.reload();
  await expect(page.locator('[role="alert"]')).toBeVisible();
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
