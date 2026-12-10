import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/conversation-trash";
const server = createServer(async (req, res) => {
  try {
    const f = path.resolve(
      dist,
      "." + fixturePath(new URL(req.url, "http://localhost").pathname),
    );
    if (!f.startsWith(dist + path.sep)) return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".ttf": "font/ttf",
      }[path.extname(f)] ?? "application/octet-stream",
    );
    res.end(await readFile(f));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true }),
  owner = randomUUID();
const profile = {
  provider: "chatgpt",
  model: "small",
  effort: "low",
  name: "Jérôme",
  timezone: "UTC",
};
const missions = [],
  sessions = sessionFixture(missions, () => profile),
  deleted = new Set(),
  calls = [];
let conflict = false,
  lose = false;
const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
  }),
  page = await context.newPage();
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
page.on("pageerror", (e) => report.errors.push(e.message));
await context.route("**/ui/**", async (r) => {
  const req = r.request(),
    u = new URL(req.url()),
    p = u.pathname,
    send = (json, status = 200) => r.fulfill({ json, status });
  calls.push({ method: req.method(), path: p });
  if (req.method() === "DELETE") {
    if (conflict) return send({ error: { code: "CONFLICT" } }, 409);
    deleted.add(p.split("/").at(-1));
    if (lose) {
      lose = false;
      await sessions({
        request: () => req,
        fulfill: () => send({ error: { code: "UNAVAILABLE" } }, 503),
      });
      return;
    }
  }
  if (p.endsWith("/restore")) deleted.delete(p.split("/").at(-2));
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
  if (p === "/ui/projects") return send({ items: [], nextCursor: null });
  if (p === "/ui/data/status") return send({ services: [] });
  if (p === "/ui/missions" && req.method() === "GET")
    return send({
      items: missions.filter(
        (m) =>
          !deleted.has(m.sessionId) &&
          (!u.searchParams.has("sessionId") ||
            m.sessionId === u.searchParams.get("sessionId")),
      ),
      nextAfter: null,
    });
  if (p === "/ui/missions" && req.method() === "POST") {
    const data = req.postDataJSON();
    const m = {
      ...data,
      id: randomUUID(),
      status: "succeeded",
      result: "Réponse sauvegardée",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      cancelRequested: false,
    };
    missions.push(m);
    return send(m, 201);
  }
  if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
  if (p.endsWith("/shared"))
    return send({
      draft: !missions.some((m) => m.sessionId === p.split("/").at(-2)),
      authorized: true,
      automatic: true,
      enabled: false,
      remoteId: null,
      published: 0,
      publishedMessages: 0,
      lastPublishedAt: null,
      error: null,
    });
  return send({ error: { code: "NOT_FOUND" } }, 404);
});
try {
  await mkdir(folder, { recursive: true });
  await page.goto(origin + "/");
  await page
    .getByRole("button", { name: "Nouvelle conversation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Créer la conversation", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Ta demande à Nora", exact: true }),
  ).toBeVisible();
  const id = sessionInUrl(page.url());
  expect(id).toBeTruthy();
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Ta demande à Nora", exact: true }),
  ).toBeVisible();
  expect(sessionInUrl(page.url())).toBe(id);
  await page
    .getByRole("button", { name: "Réglages de la conversation", exact: true })
    .click();
  await page.getByRole("button", { name: "Sauvegarde", exact: true }).click();
  await expect(
    page.getByText("Brouillon non sauvegardé", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(origin + "/conversations/" + id);
  await page.goto(origin + "/conversations");
  await expect(page.locator(".conversation-entry")).toHaveCount(0);
  expect(missions).toHaveLength(0);
  report.checks.emptyDraftHiddenAndNotBackedUp = true;
  await page.goto(origin + "/conversations/" + id);
  await page
    .getByRole("textbox", { name: "Ta demande à Nora", exact: true })
    .fill("Premier message sauvegardé");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.locator(".bubble.nora")).toBeVisible();
  await page.goto(origin + "/conversations");
  await expect(page.locator(".conversation-entry")).toHaveCount(1);
  expect(missions[0].sessionId).toBe(id);
  await page
    .locator('[data-action="conversation-delete"][data-session="' + id + '"]')
    .click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 768 ? 568 : 900 });
    await expect(
      page.getByRole("button", { name: "Mettre à la corbeille", exact: true }),
    ).toBeVisible();
    expect(
      await page
        .locator("#settings")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: folder + "/confirm-" + width + ".png" });
  }
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  expect(calls.filter((c) => c.method === "DELETE")).toHaveLength(0);
  await expect(page.locator(".conversation-entry")).toHaveCount(1);
  report.checks.firstMessageCreatesOneVisibleConversationAndCancelIsSafe = true;
  await page
    .locator('[data-action="conversation-delete"][data-session="' + id + '"]')
    .click();
  conflict = true;
  await page
    .getByRole("button", { name: "Mettre à la corbeille", exact: true })
    .click();
  await expect(page.locator('#settings [role="alert"]')).toContainText(
    "Termine",
  );
  conflict = false;
  lose = true;
  await page
    .getByRole("button", { name: "Mettre à la corbeille", exact: true })
    .click();
  await expect(page.locator("#settings")).not.toBeVisible();
  await expect(page.locator(".conversation-entry")).toHaveCount(0);
  await page.getByRole("button", { name: "Corbeille", exact: true }).click();
  await expect(page).toHaveURL(/corbeille=true/);
  await expect(
    page.getByRole("button", { name: "Restaurer", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(page.locator(".conversation-entry")).toHaveCount(0);
  await page.goForward();
  await expect(
    page.getByRole("button", { name: "Restaurer", exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.screenshot({ path: folder + "/trash-320.png" });
  await page.getByRole("button", { name: "Restaurer", exact: true }).click();
  await expect(page.getByText("Corbeille vide", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Actives", exact: true }).click();
  await expect(page.locator(".conversation-entry")).toHaveCount(1);
  await page.getByRole("button", { name: "Archives", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Archives", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".conversation-entry")).toHaveCount(0);
  await page.getByRole("button", { name: "Actives", exact: true }).click();
  await expect(page.locator(".conversation-entry")).toHaveCount(1);
  await expect(page.locator("#conversation-toolbar")).toBeVisible();
  expect(missions).toHaveLength(1);
  report.checks.deleteConflictLostResponseTrashHistoryAndRestore = true;
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
