import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/continuation";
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
  browser = await chromium.launch({ headless: true });
const owner = randomUUID(),
  sessionId = randomUUID(),
  id = randomUUID(),
  now = new Date().toISOString(),
  profile = {
    provider: "chatgpt",
    model: "fixture",
    effort: "medium",
    name: "Nora",
    timezone: "UTC",
  };
const mission = {
  id,
  sessionId,
  workspace: "demo",
  prompt: "Créer un jeu sur un cube avec des biomes différents",
  status: "needs_reconciliation",
  policy: "yolo",
  result: null,
  errorCode: "TIMEOUT",
  version: 3,
  attempt: 1,
  maxAttempts: 1,
  cancelRequested: false,
  createdAt: now,
  updatedAt: now,
  engine: profile,
};
const sessions = sessionFixture([mission], () => profile),
  report = {
    passed: false,
    fixtureOnly: true,
    modelCalls: 0,
    checks: {},
    errors: [],
  };
let cached = null;
let calls = [],
  lose = false,
  hold = false,
  release,
  unknown = false;
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }),
  page = await ctx.newPage();
page.on("pageerror", (e) => report.errors.push(e.message));
await ctx.route("**/ui/**", async (r) => {
  const req = r.request(),
    p = new URL(req.url()).pathname,
    send = (json, status = 200) => r.fulfill({ json, status });
  if (p === "/ui/execution")
    return send({
      defaultPolicy: "yolo",
      availablePolicies: ["read-only", "workspace-write", "yolo"],
      maxAttempts: 3,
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
    expect(req.method()).toBe("GET");
    return send({ items: [mission], nextAfter: null });
  }
  if (p === "/ui/missions/" + id) return send(mission);
  if (p === "/ui/missions/" + id + "/delegation")
    return send({ parentId: null, specialist: null, phase: null, steps: [] });
  if (p === "/ui/telemetry") return send({ available: false, limits: [] });
  if (p === "/ui/routing-limits")
    return send({
      version: 1,
      apiAttemptsPerDay: null,
      allowPaidRouting: false,
      reservedToday: 0,
      resetsAt: now,
      cooldowns: [],
    });
  if (p.endsWith("/events"))
    return send({
      items: [
        {
          sequence: 1,
          kind: "engine.historyRestored",
          data: {
            exchanges: 40,
            truncated: true,
            archive: { total: 151 },
            summaryRevision: 2,
            budget: { assumed: false },
          },
        },
        {
          sequence: 2,
          kind: "engine.usage",
          data: {
            totalTokens: 25400,
            inputTokens: 25300,
            contextWindow: 128000,
            cachedInputTokens: cached,
            cacheWriteInputTokens: null,
          },
        },
      ],
      nextAfter: null,
    });
  if (p === "/ui/missions/" + id + "/continue") {
    const body = req.postDataJSON(),
      key = req.headers()["idempotency-key"];
    expect(req.headers()["x-nora-account"]).toBe(owner);
    expect(body).toEqual({ expectedVersion: mission.version });
    expect(key).toMatch(/^[a-f0-9-]{36}$/);
    calls.push({ body, key });
    if (hold) await new Promise((r) => (release = r));
    if (unknown)
      return send(
        { error: { code: "CONFLICT", message: "Action externe inconnue" } },
        409,
      );
    mission.status = "queued";
    mission.version++;
    mission.errorCode = null;
    if (lose)
      return send(
        { error: { code: "UNAVAILABLE", message: "Accusé perdu" } },
        503,
      );
    return send(mission);
  }
  return send({ error: { code: "NOT_FOUND" } }, 404);
});
const open = async () => {
  await page.goto(origin + "/conversations/" + sessionId);
  await expect(page.locator(".bubble.user")).toHaveCount(1);
  await expect(page.locator(".bubble.nora")).toHaveCount(1);
};
const resume = () => page.locator('.bubble.nora [data-action="continue-work"]');
try {
  await open();
  await expect(resume()).toHaveText("Reprendre");
  expect(await page.locator("body").innerText()).not.toContain(
    "Vérifier les actions",
  );
  await mkdir(folder, { recursive: true });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/interrupted-" + width + ".png" });
  }
  report.checks.readable = true;
  hold = true;
  await resume().click();
  await expect.poll(() => calls.length).toBe(1);
  await resume().click();
  await page.waitForTimeout(100);
  expect(calls.length).toBe(1);
  release();
  hold = false;
  await expect(resume()).toHaveCount(0);
  expect(calls.length).toBe(1);
  await expect(page.locator(".bubble.user")).toHaveCount(1);
  expect(page.url()).toContain(sessionId);
  report.checks.sameMissionNoDuplicate = true;
  await page.reload();
  await expect(page.locator(".bubble.user")).toHaveCount(1);
  await expect(resume()).toHaveCount(0);
  report.checks.reload = true;
  mission.status = "failed";
  mission.errorCode = "WORKER_STOPPED";
  mission.version++;
  lose = true;
  await open();
  await resume().click();
  await expect(resume()).toHaveCount(0);
  expect(calls.length).toBe(2);
  report.checks.lostAcknowledgment = true;
  lose = false;
  unknown = true;
  mission.status = "needs_reconciliation";
  mission.errorCode = "EXTERNAL_TOOL_OUTCOME_UNKNOWN";
  mission.version++;
  await open();
  await resume().click();
  await expect(
    page.getByText(
      "L’état d’une action externe doit être établi avant de poursuivre.",
    ),
  ).toBeVisible();
  await expect(resume()).toHaveCount(1);
  report.checks.unknownExternalStillBlocked = true;
  unknown = false;
  for (const [code, text] of [
    ["RATE_LIMITED", "limite temporairement"],
    ["CONTEXT_BUDGET", "Ton historique est conservé"],
    ["HISTORY_INCOMPATIBLE", "ancien état de raisonnement"],
    ["AUTH_REQUIRED", "refuse l’authentification"],
  ]) {
    mission.status = "failed";
    mission.errorCode = code;
    mission.version++;
    await open();
    await expect(page.locator(".bubble.nora")).toContainText(text);
  }
  report.checks.providerFailuresReadable = true;

  mission.status = "succeeded";
  mission.result =
    "Le jeu est prêt. Les contraintes anciennes restent consultables.";
  mission.errorCode = null;
  cached = 24564;
  await open();
  await page.locator('[data-action="usage-open"]').click();
  await expect(page.getByRole("dialog")).toContainText(
    "Cache lu : 24,6 k tokens",
  );
  await expect(page.getByRole("dialog")).toContainText(
    "Cache écrit : non communiqué",
  );
  await expect(page.getByRole("dialog")).toContainText(
    "40 échange(s) repris sur 151",
  );
  await mkdir("qualification/ui/portable-context", { recursive: true });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: "qualification/ui/portable-context/cache-" + width + ".png",
    });
  }
  cached = null;
  await open();
  await page.locator('[data-action="usage-open"]').click();
  await expect(page.getByRole("dialog")).toContainText(
    "Cache lu : non communiqué",
  );
  cached = 0;
  await open();
  await page.locator('[data-action="usage-open"]').click();
  await expect(page.getByRole("dialog")).toContainText("Cache lu : 0 tokens");
  report.checks.cacheMetrics = {
    present: true,
    missing: true,
    zero: true,
    widths: 4,
  };

  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await writeFile(folder + "/report.json", JSON.stringify(report, null, 2));
  await browser.close();
  await new Promise((r) => server.close(r));
}
console.log(JSON.stringify(report));
