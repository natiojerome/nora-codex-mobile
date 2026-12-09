import { fixturePath } from "./routing-fixture.mjs";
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
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
  ],
});

const first = "10000000-0000-4000-8000-000000000001",
  second = "10000000-0000-4000-8000-000000000002";
const owner = "20000000-0000-4000-8000-000000000001";
const profile = {
  provider: "chatgpt",
  model: "small",
  effort: "low",
  name: "Test",
  timezone: "UTC",
};
const items = [0, 1, 2].map((i) => ({
  id: "30000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
  sessionId: first,
  prompt: "Demande " + i,
  result: "Réponse " + i,
  engine: profile,
  status: "succeeded",
  createdAt: "2026-12-01T10:0" + i + ":00Z",
  updatedAt: "2026-12-01T10:0" + i + ":01Z",
  version: 1,
  cancelRequested: false,
}));
const threads = new Map(
  [first, second].map((id) => [
    id,
    {
      id,
      title: id === first ? "Projet Alpha" : "Projet Bravo",
      workspace: "demo",
      engine: profile,
      createdAt: items[0].createdAt,
      updatedAt: items[0].updatedAt,
    },
  ]),
);
let headSize = 0,
  releaseSend,
  posted = [];
let failHistory = false,
  failEvents = false,
  failEngine = false,
  holdDetail = false,
  releaseDetail,
  detailStarted;
