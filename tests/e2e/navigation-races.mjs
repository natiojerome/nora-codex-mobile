import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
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
        ".ttf": "font/ttf",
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

const origin = "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true });

const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
const profile = {
  provider: "chatgpt",
  model: "fixture",
  effort: "low",
  name: "Test",
  timezone: "UTC",
};
const sessions = sessionFixture([], () => profile);
let invalidQueries = 0;
async function backend(r) {
  const req = r.request(),
    u = new URL(req.url()),
    p = u.pathname;
  const send = (v) => r.fulfill({ json: v });
  if (p === "/ui/sessions" && u.searchParams.has("limit")) {
    invalidQueries++;
    return r.fulfill({ status: 400, json: { error: { code: "INVALID" } } });
  }
  if (await sessions(r)) return;
  if (req.method() !== "GET") {
    report.modelCalls++;
    return r.abort();
  }
  if (p === "/ui/session")
    return send({
      authenticated: true,
      accountRequired: true,
      configured: true,
      account: { id: "10000000-0000-4000-8000-000000000001" },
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
  if (p === "/ui/missions") return send({ items: [], nextAfter: null });
  return r.fulfill({ status: 404, json: { error: { code: "NOT_FOUND" } } });
}
async function follow(page, dest) {
  if (await page.locator(".menu-trigger").isVisible()) {
    await page.locator(".menu-trigger").click();
    await page.locator('#navigation-menu a[href="' + dest + '"]').click();
  } else await page.locator('.desktop-sidebar a[href="' + dest + '"]').click();
}
const folder = "qualification/ui/navigation";
await mkdir(folder, { recursive: true });
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: 800 },
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => report.errors.push(e.message));
    let release, started;
    const pending = new Promise((resolve) => (started = resolve));
    let held = false;
    await context.route("**/ui/**", async (r) => {
      if (!held && new URL(r.request().url()).pathname === "/ui/data/status") {
        held = true;
        started();
        await new Promise((resolve) => (release = resolve));
      }
      return backend(r);
    });
    await page.goto(origin + "/nouvelle-conversation");
    await pending;
    await expect(page.locator('[data-screen="S019"]')).toBeVisible();
    await follow(page, "/projets");
    await expect(page.locator('[data-screen="S007"]')).toBeVisible();
    release();
    await page.waitForTimeout(500);
    expect(new URL(page.url()).pathname).toBe("/projets");
    await expect(
      page.locator('#settings[open][data-overlay="conversation-project"]'),
    ).toHaveCount(0);
    report.checks["noLateCreateDialog" + width] = true;
    await page.goBack();
    await expect(page.locator('[data-screen="S019"]')).toBeVisible();
    await follow(page, "/taches");
    await expect(page.locator('[data-screen="S154"]')).toBeVisible();
    await expect(page.locator('[data-action="automation-new"]')).toBeVisible();
    await page.locator('[data-action="rule-tab-rules"]').click();
    await expect(page.locator('[data-action="rule-new"]')).toBeVisible();
    expect(invalidQueries).toBe(0);
    expect(report.modelCalls).toBe(0);
    report.checks["tasksNavigation" + width] = true;
    await context.close();
    const empty = await browser.newContext({
      viewport: { width, height: 800 },
    });
    const resume = await empty.newPage();
    resume.on("pageerror", (e) => report.errors.push(e.message));
    let releaseList, listStarted;
    const pendingList = new Promise((resolve) => (listStarted = resolve));
    let listHeld = false;
    await empty.route("**/ui/**", async (r) => {
      if (!listHeld && new URL(r.request().url()).pathname === "/ui/sessions") {
        listHeld = true;
        listStarted();
        await new Promise((resolve) => (releaseList = resolve));
      }
      return backend(r);
    });
    await resume.goto(origin + "/conversation");
    await pendingList;
    await expect(resume.locator('[data-screen="S021"]')).toBeVisible();
    await follow(resume, "/projets");
    await expect(resume.locator('[data-screen="S007"]')).toBeVisible();
    releaseList();
    await resume.waitForTimeout(500);
    expect(new URL(resume.url()).pathname).toBe("/projets");
    await expect(resume.locator("#settings[open]")).toHaveCount(0);
    report.checks["noLateEmptyConversationRedirect" + width] = true;
    await empty.close();
    const cache = await browser.newContext({
      viewport: { width, height: 800 },
    });
    const tasks = await cache.newPage();
    tasks.on("pageerror", (e) => report.errors.push(e.message));
    let releaseTasks, tasksStarted;
    const tasksPending = new Promise((resolve) => (tasksStarted = resolve));
    let tasksHeld = false;
    await cache.route("**/ui/**", async (r) => {
      if (
        !tasksHeld &&
        new URL(r.request().url()).pathname === "/ui/automations"
      ) {
        tasksHeld = true;
        tasksStarted();
        await new Promise((resolve) => (releaseTasks = resolve));
      }
      return backend(r);
    });
    await tasks.goto(origin + "/taches");
    await tasksPending;
    await expect(tasks.locator('[data-screen="S154"]')).toBeVisible();
    await follow(tasks, "/projets");
    await expect(tasks.locator('[data-screen="S007"]')).toBeVisible();
    await tasks.goBack();
    await expect(tasks.locator('[data-screen="S154"]')).toBeVisible();
    releaseTasks();
    await expect(
      tasks.getByRole("heading", { name: "Aucune tâche", exact: true }),
    ).toBeVisible();
    report.checks["sharedLoadCompletesAfterBack" + width] = true;
    await cache.close();
  }
  expect(report.errors).toEqual([]);
  report.passed = true;
} catch (e) {
  report.failure = e.message;
  throw e;
} finally {
  await writeFile(folder + "/report.json", JSON.stringify(report, null, 2));
  await browser.close();
  await new Promise((r) => server.close(r));
}
console.log(JSON.stringify(report));
