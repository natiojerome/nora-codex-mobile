import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/durable-work";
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
const durableId = randomUUID();
let currentRevision = 2,
  failCurrent = false;
const context = () => ({
  parentId: null,
  specialist: null,
  phase,
  workPlan: {
    id: durableId,
    scope: "project",
    contributionTaskIds: ["parcours"],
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
  if (p === `/ui/sessions/${sessionId}/work-plans`) {
    if (failCurrent) return send({ error: { code: "UNAVAILABLE" } }, 503);
    const plan = {
      ...context().workPlan,
      revision: currentRevision,
      tasks: context().workPlan.tasks.map((t, i) => ({
        ...t,
        status: i === 0 ? "done" : "blocked",
        result:
          i === 0
            ? "Résultat durable vérifié depuis un autre message"
            : "Une information reste nécessaire",
      })),
    };
    return send({ items: [plan], next: null });
  }
  if (p === `/ui/sessions/${sessionId}/work-plans/${durableId}`)
    return send({
      items: [
        {
          revision: 1,
          plan: context().workPlan,
          createdAt: now,
          missionId: parentId,
        },
      ],
      next: null,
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

try {
  await mkdir(folder, { recursive: true });
  await page.goto(origin + "/conversations/" + sessionId);
  await expect(page.locator(".durable-work-control")).toBeVisible();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator(".durable-work-control").click();
    const dialog = page.locator("#settings");
    await expect(dialog).toContainText("Suivi des tâches");
    await dialog.locator("details summary").first().click();
    await expect(dialog).toContainText(
      "Résultat durable vérifié depuis un autre message",
    );
    await expect(dialog).toContainText("Une information reste nécessaire");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: folder + `/plan-${width}.png` });
    await dialog.getByRole("button", { name: "Étapes précédentes" }).click();
    await expect(dialog).toContainText("Étape 1");
    await dialog.locator("details summary").first().click();
    await expect(dialog).not.toContainText(
      "Résultat durable vérifié depuis un autre message",
    );
    await dialog.getByRole("button", { name: "Fermer", exact: true }).click();
  }
  currentRevision = 3;
  await page.reload();
  await page.locator(".durable-work-control").click();
  await page.locator("#settings details summary").first().click();
  await expect(page.locator("#settings")).toContainText(
    "Résultat durable vérifié",
  );
  failCurrent = true;
  await page
    .getByRole("button", { name: "Actualiser le suivi", exact: true })
    .click();
  await expect(page.locator("#settings")).toContainText(
    "Dernier état conservé",
  );
  await expect(page.locator("#settings")).toContainText(
    "Résultat durable vérifié",
  );
  expect(modelCalls).toBe(0);
  expect(report.errors).toEqual([]);
  if (process.env.NORA_REVIEW_SCENARIOS === "1") {
    failCurrent = false;
    const { reviewScenarios } = await import("./review-scenarios.mjs");
    report.checks.review = await reviewScenarios({
      page,
      origin,
      mission,
      sessionId,
      folder,
    });
    expect(report.errors).toEqual([]);
  }
  report.passed = true;
  report.checks = {
    ...report.checks,
    widths: 4,
    history: true,
    reload: true,
    networkFailureRetainsData: true,
  };
} finally {
  await writeFile(folder + "/report.json", JSON.stringify(report, null, 2));
  await browser.close();
  await new Promise((r) => server.close(r));
}