let holdEvents = false,
  releaseEvents,
  eventStarted,
  eventReads = 0,
  eventMode = "normal",
  activeEvents = 0,
  maxEvents = 0;
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  errors: [],
  checks: {},
};
const folder = "output/playwright/conversation-recovery";
await mkdir(folder, { recursive: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 700 },
  });
  await context.route("**/ui/**", async (r) => {
    const req = r.request(),
      u = new URL(req.url()),
      p = u.pathname,
      send = (json, status = 200) => r.fulfill({ status, json });
    if (p === "/ui/session")
      return send({
        authenticated: true,
        configured: true,
        accountRequired: true,
        account: { id: owner, email: "fixture@example.test" },
      });
    if (p === "/ui/engine")
      return send(
        failEngine
          ? { error: { code: "UNAVAILABLE" } }
          : {
              ready: true,
              required: false,
              available: true,
              profile,
              providers: [
                {
                  id: "chatgpt",
                  name: "ChatGPT",
                  connected: true,
                  configured: true,
                },
              ],
            },
        failEngine ? 503 : 200,
      );
    const match = /^\/ui\/sessions\/([a-f0-9-]{36})$/.exec(p);
    if (match) {
      if (req.method() === "PATCH") {
        Object.assign(threads.get(match[1]), req.postDataJSON(), {
          updatedAt: "2026-12-03T10:00:00Z",
        });
        return send(threads.get(match[1]));
      }
      const value = structuredClone(threads.get(match[1]));
      if (holdDetail) {
        holdDetail = false;
        detailStarted?.();
        await new Promise((resolve) => (releaseDetail = resolve));
      }
      return send(value);
    }
    if (p === "/ui/sessions")
      return send({
        items: [...threads.values()].map((s) => ({ ...s, prompt: s.title })),
        nextAfter: null,
      });
    if (p === "/ui/missions") {
      if (req.method() !== "GET") {
        if (req.method() !== "POST")
          return send({ error: { code: "UNEXPECTED_WRITE" } }, 500);
        const body = req.postDataJSON();
        posted.push(body);
        const value = {
          ...items[2],
          id: crypto.randomUUID(),
          sessionId: body.sessionId,
          prompt: body.prompt,
          result: "Envoi synthétique confirmé",
          engine: body.engine,
          status: "succeeded",
          createdAt: "2026-12-03T19:00:00Z",
          updatedAt: "2026-12-03T19:00:01Z",
          version: 1,
        };
        items.push(value);
        await new Promise((resolve) => (releaseSend = resolve));
        return send(value, 201);
      }
      if (u.searchParams.get("sessionId") === first) {
        if (failHistory) return send({ error: { code: "UNAVAILABLE" } }, 503);
        if (headSize) {
          const after = u.searchParams.get("after"),
            end = after ? Number(after) : items.length,
            start = Math.max(0, end - headSize);
          return send({
            items: items.slice(start, end),
            nextAfter: start ? String(start) : null,
          });
        }
        return send(
          u.searchParams.has("after")
            ? { items: items.slice(0, 2), nextAfter: null }
            : { items: items.slice(2), nextAfter: "old" },
        );
      }
      return send({ items: [], nextAfter: null });
    }
    if (p.endsWith("/events")) {
      eventReads++;
      activeEvents++;
      maxEvents = Math.max(maxEvents, activeEvents);
      const after = Number(u.searchParams.get("after") ?? 0);
      const page =
        eventMode === "tail"
          ? {
              items: [
                {
                  sequence: after === 0 ? 1 : 2,
                  kind: "engine.text",
                  data: { text: after === 0 ? "Texte partiel" : "Texte final" },
                },
              ],
              nextAfter: null,
            }
          : eventMode === "pages"
            ? after < 2
              ? {
                  items: [
                    {
                      sequence: 1,
                      kind: "engine.text",
                      data: { text: "Texte ancien" },
                    },
                    {
                      sequence: 2,
                      kind: "engine.text",
                      data: { text: "Texte récent" },
                    },
                  ],
                  nextAfter: 2,
                }
              : {
                  items: [
                    {
                      sequence: 1,
                      kind: "engine.text",
                      data: { text: "Texte ancien" },
                    },
                    {
                      sequence: 3,
                      kind: "engine.usage",
                      data: {
                        totalTokens: 321,
                        inputTokens: 123,
                        contextWindow: 64000,
                      },
                    },
                  ],
                  nextAfter: null,
                }
            : { items: [], nextAfter: null };
      try {
        if (holdEvents) {
          holdEvents = false;
          eventStarted?.();
          await new Promise((resolve) => (releaseEvents = resolve));
        }
        return await send(
          failEvents ? { error: { code: "UNAVAILABLE" } } : page,
          failEvents ? 503 : 200,
        );
      } finally {
        activeEvents--;
      }
    }
    if (p === "/ui/capabilities")
      return send({ version: 1, voice: false, engine: { name: "codex" } });
    if (p === "/ui/data/status") return send({ services: [] });
    if (p === "/ui/conversations/sync")
      return send({
        automatic: true,
        conversations: 2,
        pending: 0,
        errors: 0,
        bindings: [],
        lastPublishedAt: null,
      });
    if (p === "/ui/telemetry") return send({ available: false, limits: [] });
    if (p === "/ui/routing-limits")
      return send({
        version: 0,
        apiAttemptsPerDay: null,
        allowPaidRouting: false,
        reservedToday: 0,
        resetsAt: "2026-12-04T00:00:00Z",
        cooldowns: [],
      });
    if (p === "/ui/execution")
      return send({
        defaultPolicy: "read-only",
        availablePolicies: ["read-only", "workspace-write", "yolo"],
      });
    if (p === "/ui/voice/native/status") return send({ available: false });
    if (
      [
        "/ui/notifications",
        "/ui/automations",
        "/ui/event-rules",
        "/ui/webhooks",
      ].includes(p)
    )
      return send(
        p === "/ui/notifications"
          ? { items: [], unread: 0, next: null, through: "0" }
          : [],
      );
    return send({ error: { code: "NOT_FOUND" } }, 404);
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.goto(origin + "/conversations/" + first);
  await expect(page.locator("#prompt")).toBeVisible();
  await expect(page.locator(".bubble")).toHaveCount(2);
  await page.locator("#prompt").fill("Brouillon Alpha");
  await page.locator('[data-action="conversation-more"]').click();
  await expect(page.locator(".bubble")).toHaveCount(6);
  await page.evaluate(async () => {
    await (
      await import(document.scripts[0].src.replace("/main.js", "/actions.js"))
    ).refresh();
    (await import(document.scripts[0].src)).render();
  });
  await expect(page.locator(".bubble")).toHaveCount(6);
  await expect(page.locator('[data-action="conversation-more"]')).toHaveCount(
    0,
  );
  report.checks.pagingSurvivesHeadRefresh = true;
  // A transient current-thread error must not be hidden by a successful global list.
  failHistory = true;
  await page.evaluate(async () => {
    await (
      await import(document.scripts[0].src.replace("/main.js", "/actions.js"))
    ).refresh();
    (await import(document.scripts[0].src)).render();
  });
  await expect(page.locator(".bubble")).toHaveCount(6);
  await expect(page.locator(".conversation-read-status")).toBeInViewport();
  await expect(page.locator("#prompt")).toHaveValue("Brouillon Alpha");
  failHistory = false;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.locator(".conversation-read-status")).toHaveCount(0);
  await expect(page.locator(".bubble")).toHaveCount(6);
  report.checks.currentFailureAndOnlineRecoveryKeepHistoryAndDraft = true;

  // Two event readers started together share one request, and ignore repeated sequences.
  await page.evaluate(async () => {
    const m = await import(
        document.scripts[0].src.replace("/main.js", "/conversations.js")
      ),
      { state } = await import(
        document.scripts[0].src.replace("/main.js", "/state.js")
      );
    m.progress.clear();
    state.missions.slice(0, -1).forEach((item) =>
      m.progress.set(item.id, {
        after: 0,
        text: "",
        tokens: null,
        done: true,
      }),
    );
  });
  maxEvents = 0;
  eventMode = "pages";
  holdEvents = true;
  const before = eventReads;
  await page.evaluate(() => {
    window.readingA = import(
      document.scripts[0].src.replace("/main.js", "/conversations.js")
    ).then((m) => m.loadProgress());
    window.readingB = import(
      document.scripts[0].src.replace("/main.js", "/conversations.js")
    ).then((m) => m.loadProgress());
  });
  await expect.poll(() => typeof releaseEvents).toBe("function");
  releaseEvents();
  await page.evaluate(async () => {
    await Promise.all([window.readingA, window.readingB]);
    await (
      await import(
        document.scripts[0].src.replace("/main.js", "/conversations.js")
      )
    ).loadProgress();
  });
  expect(eventReads - before).toBe(2);
  expect(maxEvents).toBe(1);
  expect(
    await page.evaluate(async () =>
      [
        ...(
          await import(
            "/assets/conversations.js" +
              new URL(document.querySelector('script[type="module"]').src)
                .search
          )
        ).progress.values(),
      ].map((p) => p.text),
    ),
  ).toContain("Texte récent");
  report.checks.eventsCoalesceAndNeverRegressOnDuplicateSequence = true;

  // A pending detail response cannot replace a model saved in the meantime.
  holdDetail = true;
  await page.evaluate((id) => {
    window.detailRead = import(
      document.scripts[0].src.replace("/main.js", "/conversations.js")
    ).then((m) => m.readSession(id));
  }, first);
  await expect.poll(() => typeof releaseDetail).toBe("function");
  await page.evaluate(async () => {
    await (
      await import(
        document.scripts[0].src.replace("/main.js", "/conversations.js")
      )
    ).saveSelection({
      provider: "chatgpt",
      model: "new-model",
      effort: "high",
    });
  });
  releaseDetail();
  await page.evaluate(() => window.detailRead);
  expect(
    await page.evaluate(
      async () =>
        (
          await import(
            "/assets/conversations.js" +
              new URL(document.querySelector('script[type="module"]').src)
                .search
          )
        ).selection().model,
    ),
  ).toBe("new-model");
  report.checks.oldDetailCannotRestoreOldModel = true;

  // Keep the most recent mission even if a stale page arrives later.
  await page.evaluate(async (id) => {
    const { merge } = await import(
        document.scripts[0].src.replace("/main.js", "/conversations.js")
      ),
      { state } = await import(
        document.scripts[0].src.replace("/main.js", "/state.js")
      );
    const m = state.missions.find((m) => m.id === id);
    merge([
      {
        ...m,
        status: "succeeded",
        result: "Dernier résultat",
        version: 3,
        updatedAt: "2026-12-03T12:00:00Z",
      },
    ]);
    merge([
      {
        ...m,
        status: "running",
        result: null,
        version: 2,
        updatedAt: "2026-12-03T11:00:00Z",
      },
    ]);
  }, items[2].id);
  expect(
    await page.evaluate(
      async (id) =>
        (
          await import(
            "/assets/state.js" +
              new URL(document.querySelector('script[type="module"]').src)
                .search
          )
        ).state.missions.find((m) => m.id === id).result,
      items[2].id,
    ),
  ).toBe("Dernier résultat");
  report.checks.oldMissionSnapshotCannotReplaceCompletedResult = true;
  await expect(page.locator("#prompt")).toHaveValue("Brouillon Alpha");

  // Failures of the event endpoint remain visible and are retried on visibility.
  eventMode = "normal";
  failEvents = true;
  await page.evaluate(async () => {
    const m = await import(
      document.scripts[0].src.replace("/main.js", "/conversations.js")
    );
    for (const p of m.progress.values()) p.done = false;
    await m.loadProgress();
    (await import(document.scripts[0].src)).render();
  });
  await expect(page.locator(".conversation-read-status")).toBeInViewport();
  await expect(page.locator(".bubble")).toHaveCount(6);
  failEvents = false;
  await page.evaluate(() => {
    window.testHidden = true;
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => window.testHidden,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hiddenReads = eventReads;
  await page.evaluate(async () => {
    await (
      await import(
        document.scripts[0].src.replace("/main.js", "/conversations.js")
      )
    ).loadProgress();
  });
  await page.waitForTimeout(2300);
  expect(eventReads).toBe(hiddenReads);
  await page.evaluate(() => {
    window.testHidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator(".conversation-read-status")).toHaveCount(0);
  expect(eventReads).toBeGreaterThan(hiddenReads);
  report.checks.eventFailureVisibilityPauseAndImmediateRecovery = true;

  // A transient engine outage must not turn a configured profile into onboarding.
  failEngine = true;
  await page.evaluate(async () => {
    await (
      await import(
        document.scripts[0].src.replace("/main.js", "/engine-setup.js")
      )
    ).loadEngine();
    (await import(document.scripts[0].src)).render();
  });
  await expect(page.locator("#prompt")).toHaveValue("Brouillon Alpha");
  expect(
    await page.evaluate(
      async () =>
        (
          await import(
            "/assets/state.js" +
              new URL(document.querySelector('script[type="module"]').src)
                .search
          )
        ).state.engine.required,
    ),
  ).toBe(false);
  failEngine = false;
  report.checks.engineReadFailurePreservesConfiguredProfile = true;

  // Long messages and navigation while a detail response is held preserve the reading point.
  for (let i = 3; i < 40; i++)
    items.push({
      ...items[0],
      id: "30000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
      prompt: "Question " + i,
      result: ("Réponse longue " + i + ". ").repeat(15),
      createdAt: new Date(
        Date.parse("2026-12-01T11:00:00Z") + i * 60000,
      ).toISOString(),
      updatedAt: "2026-12-03T13:00:00Z",
    });
  await page.evaluate(async () => {
    await (
      await import(document.scripts[0].src.replace("/main.js", "/actions.js"))
    ).refresh();
    (await import(document.scripts[0].src)).render();
  });
  await expect(page.locator(".bubble")).toHaveCount(80);
  const content = page.locator(".content");
  await content.hover();
  await page.mouse.wheel(0, -100000);
  await expect.poll(() => content.evaluate((el) => el.scrollTop)).toBe(0);
  await page.mouse.wheel(0, 350);
  await expect
    .poll(() => content.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(0);
  const readingTop = await content.evaluate((el) => el.scrollTop);
  await page.evaluate(async () => {
    const { state } = await import(
      document.scripts[0].src.replace("/main.js", "/state.js")
    );
    state.attachments = [
      {
        id: "40000000-0000-4000-8000-000000000001",
        name: "note.txt",
        size: 25,
        offset: 25,
        ready: true,
        path: "note.txt",
        mime: "text/plain",
      },
    ];
  });
  holdDetail = true;
  releaseDetail = undefined;
  await page.evaluate(async (id) => {
    (
      await import(document.scripts[0].src.replace("/main.js", "/router.js"))
    ).go("S021", { session: id });
  }, second);
  await expect.poll(() => typeof releaseDetail).toBe("function");
  await expect(page.locator(".bubble")).toHaveCount(0);
  await expect(page.locator(".conversation-loading").first()).toBeVisible();
  releaseDetail();
  await expect(page.locator("#prompt")).toBeVisible();
  await page.locator("#prompt").fill("Brouillon Bravo");
  expect(
    await page.evaluate(
      async () =>
        (
          await import(
            "/assets/state.js" +
              new URL(document.querySelector('script[type="module"]').src)
                .search
          )
        ).state.attachments,
    ),
  ).toEqual([]);
  await page.evaluate(async (id) => {
    (
      await import(document.scripts[0].src.replace("/main.js", "/router.js"))
    ).go("S021", { session: id });
  }, first);
  await expect(page.locator("#prompt")).toHaveValue("Brouillon Alpha");
  await expect(page.locator(".bubble")).toHaveCount(80);
  expect(
    Math.abs((await content.evaluate((el) => el.scrollTop)) - readingTop),
  ).toBeLessThan(3);
  expect(
    await page.evaluate(
      async () =>
        (
          await import(
            "/assets/conversations.js" +
              new URL(document.querySelector('script[type="module"]').src)
                .search
          )
        ).selection().model,
    ),
  ).toBe("new-model");
  expect(
    await page.evaluate(async () =>
      (
        await import(document.scripts[0].src.replace("/main.js", "/state.js"))
      ).state.attachments.map((x) => x.name),
    ),
  ).toEqual(["note.txt"]);
  report.checks.fastNavigationKeepsDraftModelAttachmentsAndReadingPoint = true;
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/conversation-" + width + ".png" });
  }

  // An actual fetch failure preserves cached content and recovers on online without sending.
  let networkDown = false;
  await context.route("**/ui/**", (r) =>
    networkDown ? r.abort("internetdisconnected") : r.fallback(),
  );
  networkDown = true;
  await page.evaluate(async () => {
    window.dispatchEvent(new Event("offline"));
    await (
      await import(document.scripts[0].src.replace("/main.js", "/actions.js"))
    )
      .refresh()
      .catch(() => {});
    (await import(document.scripts[0].src)).render();
  });
  await expect(page.locator(".conversation-read-status")).toBeInViewport();
  await expect(page.locator(".bubble")).toHaveCount(80);
  await expect(page.locator("#prompt")).toHaveValue("Brouillon Alpha");
  items[2] = {
    ...items[2],
    version: 4,
    result: "Reprise réseau effective",
    updatedAt: "2026-12-03T14:00:00Z",
  };
  networkDown = false;
  await page.evaluate(() => {
    window.dispatchEvent(new Event("online"));
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator(".conversation-read-status")).toHaveCount(0);
  await expect(
    page
      .locator(".bubble.nora")
      .filter({ hasText: "Reprise réseau effective" }),
  ).toHaveCount(1);
  await expect(page.locator("#prompt")).toHaveValue("Brouillon Alpha");
  report.checks.fetchFailureAndOnlineRecoverLatestMessagesWithoutSending = true;

  // A page captured before completion cannot mark the event stream complete.
  const finalMission = items.at(-1);
  finalMission.status = "running";
  finalMission.version = 2;
  eventMode = "tail";
  holdEvents = true;
  releaseEvents = undefined;
  await page.evaluate(async (m) => {
    const mod = await import(
      document.scripts[0].src.replace("/main.js", "/conversations.js")
    );
    mod.merge([m]);
    for (const p of mod.progress.values()) p.done = true;
    mod.progress.delete(m.id);
    window.tailRead = mod.loadProgress();
  }, finalMission);
  await expect.poll(() => typeof releaseEvents).toBe("function");
  finalMission.status = "succeeded";
  finalMission.version = 3;
  await page.evaluate(
    async (m) =>
      (
        await import(
          document.scripts[0].src.replace("/main.js", "/conversations.js")
        )
      ).merge([m]),
    finalMission,
  );
  releaseEvents();
  await page.evaluate(() => window.tailRead);
  expect(
    await page.evaluate(
      async (id) =>
        (
          await import(
            "/assets/conversations.js" +
              new URL(document.querySelector('script[type="module"]').src)
                .search
          )
        ).progress.get(id).done,
      finalMission.id,
    ),
  ).toBe(false);
  await page.evaluate(async () => {
    await (
      await import(
        document.scripts[0].src.replace("/main.js", "/conversations.js")
      )
    ).loadProgress();
  });
  expect(
    await page.evaluate(
      async (id) =>
        (
          await import(
            "/assets/conversations.js" +
              new URL(document.querySelector('script[type="module"]').src)
                .search
          )
        ).progress.get(id).text,
      finalMission.id,
    ),
  ).toBe("Texte final");
  report.checks.completionDuringPendingPageStillReadsFinalEvents = true;
  eventMode = "normal";

  // More than one server page arrived while disconnected: recover the gap automatically.
  for (let i = 40; i < 95; i++)
    items.push({
      ...items[0],
      id: "30000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
      prompt: "Rattrapage " + i,
      result: "Réponse rattrapée " + i,
      createdAt: new Date(
        Date.parse("2026-12-03T15:00:00Z") + i * 60000,
      ).toISOString(),
      updatedAt: "2026-12-03T18:00:00Z",
    });
  headSize = 10;
  await page.evaluate(async () => {
    await (
      await import(document.scripts[0].src.replace("/main.js", "/actions.js"))
    ).refresh();
    (await import(document.scripts[0].src)).render();
  });
  await expect(page.locator(".bubble")).toHaveCount(190);
  await expect(page.locator('[data-action="conversation-more"]')).toHaveCount(
    0,
  );
  report.checks.offlineGapAcrossMultiplePagesIsFilledWithoutLosingOldCursor = true;

  // An explicit send acknowledged in the background consumes only its original draft.
  await page.locator("#prompt").fill("Brouillon envoyé depuis Alpha");
  await page.locator('#composer [type="submit"]').click();
  await expect.poll(() => typeof releaseSend).toBe("function");
  await page.evaluate(
    async (id) =>
      (
        await import(document.scripts[0].src.replace("/main.js", "/router.js"))
      ).go("S021", { session: id }),
    second,
  );
  await expect(page.locator("#prompt")).toHaveValue("Brouillon Bravo");
  await page.evaluate(async () => {
    (
      await import(document.scripts[0].src.replace("/main.js", "/overlays.js"))
    ).showOverlay(
      "draft-test",
      "Réglage ouvert après envoi",
      '<label class="field"><span>Texte non enregistré</span><input id="unsaved-setting" value="Modification conservée"></label>',
    );
  });
  releaseSend();
  await expect(page.locator("#prompt")).toBeEnabled();
  await expect(page.locator("#prompt")).toHaveValue("Brouillon Bravo");
  await expect(page.locator("#settings")).toBeVisible();
  await expect(page.locator("#unsaved-setting")).toHaveValue(
    "Modification conservée",
  );
  await page.locator('#settings [data-action="close-panel"]').click();
  await page.evaluate(
    async (id) =>
      (
        await import(document.scripts[0].src.replace("/main.js", "/router.js"))
      ).go("S021", { session: id }),
    first,
  );
  await expect(page.locator("#prompt")).toHaveValue("");
  expect(
    await page.evaluate(
      async () =>
        (
          await import(
            "/assets/state.js" +
              new URL(document.querySelector('script[type="module"]').src)
                .search
          )
        ).state.attachments,
    ),
  ).toEqual([]);
  expect(posted.length).toBe(1);
  report.checks.backgroundAcknowledgementConsumesOnlySentDraft = true;

  // An old unauthorized response after account A→B→A must not expire the active account.
  let releaseProbe;
  await context.route("**/ui/recovery-probe", async (r) => {
    await new Promise((resolve) => (releaseProbe = resolve));
    return r.fulfill({
      status: 401,
      json: { error: { code: "UNAUTHENTICATED" } },
    });
  });
  await page.evaluate(() => {
    window.expired = 0;
    document.addEventListener("nora-auth-expired", () => window.expired++);
    window.probe = import(
      document.scripts[0].src.replace("/main.js", "/api.js")
    )
      .then((m) => m.request("/recovery-probe"))
      .catch((e) => e.code);
  });
  await expect.poll(() => typeof releaseProbe).toBe("function");
  await page.evaluate(async (id) => {
    const m = await import(
      document.scripts[0].src.replace("/main.js", "/api.js")
    );
    m.bindRequestProfile("foreign");
    m.bindRequestProfile(id);
  }, owner);
  releaseProbe();
  expect(await page.evaluate(() => window.probe)).toBe("STALE_PROFILE");
  expect(await page.evaluate(() => window.expired)).toBe(0);
  report.checks.staleUnauthorizedResponseAfterProfileABAIsIgnored = true;

  // Both caches stay empty after an expiration, even when pending reads succeed later.
  let releaseHistory;
  await context.route("**/ui/missions?**", async (r) => {
    if (new URL(r.request().url()).searchParams.get("sessionId") !== first)
      return r.fallback();
    await new Promise((resolve) => (releaseHistory = resolve));
    return r.fulfill({
      json: {
        items: [{ ...items[2], prompt: "Late private text", version: 100 }],
        nextAfter: null,
      },
    });
  });
  holdEvents = true;
  releaseEvents = undefined;
  await page.evaluate((id) => {
    window.historyRead = import(
      document.scripts[0].src.replace("/main.js", "/conversations.js")
    )
      .then((m) => m.loadHistory(id))
      .catch(() => {});
    window.eventsRead = import(
      document.scripts[0].src.replace("/main.js", "/conversations.js")
    ).then(async (m) => {
      m.progress.clear();
      await m.loadProgress();
    });
  }, first);
  await expect.poll(() => typeof releaseHistory).toBe("function");
  await expect.poll(() => typeof releaseEvents).toBe("function");
  holdDetail = true;
  releaseDetail = undefined;
  await page.evaluate(
    async (id) =>
      (
        await import(document.scripts[0].src.replace("/main.js", "/router.js"))
      ).go("S021", { session: id }),
    second,
  );
  await expect.poll(() => typeof releaseDetail).toBe("function");
  await page.evaluate(() =>
    document.dispatchEvent(new Event("nora-auth-expired")),
  );
  releaseHistory();
  releaseEvents();
  releaseDetail();
  await page.evaluate(() =>
    Promise.all([window.historyRead, window.eventsRead]),
  );
  await page.waitForTimeout(200);
  expect(
    await page.evaluate(async () => {
      const m = await import(
          document.scripts[0].src.replace("/main.js", "/conversations.js")
        ),
        { state } = await import(
          document.scripts[0].src.replace("/main.js", "/state.js")
        );
      return [
        state.missions.length,
        m.details.size,
        m.progress.size,
        m.historyErrors.size,
        m.progressErrors.size,
        state.authenticated,
      ];
    }),
  ).toEqual([0, 0, 0, 0, 0, false]);
  report.checks.expiredProfileCannotBeRepopulatedByPendingReads = true;

  expect(report.errors).toEqual([]);
  expect(report.modelCalls).toBe(0);
  report.passed = true;
} catch (e) {
  report.failure = e.message;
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
