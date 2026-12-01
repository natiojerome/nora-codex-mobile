import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/delegation";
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
  parentId = randomUUID(),
  firstId = randomUUID(),
  secondId = randomUUID();
const profile = {
    provider: "chatgpt",
    model: "fixture",
    effort: "low",
    name: "Fixture",
    timezone: "UTC",
  },
  now = "2026-12-01T10:00:00Z";
const mission = {
  id: parentId,
  sessionId,
  workspace: "demo",
  prompt: "Vérifier la présentation et la correction du projet",
  status: "queued",
  delegationPhase: "waiting",
  policy: "workspace-write",
  result: null,
  errorCode: null,
  version: 1,
  attempt: 1,
  maxAttempts: 1,
  cancelRequested: false,
  createdAt: now,
  updatedAt: now,
  engine: profile,
};
const sessions = sessionFixture([mission], () => profile);
const children = new Map(
  [firstId, secondId].map((id) => [
    id,
    {
      id,
      status: "needs_reconciliation",
      version: 1,
      policy: "workspace-write",
      engine: profile,
      errorCode: "WORKER_STOPPED",
      result: null,
    },
  ]),
);
const proof = {
  command: "inspect <script>window.pwned=1</script>",
  exitCode: 1,
};
let phase = "waiting",
  reconciles = [],
  modelCalls = 0,
  conflict = false,
  lose = false,
  hold = false,
  release,
  failEvents = false;
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } }),
  page = await ctx.newPage();
