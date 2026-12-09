import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/notifications";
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
  foreign = randomUUID(),
  sessionId = randomUUID(),
  missionId = randomUUID(),
  profile = {
    provider: "chatgpt",
    model: "fixture",
    effort: "low",
    name: "Fixture",
    timezone: "UTC",
  };
let selected = owner,
  items = [
    {
      id: randomUUID(),
      seq: "2",
      kind: "attention",
      sessionId,
      missionId,
      title: "Projet sensible <script>window.pwned=1</script>",
      status: "needs_reconciliation",
      createdAt: "2026-12-02T03:00:00Z",
      readAt: null,
    },
    {
      id: randomUUID(),
      seq: "1",
      kind: "completed",
      sessionId,
      missionId,
      title:
        "Une conversation avec un titre très long pour vérifier la mise en page",
      status: "succeeded",
      createdAt: "2026-12-02T02:00:00Z",
      readAt: null,
    },
  ],
  pref = {
    version: 0,
    value: {
      completed: true,
      failed: true,
      attention: true,
      pushEnabled: false,
    },
  },
  device = false,
  tests = [],
  lose = false,
  conflict = false,
  unavailable = false,
  modelCalls = 0;
const sessions = sessionFixture(
  [
    {
      id: missionId,
      sessionId,
      prompt: "Synthetic conversation",
      result: "Résultat de test",
      engine: profile,
      status: "succeeded",
      createdAt: "2026-12-02T02:00:00Z",
      cancelRequested: false,
    },
  ],
  () => profile,
);
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
page.on("pageerror", (e) => report.errors.push(e.message));
await page.addInitScript(() => {
  window.__permissionCalls = 0;
  window.__subscribeCalls = 0;
  window.__blockPermission = false;
  let permission = "default";
  const reg = {
    pushManager: {
      getSubscription: async () => null,
      subscribe: async () => {
        window.__subscribeCalls++;
        return {
          endpoint: "https://fcm.googleapis.com/fcm/send/ui-fixture",
          toJSON: () => ({
            endpoint: "https://fcm.googleapis.com/fcm/send/ui-fixture",
            expirationTime: null,
            keys: { auth: "fixture", p256dh: "fixture" },
          }),
          unsubscribe: async () => true,
        };
      },
    },
  };
  Object.defineProperty(navigator, "serviceWorker", {
    value: { register: async () => reg, ready: Promise.resolve(reg) },
  });
  window.PushManager = function () {};
  Object.defineProperty(window, "Notification", {
    value: class {
      static get permission() {
        return permission;
      }
      static async requestPermission() {
        window.__permissionCalls++;
        if (window.__blockPermission)
          return new Promise((resolve) => {
            window.__resolvePermission = (v) => {
              permission = v;
              resolve(v);
            };
          });
        permission = "granted";
        return permission;
      }
    },
  });
});
await page.route("**/ui/**", async (r) => {
  const req = r.request(),
    url = new URL(req.url()),
    p = url.pathname,
    send = (v, status = 200) => r.fulfill({ status, json: v });
  if (p === "/ui/session")
    return send({
      authenticated: true,
      accountRequired: true,
      configured: true,
      account: { id: selected },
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
  if (p === "/ui/notifications") {
    if (unavailable) return send({ error: { code: "UNAVAILABLE" } }, 503);
    const list = selected === owner ? items : [];
    return send({
      items: url.searchParams.has("unread")
        ? list.filter((i) => !i.readAt)
        : list,
      unread: list.filter((i) => !i.readAt).length,
      next: null,
      through: list[0]?.seq ?? "0",
    });
  }
  if (p === "/ui/notifications/preferences") {
    if (req.method() === "PUT") {
      const data = req.postDataJSON();
      if (conflict) {
        conflict = false;
        pref.version++;
        return send({ error: { code: "CONFLICT" } }, 409);
      }
      if (data.expectedVersion !== pref.version)
        return send({ error: { code: "CONFLICT" } }, 409);
      pref = { version: pref.version + 1, value: data.value };
      if (lose) {
        lose = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
    }
    return send(pref);
  }
  if (p === "/ui/push/key")
    return send({ available: true, publicKey: "B" + "a".repeat(86) });
  if (p === "/ui/push/browser") {
    if (req.method() === "PUT") {
      const data = req.postDataJSON();
      expect(Object.keys(data.subscription).sort()).toEqual([
        "endpoint",
        "keys",
      ]);
      device = true;
      pref.version++;
      pref.value.pushEnabled = true;
    }
    if (req.method() === "DELETE") device = false;
    return send({
      active: device,
      devices: device ? 1 : 0,
      expiresAt: "2026-12-09T00:00:00Z",
      lastTest: tests.length ? "accepted" : null,
    });
  }
  if (p === "/ui/push/test") {
    tests.push(req.postDataJSON().operationId);
    return send({ id: tests.at(-1) });
  }
  if (p === "/ui/notifications/read") {
    for (const i of items)
      if (BigInt(i.seq) <= BigInt(req.postDataJSON().through))
        i.readAt = "2026-12-02T04:00:00Z";
    return send({ ok: true });
  }
  const match = /^\/ui\/notifications\/([^/]+)(\/read)?$/.exec(p);
  if (match) {
    const n = items.find((n) => n.id === match[1]);
    if (!n || selected !== owner)
      return send({ error: { code: "NOT_FOUND" } }, 404);
    if (match[2]) {
      n.readAt = "2026-12-02T04:00:00Z";
      return send({ ok: true });
    }
    return send(n);
  }
  if (await sessions(r)) return;
  if (p === "/ui/capabilities")
    return send({ version: 1, engine: { name: "codex" } });
  if (p === "/ui/data/status") return send({ services: [] });
  if (p === "/ui/projects") return send({ items: [], nextCursor: null });
  if (p === "/ui/missions") {
    if (req.method() !== "GET") modelCalls++;
    return send({ items: [], nextAfter: null });
  }
  return send({ error: { code: "NOT_FOUND" } }, 404);
});
try {
  await mkdir(folder, { recursive: true });
  await page.goto(origin + "/notifications");
  await expect(
    page.getByText("Vérification nécessaire", { exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => window.__permissionCalls)).toBe(0);
  await expect(page.locator(".notification-count")).toHaveText("2");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 568 : 900 });
    const geometry = await page.evaluate(() => {
      const icons = [...document.querySelectorAll(".app-header .iconbutton")]
        .filter((n) => n.getBoundingClientRect().width > 0)
        .map((n) => n.getBoundingClientRect());
      return {
        width: document.documentElement.scrollWidth,
        sameLine: icons.every((n) => Math.abs(n.y - icons[0].y) < 4),
        toolbar: document
          .querySelector("#notification-toolbar")
          .getBoundingClientRect().right,
      };
    });
    expect(geometry.width).toBeLessThanOrEqual(width + 1);
    expect(geometry.sameLine).toBe(true);
    expect(geometry.toolbar).toBeLessThanOrEqual(width + 1);
    const toolbar = await page
      .locator("#notification-toolbar")
      .evaluate((n) => {
        const r = n.getBoundingClientRect();
        return {
          height: r.height,
          scroll: n.scrollWidth,
          width: n.clientWidth,
        };
      });
    expect(toolbar.height).toBeLessThanOrEqual(40);
    expect(toolbar.scroll).toBeLessThanOrEqual(toolbar.width + 1);
    await page.screenshot({ path: folder + "/center-" + width + ".png" });
  }
  report.checks.readableCenterCompactBellAndFourFormats = true;
  await expect(
    page.locator(".app-header [data-action=notification-refresh]"),
  ).toBeVisible();
  await expect(
    page.locator("#notification-toolbar [data-action=notification-read-all]"),
  ).toBeVisible();
  await expect(
    page.locator(".content [data-action=notification-read-all]"),
  ).toHaveCount(0);
  report.checks.refreshInHeaderBulkReadInToolbar = true;

  await page.locator('[data-action="notification-open"]').first().click();
  await expect(page).toHaveURL(new RegExp("/conversations/" + sessionId));
  expect(modelCalls).toBe(0);
  report.checks.openRightConversationWithoutGeneration = true;
  await page.goto(origin + "/notifications");
  await page.locator('[data-action="notification-unread"]').click();
  await expect(page.locator(".notification-row")).toHaveCount(1);
  await page.locator('[data-action="notification-read-all"]').click();
  await expect(page.locator(".notification-row")).toHaveCount(0);
  await expect(
    page.locator("[data-action=notification-read-all]"),
  ).toBeDisabled();
  report.checks.serverFilterAndReadThrough = true;
  await page.locator('[data-action="notification-settings"]').click();
  expect(await page.evaluate(() => window.__permissionCalls)).toBe(0);
  await page.locator('[name="completed"]').uncheck();
  lose = true;
  await page.locator('[data-action="notification-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(pref.value.completed).toBe(false);
  await page.locator('[data-action="notification-settings"]').click();
  await page.locator('[name="attention"]').uncheck();
  conflict = true;
  await page.locator('[data-action="notification-save"]').click();
  await expect(
    page.locator('[data-action="notification-reread"]'),
  ).toBeVisible();
  await expect(page.locator('[name="attention"]')).not.toBeChecked();
  await page.locator('[data-action="notification-reread"]').click();
  await page.locator('[data-action="notification-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  report.checks.preferencesLostReplyAndConflictDraft = true;
  await page.locator('[data-action="notification-settings"]').click();
  await page.evaluate(() => (window.__blockPermission = true));
  await page.locator('[data-action="notification-device"]').click();
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.__resolvePermission("granted"));
  expect(await page.evaluate(() => window.__subscribeCalls)).toBe(0);
  report.checks.latePermissionAfterCloseDoesNotSubscribe = true;
  await page.evaluate(() => (window.__blockPermission = false));
  await page.locator('[data-action="notification-settings"]').click();
  await page.locator('[name="failed"]').uncheck();
  await page.locator('[data-action="notification-device"]').click();
  await expect(page.locator("#settings")).toContainText(
    "Cet appareil est activé.",
  );
  expect(await page.evaluate(() => window.__subscribeCalls)).toBe(1);
  expect(device).toBe(true);
  await expect(page.locator('[name="failed"]')).not.toBeChecked();
  await page.locator('[data-action="notification-test"]').click();
  await page.locator('[data-action="notification-device-refresh"]').click();
  await expect(page.locator("#settings")).toContainText(
    "Test accepté par le service push",
  );
  await page.setViewportSize({ width: 320, height: 568 });
  await page.screenshot({ path: folder + "/preferences-320.png" });
  await page.locator('[data-action="notification-device"]').click();
  expect(device).toBe(false);
  report.checks.explicitPermissionNormalizedSubscriptionTestAndDisable = true;
  await page.keyboard.press("Escape");
  selected = foreign;
  await page.goto(origin + "/notifications?notification=" + items[0].id);
  await expect(page).not.toHaveURL(new RegExp("/conversations/" + sessionId));
  await expect(page.getByText("Projet sensible", { exact: false })).toHaveCount(
    0,
  );
  report.checks.foreignIntentNeverOpensOtherProfile = true;
  unavailable = true;
  await page.goto(origin + "/notifications");
  await expect(page.locator('[role="alert"]')).toBeVisible();
  report.checks.unavailableDistinctFromEmpty = true;
  expect(report.errors).toEqual([]);
  expect(modelCalls).toBe(0);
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
