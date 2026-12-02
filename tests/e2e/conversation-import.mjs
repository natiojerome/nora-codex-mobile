import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/conversation-import";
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
const remoteId = randomUUID(),
  id = randomUUID(),
  owner = randomUUID(),
  now = "2026-12-01T10:00:00Z";
const imported = {
  remoteId,
  through: 2,
  truncated: false,
  importedAt: now,
  messages: [
    {
      id: randomUUID(),
      sequence: 1,
      role: "user",
      state: "completed",
      content: "Mon code est A71 <script>window.pwned=1</script>",
      createdAt: now,
      attachments: 0,
    },
    {
      id: randomUUID(),
      sequence: 2,
      role: "assistant",
      state: "completed",
      content: "Je retiens ce code.",
      createdAt: now,
      attachments: 0,
    },
  ],
};
let created = false,
  lose = true,
  posts = 0,
  sent = 0;
const missions = [],
  errors = [];
async function context() {
  const ctx = await browser.newContext({
    viewport: { width: 320, height: 568 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await ctx.route("**/ui/**", async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      p = u.pathname,
      send = (json, status = 200) => route.fulfill({ json, status });
    if (p === "/ui/notifications")
      return send({ items: [], unread: 0, next: null, through: "0" });
    if (p === "/ui/session")
      return send({
        authenticated: true,
        accountRequired: true,
        configured: true,
        account: { id: owner, email: "qa@example.test" },
      });
    if (p === "/ui/engine")
      return send({
        ready: true,
        required: false,
        available: true,
        profile: {
          provider: "chatgpt",
          model: "fixture",
          effort: "low",
          name: "QA",
          timezone: "UTC",
        },
        providers: [
          { id: "chatgpt", connected: true, configured: true, name: "ChatGPT" },
        ],
        login: null,
      });
    if (p === "/ui/capabilities")
      return send({ version: 1, engine: { name: "codex" } });
    if (p === "/ui/execution")
      return send({
        defaultPolicy: "read-only",
        availablePolicies: ["read-only", "workspace-write", "yolo"],
      });
    if (p === "/ui/data/status")
      return send({
        services: [
          { id: "conversations", configured: true, connected: true, tools: 14 },
        ],
      });
    if (p === "/ui/projects") return send({ items: [], nextCursor: null });
    if (p === "/ui/shared-conversations")
      return send({
        items: [
          {
            id: remoteId,
            title: "Conversation source",
            lastSequence: 2,
            updatedAt: now,
          },
        ],
        nextAfterId: null,
      });
    if (p.endsWith("/messages"))
      return send({
        items: imported.messages,
        throughSequence: 2,
        nextAfter: null,
      });
    if (p.endsWith("/resume")) {
      if (req.method() === "POST") {
        posts++;
        expect(req.postDataJSON()).toEqual({ version: 1, through: 2 });
        created = true;
        if (lose) {
          lose = false;
          return route.abort();
        }
        return send({ sessionId: id, deleted: false });
      }
      return send(
        created
          ? { existing: { sessionId: id, deleted: false } }
          : {
              existing: null,
              remoteId,
              title: "Conversation source",
              version: 1,
              through: 2,
              messages: 2,
              truncated: false,
              attachments: 0,
              excluded: 0,
              projectName: null,
            },
      );
    }
    if (p === "/ui/conversations/sync")
      return send({
        automatic: true,
        conversations: created ? 1 : 0,
        pending: 0,
        errors: 0,
        bindings: created ? [{ sessionId: id, remoteId, imported: true }] : [],
      });
    if (p === "/ui/sessions")
      return send({
        items: created
          ? [
              {
                id,
                title: "Conversation source",
                workspace: "demo",
                engine: {
                  provider: "chatgpt",
                  model: "fixture",
                  effort: "low",
                },
                updatedAt: now,
                prompt: "Conversation source",
              },
            ]
          : [],
        nextAfter: null,
      });
    if (p === "/ui/sessions/" + id)
      return send({
        id,
        title: "Conversation source",
        workspace: "demo",
        policy: "read-only",
        project: null,
        engine: { provider: "chatgpt", model: "fixture", effort: "low" },
        createdAt: now,
        updatedAt: now,
        imported,
      });
    if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
    if (p === "/ui/missions") {
      if (req.method() === "POST") {
        sent++;
        const body = req.postDataJSON();
        expect(body.sessionId).toBe(id);
        missions.push({
          id: randomUUID(),
          sessionId: id,
          ...body,
          status: "succeeded",
          result: "A71",
          createdAt: now,
          updatedAt: now,
          cancelRequested: false,
        });
        return send(missions.at(-1));
      }
      return send({ items: missions, nextAfter: null });
    }
    if (p === "/ui/mcp/policy")
      return send({ projectTools: false, memoryTools: false });
    return send({ error: { code: "NOT_FOUND" } }, 404);
  });
  return ctx;
}
try {
  await mkdir(folder, { recursive: true });
  const ctx = await context(),
    page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin + "/conversations?shared=" + remoteId);
  await page
    .getByRole("button", { name: "Poursuivre dans Nora", exact: true })
    .click();
  await expect(page.locator("#settings")).toContainText("2 messages");
  expect(
    await page.locator("#settings").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.left >= 0 &&
        r.right <= innerWidth &&
        r.top >= 0 &&
        r.bottom <= innerHeight
      );
    }),
  ).toBe(true);
  await page.screenshot({ path: folder + "/preview-320.png", fullPage: true });
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.waitForTimeout(6500);
  await expect(page.locator("#settings")).not.toBeVisible();
  await page
    .getByRole("button", { name: "Poursuivre dans Nora", exact: true })
    .click();
  await page.locator('[data-action="resume-confirm"]').click();
  expect(created).toBe(true);
  await expect.poll(() => sessionInUrl(page.url())).toBe(id);
  await expect(page.locator("[data-import-message]")).toHaveCount(2);
  expect(posts).toBe(1);
  await expect(
    page.locator("[data-import-message] time").first(),
  ).toHaveAttribute("datetime", now);
  await page.locator('[data-action="import-copy"]').first().click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(imported.messages[0].content);
  await page.locator('[data-action="import-reuse"]').click();
  await expect(page.locator("#prompt")).toHaveValue(
    imported.messages[0].content,
  );
  expect(await page.evaluate(() => window.pwned)).toBeUndefined();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 568 : 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: folder + "/conversation-" + width + ".png",
      fullPage: true,
    });
  }
  await page.locator("#prompt").fill("Quel est mon code ?");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(
    page.locator(".message-body").filter({ hasText: "A71" }).last(),
  ).toBeVisible();
  expect(sent).toBe(1);
  await page.reload();
  await expect(page.locator("[data-import-message]")).toHaveCount(2);
  const second = await context(),
    other = await second.newPage();
  await other.goto(origin + "/conversations/" + id);
  await expect(other.locator("[data-import-message]")).toHaveCount(2);
  await second.close();
  await ctx.close();
  expect(errors).toEqual([]);
  const report = {
    passed: true,
    fixtureOnly: true,
    modelCalls: 0,
    checks: {
      previewAndCancel: true,
      lossAfterCommitReusesSameThread: true,
      importedMessagesNotFakeMissions: true,
      originalDatesAndEscaping: true,
      copyAndReuse: true,
      overlayFitsSmallScreen: true,
      newMessageUsesImportedThread: true,
      reloadAndSecondDevice: true,
      fourFormats: true,
    },
    errors,
  };
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}
