import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/webhooks";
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
  profile = {
    provider: "chatgpt",
    model: "fixture",
    effort: "low",
    name: "Fixture",
    timezone: "UTC",
  };
let selected = owner,
  sources = new Map(),
  receipts = [],
  lostCreate = true,
  lostKey = true,
  unavailable = false,
  modelCalls = 0,
  keyOperations = [],
  conflict = false;
const sessions = sessionFixture([], () => profile),
  report = {
    passed: false,
    fixtureOnly: true,
    modelCalls: 0,
    checks: {},
    errors: [],
  };
page.on("pageerror", (e) => report.errors.push(e.message));
await page.route("**/ui/**", async (r) => {
  const req = r.request(),
    p = new URL(req.url()).pathname,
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
  if (p === "/ui/webhooks")
    return unavailable
      ? send({ error: { code: "UNAVAILABLE" } }, 503)
      : send(selected === owner ? [...sources.values()] : []);
  const m = /^\/ui\/webhooks\/([^/]+)(\/key)?$/.exec(p);
  if (m) {
    const id = m[1],
      old = sources.get(id);
    if (m[2]) {
      const data = req.postDataJSON();
      keyOperations.push(data);
      if (!old) return send({ error: { code: "NOT_FOUND" } }, 404);
      if (old.operation !== data.operationId) {
        if (data.expectedVersion !== old.version)
          return send({ error: { code: "CONFLICT" } }, 409);
        sources.set(id, {
          ...old,
          version: old.version + 1,
          keyVersion: old.keyVersion + 1,
          active: false,
          operation: data.operationId,
          keyExpected: data.expectedVersion,
        });
      }
      if (lostKey) {
        lostKey = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      return send({
        source: sources.get(id),
        secret: "whsec_" + Buffer.alloc(32, 7).toString("base64"),
      });
    }
    if (req.method() === "PUT") {
      const data = req.postDataJSON();
      if (conflict) {
        conflict = false;
        sources.set(id, { ...old, version: old.version + 1 });
        return send({ error: { code: "CONFLICT" } }, 409);
      }
      if (data.expectedVersion !== (old?.version ?? 0))
        return send({ error: { code: "CONFLICT" } }, 409);
      sources.set(id, {
        ...data.definition,
        id,
        version: (old?.version ?? 0) + 1,
        keyVersion: old?.keyVersion ?? 0,
      });
      if (lostCreate) {
        lostCreate = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      return send(sources.get(id));
    }
    return old
      ? send({ source: old, receipts })
      : send({ error: { code: "NOT_FOUND" } }, 404);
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
  await page.goto(origin + "/taches");
  await page.locator('[data-action="rule-tab-hooks"]').click();
  await expect(page.getByText("Aucun webhook", { exact: true })).toBeVisible();
  await page.locator('[data-action="webhook-new"]').click();
  await page
    .locator('[name="name"]')
    .fill("Monitoring <script>window.pwned=1</script>");
  await page.locator('[name="eventType"]').fill("monitor.down");
  await expect(page.locator('[name="active"]')).toBeDisabled();
  await page.locator('[data-action="webhook-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(sources.size).toBe(1);
  const id = [...sources.keys()][0];
  report.checks.lostCreateReconciledWithoutSecondSource = true;
  await page.locator('[data-action="webhook-open"]').click();
  await page.locator('[data-action="webhook-key"]').click();
  await page.locator('[data-action="webhook-generate"]').click();
  await expect(page.locator("#settings [role=alert]")).toBeVisible();
  await page.locator('[data-action="webhook-generate"]').click();
  await expect(page.locator("#webhook-secret")).toHaveAttribute(
    "type",
    "password",
  );
  expect(keyOperations.length).toBe(2);
  expect(keyOperations[0].operationId).toBe(keyOperations[1].operationId);
  expect(sources.get(id).keyVersion).toBe(1);
  expect(
    await page.evaluate(() => JSON.stringify({ ...localStorage })),
  ).not.toContain("whsec_");
  await page.locator('[data-action="webhook-key-done"]').click();
  await expect(page.locator("#settings")).toContainText("En pause");
  await page.locator('[data-action="webhook-toggle"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(sources.get(id).active).toBe(true);
  report.checks.humanKeyRotationSameOperationAndExplicitActivation = true;
  receipts = [
    {
      id: randomUUID(),
      externalId: "msg_".repeat(25),
      eventType: "monitor.down",
      resourceId: "srv_12",
      eventId: randomUUID(),
      status: "received",
      reason: null,
      createdAt: "2026-12-02T00:00:00Z",
    },
  ];
  await page.locator('[data-action="webhook-open"]').click();
  await expect(page.locator("#settings")).toContainText("srv_12");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 500 ? 568 : 900 });
    const geometry = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth,
      width: innerWidth,
      dialog: document.querySelector("#settings").getBoundingClientRect().width,
      toolbar: document
        .querySelector("#automation-toolbar")
        .getBoundingClientRect().right,
    }));
    expect(geometry.page).toBeLessThanOrEqual(width + 1);
    expect(geometry.dialog).toBeLessThanOrEqual(width);
    expect(geometry.toolbar).toBeLessThanOrEqual(width + 1);
    const badges = await page
      .locator("#settings .chiprow .chip")
      .evaluateAll((nodes) =>
        nodes.map((n) => {
          const r = n.getBoundingClientRect();
          return { left: r.left, right: r.right, top: r.top };
        }),
      );
    expect(
      badges[1].top > badges[0].top || badges[1].left >= badges[0].right + 7,
    ).toBe(true);
    await page.screenshot({ path: folder + "/history-" + width + ".png" });
    const card = page.locator("#settings .card").last();
    await card.scrollIntoViewIfNeeded();
    expect(await card.evaluate((n) => n.scrollWidth <= n.clientWidth + 1)).toBe(
      true,
    );
    if (width === 320 || width === 1440)
      await page.screenshot({ path: folder + "/receipt-" + width + ".png" });
  }
  report.checks.fixedThreeTabsAndOverlayFourFormats = true;
  await page.locator('[data-action="webhook-edit"]').click();
  await page.locator('[name="name"]').fill("Brouillon après conflit");
  conflict = true;
  await page.locator('[data-action="webhook-save"]').click();
  await expect(page.locator('[data-action="webhook-reread"]')).toBeVisible();
  await expect(page.locator('[name="name"]')).toHaveValue(
    "Brouillon après conflit",
  );
  await page.locator('[data-action="webhook-reread"]').click();
  await page.locator('[data-action="webhook-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  report.checks.casDraftPreservedAndReread = true;
  await page.locator('[data-action="webhook-open"]').click();
  await page.locator('[data-action="webhook-key"]').click();
  await page.locator('[data-action="webhook-key-cancel"]').click();
  expect(sources.get(id).keyVersion).toBe(1);
  await page.getByRole("button", { name: "Fermer", exact: true }).click();

  await page.locator('[data-action="rule-tab-rules"]').click();
  await page.locator('[data-action="rule-new"]').click();
  await page.locator('[name="sourceKind"]').selectOption("webhook");
  await page.locator('[name="sourceId"]').selectOption(id);
  await expect(page.locator('[name="status"]')).toBeDisabled();
  await expect(page.locator('[name="status"] option:checked')).toHaveText(
    "Reçue",
  );
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.locator('[data-action="rule-tab-hooks"]').click();
  report.checks.namedWebhookInRuleEditorWithReceivedState = true;
  selected = foreign;
  await page.reload();
  await page.locator('[data-action="rule-tab-hooks"]').click();
  await expect(page.getByText("Aucun webhook", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Brouillon après conflit", { exact: true }),
  ).toHaveCount(0);
  report.checks.foreignProfileAndCancelNeverExposeKey = true;
  unavailable = true;
  await page.reload();
  await page.locator('[data-action="rule-tab-hooks"]').click();
  await expect(page.locator('[role="alert"]')).toBeVisible();
  await expect(page.getByText("Aucun webhook", { exact: true })).toHaveCount(0);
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
