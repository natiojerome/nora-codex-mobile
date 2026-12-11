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
  failEvents = false,
  parentReads = 0,
  failParent = false,
  holdParent = false,
  releaseParent,
  standalonePlan = false;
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
const otherIds = [randomUUID(), randomUUID()];
const context = () => ({
  parentId: null,
  specialist: null,
  phase,
  workPlan: {
    revision: 1,
    objective: "Retrouver un parcours lisible sur téléphone",
    tasks: [
      {
        id: "parcours",
        title: "Utiliser le parcours mobile",
        expected: "Actions visibles et textes espacés",
        status: "doing",
        result: "",
      },
      {
        id: "sauver",
        title: "Conserver les données",
        expected: "Données retrouvées après réouverture",
        status: "pending",
        result: "",
      },
    ],
  },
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
      id: otherIds[0],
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
      id: otherIds[1],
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
  if (p === "/ui/missions/" + parentId + "/delegation") {
    parentReads++;
    const snapshot = context();
    if (holdParent) {
      holdParent = false;
      await new Promise((resolve) => (releaseParent = resolve));
    }
    if (failParent) return send({ error: { code: "UNAVAILABLE" } }, 503);
    return send(snapshot);
  }
  for (const [id, child] of children) {
    if (p === "/ui/missions/" + id) {
      expect(req.headers()["x-nora-account"]).toBe(owner);
      return send(child);
    }
    if (p === "/ui/missions/" + id + "/events") {
      expect(req.headers()["x-nora-account"]).toBe(owner);
      if (failEvents) {
        ((failEvents = false),
          (parentReads = 0),
          (failParent = false),
          (holdParent = false),
          releaseParent);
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
  if (p.endsWith("/events"))
    return send({
      items:
        standalonePlan && !Number(url.searchParams.get("after"))
          ? [
              {
                sequence: 50,
                kind: "work.planUpdated",
                createdAt: now,
                data: {
                  plan: {
                    schemaVersion: 1,
                    revision: 2,
                    objective: "Retrouver un parcours lisible sur téléphone",
                    tasks: [
                      {
                        id: "parcours",
                        title: "Utiliser le parcours mobile",
                        expected: "Actions visibles",
                        status: "done",
                        result: "Actions accessibles sur téléphone",
                      },
                      {
                        id: "sauver",
                        title: "Conserver les données",
                        expected: "Données retrouvées",
                        status: "done",
                        result: "Données retrouvées à la réouverture",
                      },
                    ],
                  },
                },
              },
            ]
          : [],
      nextAfter: null,
    });
  if (p.endsWith("/retry"))
    throw Error("A child must never be replayed by this view");
  return send({ error: { code: "NOT_FOUND" } }, 404);
});
const open = async () => {
  await page.clock.runFor(2500);
  await expect(page.locator(".bubble.nora .chat-team")).toBeVisible();
  await page.locator(".chat-agent[data-child]").first().click();
  await expect(page.locator("#settings article")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Retour à l’équipe", exact: true })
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
  await page.clock.install({ time: new Date("2026-12-02T10:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-02T10:00:01Z"));
  await page.addInitScript(() =>
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => window.__hidden ?? false,
    }),
  );
  await page.goto(origin + "/conversations");
  await expect(page.locator('[data-screen="S019"]')).toBeVisible();
  await page
    .locator('.content a[href="/conversations/' + sessionId + '"]')
    .click();
  await page
    .locator("#prompt")
    .fill("Brouillon à conserver pendant la coordination");
  children.get(firstId).status = "running";
  children.get(secondId).status = "queued";
  await page.clock.runFor(2500);
  await expect(page.locator(".work-activity")).toContainText("Iris travaille");
  await expect(page.locator(".chat-plan")).toContainText(
    "0/2 tâches terminées",
  );
  await expect(page.locator(".bubble.nora .chat-agent")).toHaveCount(4);
  await expect(page.locator(".chat-agent").first()).toHaveCSS(
    "display",
    "flex",
  );
  expect(
    await page.locator(".content > [data-action=delegation-open]").count(),
  ).toBe(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator(".chat-team").scrollIntoViewIfNeeded();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/work-" + width + ".png" });
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator(".chat-plan > summary").click();
  await page.clock.runFor(2500);
  await expect(page.locator(".chat-plan")).not.toHaveAttribute("open", "");
  report.checks.inlineTeamAndPlanStableAcrossPolling = true;
  await open();
  children.get(firstId).status = "running";
  const reads = parentReads;
  await page.clock.runFor(6000);
  await expect.poll(() => parentReads).toBeGreaterThan(reads);
  await expect(page.locator("#settings article").first()).toContainText(
    "En cours",
  );
  await expect(page.locator("#settings article").first()).toContainText(
    "fixture",
  );
  await page.getByText("Contribution", { exact: true }).first().click();
  await page.clock.runFor(6000);
  await expect(page.locator("#settings details[open]")).toHaveCount(1);
  await expect(page.locator("#prompt")).toHaveValue(
    "Brouillon à conserver pendant la coordination",
  );
  report.checks.automaticReadAndOpenReportDraftPreserved = true;
  await page.evaluate(() => (window.__hidden = true));
  const hiddenReads = parentReads;
  await page.clock.runFor(16000);
  expect(parentReads).toBe(hiddenReads);
  await page.evaluate(() => (window.__hidden = false));
  await page.clock.runFor(6000);
  await expect.poll(() => parentReads).toBeGreaterThan(hiddenReads);
  report.checks.hiddenPagePausesAndVisibleResumes = true;
  failParent = true;
  await page.clock.runFor(6000);
  await expect(page.locator('#settings [role="alert"]')).toBeVisible();
  await expect(page.locator("#settings")).toContainText("Iris");
  failParent = false;
  await page.clock.runFor(6000);
  await expect(page.locator('#settings [role="alert"]')).toHaveCount(0);
  report.checks.failedReadKeepsReportsAndRecovers = true;
  holdParent = true;
  releaseParent = undefined;
  const beforeHold = parentReads;
  await page.clock.runFor(6000);
  await expect.poll(() => typeof releaseParent).toBe("function");
  await page.clock.runFor(16000);
  expect(parentReads).toBe(beforeHold + 1);
  children.get(firstId).status = "succeeded";
  await page.getByRole("button", { name: "Actualiser", exact: true }).click();
  await expect(page.locator("#settings article").first()).toContainText(
    "Terminé",
  );
  releaseParent();
  releaseParent = undefined;
  await page.clock.runFor(1);
  await expect(page.locator("#settings article").first()).toContainText(
    "Terminé",
  );
  report.checks.noOverlappingPollOrLateOverwriteOfManualRead = true;
  children.get(firstId).status = "needs_reconciliation";
  await page.getByRole("button", { name: "Actualiser", exact: true }).click();
  await reviewFirst();
  await page.locator("#delegation-effects-verified").check();
  const reviewReads = parentReads;
  await page.clock.runFor(16000);
  expect(parentReads).toBe(reviewReads);
  await expect(page.locator("#delegation-effects-verified")).toBeChecked();
  expect(reconciles).toHaveLength(0);
  report.checks.humanReviewPausesAutomaticReadsAndNeverMutates = true;
  await page
    .getByRole("button", { name: "Retour à l’équipe", exact: true })
    .click();
  holdParent = true;
  releaseParent = undefined;
  await page.clock.runFor(6000);
  await expect.poll(() => typeof releaseParent).toBe("function");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  releaseParent();
  releaseParent = undefined;
  const closedReads = parentReads;
  await page.clock.runFor(16000);
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(parentReads).toBeGreaterThanOrEqual(closedReads);
  await expect(page.locator("#prompt")).toHaveValue(
    "Brouillon à conserver pendant la coordination",
  );
  report.checks.closedWindowNeverReopensOnLateReply = true;
  await open();
  holdParent = true;
  releaseParent = undefined;
  await page.clock.runFor(6000);
  await expect.poll(() => typeof releaseParent).toBe("function");
  await page.goBack();
  releaseParent();
  releaseParent = undefined;
  await expect(page.locator('[data-screen="S019"]')).toBeVisible();
  await expect(page.locator("#settings")).not.toBeVisible();
  const afterBack = parentReads;
  await page.clock.runFor(6000);
  expect(parentReads).toBe(afterBack);
  await page
    .locator('.content a[href="/conversations/' + sessionId + '"]')
    .click();
  await expect(page.locator("#prompt")).toHaveValue(
    "Brouillon à conserver pendant la coordination",
  );
  await expect(page.locator(".bubble.nora .work-activity")).toContainText(
    "Une étape demande une clarification",
  );
  report.checks.navigationIgnoresLateReplyAndKeepsThreadDraft = true;
  await open();
  phase = "ready";
  children.get(firstId).status = "succeeded";
  children.get(secondId).status = "succeeded";
  await page.getByRole("button", { name: "Actualiser", exact: true }).click();
  await expect(page.locator("#settings")).toContainText(
    "Résultats prêts pour Nora",
  );
  const doneReads = parentReads;
  await page.clock.runFor(16000);
  expect(parentReads).toBe(doneReads);
  await expect(page.locator("#settings")).toContainText(
    "Résultats prêts pour Nora",
  );
  report.checks.readyPhaseStopsAutomaticReads = true;
  phase = "waiting";
  children.get(firstId).status = "needs_reconciliation";
  children.get(secondId).status = "needs_reconciliation";
  await page.getByRole("button", { name: "Actualiser", exact: true }).click();
  children.get(firstId).engine = {
    ...profile,
    model: "fixture-" + "model-with-a-very-long-identifier-".repeat(5),
  };
  await page.getByRole("button", { name: "Actualiser", exact: true }).click();
  await page.clock.resume();
  await page.getByText("Contribution", { exact: true }).first().click();
  await expect(page.locator("#settings")).toContainText(
    "Rapport <script>window.pwned=1</script>",
  );
  expect(await page.evaluate(() => window.pwned)).toBeUndefined();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 568 : 900 });
    await page
      .locator("#settings .overlay-body")
      .evaluate((el) => (el.scrollTop = 0));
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
    await page
      .locator("#settings .overlay-body")
      .evaluate((el) => (el.scrollTop = 0));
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
  standalonePlan = true;
  delete mission.delegationPhase;
  mission.status = "succeeded";
  mission.result = "Le parcours est prêt, et tes données sont conservées.";
  const contextReads = parentReads;
  await page.reload();
  await expect(page.locator(".chat-plan")).toContainText(
    "2/2 tâches terminées",
  );
  expect(parentReads).toBe(contextReads);
  await expect(page.locator(".chat-team")).toHaveCount(0);
  await page.locator(".chat-plan summary").click();
  await expect(page.locator(".chat-plan")).toContainText(
    "Données retrouvées à la réouverture",
  );
  report.checks.standalonePlanSurvivesReloadWithoutDelegationRead = true;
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
  releaseParent?.();
  await ctx.close();
  await browser.close();
  await new Promise((r) => server.close(r));
}
