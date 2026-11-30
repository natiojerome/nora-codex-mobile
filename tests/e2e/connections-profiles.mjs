import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/connections-profiles";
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
  model: "fixture",
  effort: "low",
  name: "Jérôme",
  timezone: "UTC",
};
const a = { id: owner, email: "alice@example.test" },
  b = { id: randomUUID(), email: "bob@example.test" };
let active = a,
  fail = false,
  writes = 0;
const enabled = new Map([
  [a.id, new Set(["projects", "memory", "conversations", "vault"])],
  [b.id, new Set(["projects", "memory", "conversations", "vault"])],
]);
const policy = { projectTools: false, memoryTools: false };
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
  }),
  page = await context.newPage();
page.on("pageerror", (e) => report.errors.push(e.message));
await context.route("**/ui/**", async (r) => {
  const req = r.request(),
    u = new URL(req.url()),
    p = u.pathname,
    send = (json, status = 200) => r.fulfill({ json, status });
  if (p === "/ui/session")
    return send({
      authenticated: true,
      accountRequired: true,
      configured: true,
      account: active,
      services: [...enabled.get(active.id)],
      profileManagement: true,
      legacyAccountId: a.id,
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
  if (p === "/ui/missions" || p === "/ui/sessions")
    return send({ items: [], nextAfter: null });
  if (p === "/ui/projects") return send({ items: [], nextCursor: null });
  if (p === "/ui/conversations/sync")
    return send({
      automatic: true,
      conversations: 0,
      pending: 0,
      errors: 0,
      bindings: [],
    });
  if (p === "/ui/data/status")
    return send({
      services: ["projects", "memory", "conversations", "vault"].map((id) => ({
        id,
        configured: enabled.get(active.id).has(id),
        connected: enabled.get(active.id).has(id),
        tools: 2,
        toolDetails: [
          {
            name: id + "_search",
            description: "Lecture des données.",
            readOnly: true,
          },
        ],
      })),
    });
  if (p === "/ui/mcp/policy") {
    if (req.method() === "POST") Object.assign(policy, req.postDataJSON());
    return send(policy);
  }
  if (p === "/ui/profiles") return send({ active: active.id, items: [a, b] });
  if (p === "/ui/profiles/connect") {
    const body = req.postDataJSON();
    if (body.password !== "fixture-password")
      return send({ status: "auth_failed" });
    active = body.email === b.email ? b : a;
    return send({ status: "connected" });
  }
  if (/^\/ui\/data\/[^/]+\/(reconnect|disconnect)$/.test(p)) {
    writes++;
    if (fail) return send({ status: "auth_failed" });
    const name = p.split("/")[3];
    if (p.endsWith("/disconnect")) enabled.get(active.id).delete(name);
    else enabled.get(active.id).add(name);
    return send({
      status: p.endsWith("/disconnect") ? "disconnected" : "connected",
    });
  }
  return send({ error: { code: "NOT_FOUND" } }, 404);
});
try {
  await mkdir(folder, { recursive: true });
  await page.goto(origin + "/connexions");
  await expect(page.locator(".connection-profile h2")).toHaveText(a.email);
  await expect(page.locator(".connection-service")).toHaveCount(4);
  await expect(page.locator(".connection-permission")).toHaveCount(2);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 568 : 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: folder + "/connections-" + width + ".png",
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 320, height: 568 });
  const memory = page.locator('.connection-service[data-service="memory"]');
  await memory.getByRole("button", { name: "Gérer l’accès" }).click();
  await expect(page.locator("#settings")).toBeVisible();
  await page.getByRole("button", { name: "Déconnecter", exact: true }).click();
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  expect(writes).toBe(0);
  await memory.getByRole("button", { name: "Gérer l’accès" }).click();
  await page
    .getByRole("button", { name: "Remplacer la clé", exact: true })
    .click();
  await page.locator('#connection-form input[name="password"]').fill("wrong");
  fail = true;
  await page.locator('button[form="connection-form"]').click();
  await expect(page.locator("#settings [role=alert]")).toBeVisible();
  await expect(
    page.locator('#connection-form input[name="password"]'),
  ).toHaveValue("");
  expect(enabled.get(a.id).has("memory")).toBe(true);
  fail = false;
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await memory.getByRole("button", { name: "Gérer l’accès" }).click();
  await page.getByRole("button", { name: "Déconnecter", exact: true }).click();
  await page.locator('button[form="connection-form"]').click();
  await expect(memory.getByText("Déconnecté", { exact: true })).toBeVisible();
  await expect(memory.getByRole("switch")).toBeDisabled();
  await page.reload();
  await expect(memory.getByText("Déconnecté", { exact: true })).toBeVisible();
  await memory
    .getByRole("button", { name: "Reconnecter", exact: true })
    .click();
  await page
    .locator('#connection-form input[name="password"]')
    .fill("fixture-password");
  await page.locator('button[form="connection-form"]').click();
  await expect(memory.getByText("Connecté", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Profils", exact: true }).click();
  await page.getByRole("button", { name: b.email, exact: true }).click();
  await page
    .locator('#connection-form input[name="password"]')
    .fill("fixture-password");
  await page.screenshot({ path: folder + "/profile-modal-320.png" });
  await page.locator('button[form="connection-form"]').click();
  await expect(page.locator(".connection-profile h2")).toHaveText(b.email);
  await page.getByRole("button", { name: "Profils", exact: true }).click();
  await page.getByRole("button", { name: a.email, exact: true }).click();
  await page
    .locator('#connection-form input[name="password"]')
    .fill("fixture-password");
  await page.locator('button[form="connection-form"]').click();
  await expect(page.locator(".connection-profile h2")).toHaveText(a.email);
  report.checks = {
    serviceCardsAndScopedReadControls: true,
    confirmationCancelNoWrite: true,
    failedRenewalPreservesAccessAndClearsPassword: true,
    disconnectReloadReconnect: true,
    profilesABA: true,
    fourFormats: true,
  };
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  server.close();
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