page.on("pageerror", (e) => report.errors.push(e.message));
const context = () => ({
  parentId: null,
  specialist: null,
  phase,
  steps: [
    {
      id: firstId,
      agentId: "iris",
      name: "Iris",
      role: "Design",
      objective: "Vérifier les petits écrans et les espacements",
      ...children.get(firstId),
      resultTruncated: false,
    },
    {
      id: secondId,
      agentId: "oscar",
      name: "Oscar",
      role: "Revue",
      objective: "Revoir les effets du changement",
      ...children.get(secondId),
      resultTruncated: false,
    },
    {
      id: randomUUID(),
      agentId: "atlas",
      name: "Atlas",
      role: "Architecture",
      objective: "Définir les frontières",
      status: "succeeded",
      result: "Rapport <script>window.pwned=1</script>",
      resultTruncated: true,
      errorCode: null,
    },
    {
      id: randomUUID(),
      agentId: "milo",
      name: "Milo",
      role: "Backend",
      objective: "Contrôler le contrat",
      status: "failed",
      result: null,
      resultTruncated: false,
      errorCode: "ENGINE_FAILED",
    },
  ],
});
await ctx.route("**/ui/**", async (r) => {
  const req = r.request(),
    url = new URL(req.url()),
    p = url.pathname,
    send = (json, status = 200) => r.fulfill({ json, status });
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
    if (req.method() !== "GET") {
      modelCalls++;
      return send({ error: { code: "DENIED" } }, 503);
    }
    return send({ items: [mission], nextAfter: null });
  }
  if (p === "/ui/missions/" + parentId + "/delegation") return send(context());
  for (const [id, child] of children) {
    if (p === "/ui/missions/" + id) {
      expect(req.headers()["x-nora-account"]).toBe(owner);
      return send(child);
    }
    if (p === "/ui/missions/" + id + "/events") {
      expect(req.headers()["x-nora-account"]).toBe(owner);
      if (failEvents) {
        failEvents = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      return send({
        items: [
          {
            sequence: url.searchParams.has("after") ? 2 : 1,
            kind: "engine.itemCompleted",
            data: proof,
            createdAt: now,
          },
        ],
        nextAfter: url.searchParams.has("after") ? null : 1,
      });
    }
    if (p === "/ui/missions/" + id + "/reconcile") {
      expect(req.headers()["x-nora-account"]).toBe(owner);
      expect(req.method()).toBe("POST");
      const body = req.postDataJSON(),
        key = req.headers()["idempotency-key"];
      expect(key).toMatch(/^[a-f0-9-]{36}$/);
      expect(body.effectsVerified).toBe(true);
      reconciles.push({ id, body, key });
      if (conflict) {
        conflict = false;
        child.version++;
        return send({ error: { code: "CONFLICT" } }, 409);
      }
      expect(body.expectedVersion).toBe(child.version);
      if (hold)
        await new Promise((resolve) => {
          release = resolve;
        });
      child.version++;
      child.status = "cancelled";
      child.errorCode = null;
      if ([...children.values()].every((c) => c.status === "cancelled"))
        phase = "ready";
      if (lose) {
        lose = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      return send(child);
    }
  }
  if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
  if (p.endsWith("/retry"))
    throw Error("A child must never be replayed by this view");
  return send({ error: { code: "NOT_FOUND" } }, 404);
});
const open = async () => {
  await page
    .getByRole("button", { name: "Travail de l’équipe", exact: true })
    .click();
  await expect(page.locator("#settings")).toContainText("Iris");
};
const reviewFirst = async () => {
  await page
    .locator('[data-action="delegation-review"][data-child="' + firstId + '"]')
    .click();
  await expect(page.locator("#settings")).toContainText("État actuel");
};
try {
  await mkdir(folder, { recursive: true });
  await page.goto(origin + "/conversations/" + sessionId);
  await open();
  await page.getByText("Rapport", { exact: true }).first().click();
  await expect(page.locator("#settings")).toContainText(
    "Rapport <script>window.pwned=1</script>",
  );
  expect(await page.evaluate(() => window.pwned)).toBeUndefined();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 568 : 900 });
    await page.screenshot({
      path: folder + "/overview-" + width + ".png",
      fullPage: true,
    });
    await reviewFirst();
    await page
      .locator("#settings summary")
      .filter({ hasText: "engine.itemCompleted" })
      .first()
      .click();
    await expect(page.locator("#settings")).toContainText(proof.command);
    const g = await page.locator("#settings").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        width: innerWidth,
        height: innerHeight,
        pageFits: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    expect(g.pageFits).toBe(true);
    expect(g.left).toBeGreaterThanOrEqual(0);
    expect(g.right).toBeLessThanOrEqual(g.width);
    expect(g.top).toBeGreaterThanOrEqual(0);
    expect(g.bottom).toBeLessThanOrEqual(g.height);
    await page.screenshot({
      path: folder + "/verification-" + width + ".png",
      fullPage: true,
    });
    await page
      .getByRole("button", { name: "Retour à l’équipe", exact: true })
      .click();
  }
  report.checks.readOnlyReportsAndEscapedEventsFourFormats = true;
  await reviewFirst();
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  expect(reconciles).toHaveLength(0);
  await open();
  await reviewFirst();
  await page
    .getByRole("button", { name: "Clore sans rejouer", exact: true })
    .click();
  await expect(page.locator('#settings [role="alert"]')).toContainText(
    "Confirme",
  );
  expect(reconciles).toHaveLength(0);
  await page
    .getByRole("button", { name: "Événements suivants", exact: true })
    .click();
  await expect(
    page
      .locator("#settings summary")
      .filter({ hasText: "engine.itemCompleted" }),
  ).toHaveCount(2);
  report.checks.closeAndUncheckedConfirmationNeverMutate = true;
  conflict = true;
  await page.locator("#delegation-effects-verified").check();
  await page
    .getByRole("button", { name: "Clore sans rejouer", exact: true })
    .click();
  await expect(page.locator('#settings [role="alert"]')).toBeVisible();
  await expect(page.locator("#delegation-effects-verified")).not.toBeChecked();
  expect(reconciles).toHaveLength(1);
  hold = true;
  await page.locator("#delegation-effects-verified").check();
  await page
    .getByRole("button", { name: "Clore sans rejouer", exact: true })
    .click();
  await expect.poll(() => typeof release).toBe("function");
  await expect(
    page.getByRole("button", { name: "Clore sans rejouer", exact: true }),
  ).toBeDisabled();
  await page
    .locator('[data-action="delegation-reconcile"]')
    .evaluate((el) =>
      el.dispatchEvent(new MouseEvent("click", { bubbles: true })),
    );
  expect(reconciles).toHaveLength(2);
  release();
  hold = false;
  await expect(page.locator("#settings")).toContainText("Tentative clôturée");
  expect(children.get(firstId).status).toBe("cancelled");
  report.checks.versionConflictRequiresNewVerificationAndBusyPreventsDoubleSubmit = true;
  await page
    .getByRole("button", { name: "Retour à l’équipe", exact: true })
    .click();
  failEvents = true;
  await page
    .locator('[data-action="delegation-review"][data-child="' + secondId + '"]')
    .click();
  await expect(page.locator('#settings [role="alert"]')).toBeVisible();
  await expect(
    page.locator('[data-action="delegation-reconcile"]'),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Actualiser", exact: true }).click();
  await expect(page.locator("#delegation-effects-verified")).toBeVisible();
  report.checks.failedEvidenceReadCannotCloseAttempt = true;
  lose = true;
  await page.locator("#delegation-effects-verified").check();
  const count = reconciles.length;
  await page
    .getByRole("button", { name: "Clore sans rejouer", exact: true })
    .click();
  await expect(page.locator("#settings")).toContainText("Tentative clôturée");
  expect(reconciles.length - count).toBe(1);
  expect(children.get(secondId).status).toBe("cancelled");
  expect(phase).toBe("ready");
  report.checks.lostClosureResponseReadsStatusWithoutReplaying = true;
  await page.evaluate(() =>
    document.dispatchEvent(new Event("nora-auth-expired")),
  );
  await expect(page.locator("#settings")).not.toBeVisible();
  report.checks.profileExpiryClosesPrivateReview = true;
  expect(modelCalls).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  release?.();
  await ctx.close();
  await browser.close();
  await new Promise((r) => server.close(r));
}
