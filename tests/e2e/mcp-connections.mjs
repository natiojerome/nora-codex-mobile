import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "output/playwright/mcp-connections";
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
      mcpConnections: true,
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
const { mcpFixture } = await import("../../dist/tests/fixtures/mcp-server.js");
const { BrowserAuth } =
  await import("../../dist/server/interfaces/http/browser-auth.js");
const { buildBrowser } =
  await import("../../dist/server/interfaces/http/browser.js");
const { noraTools } = await import("../../dist/server/contracts/nora-tools.js");
const f = await mcpFixture();
f.many = true;
const auth = new BrowserAuth(path.join(f.folder, "browser"));
await auth.init();
const cookie = auth.cookie(await auth.issue(a.id)),
  managers = new Map();
const current = () => {
  let m = managers.get(active.id);
  if (!m) {
    m = f.manager(active.id);
    managers.set(active.id, m);
  }
  return m;
};
const project = { id: randomUUID(), name: "Projet Alpha de qualification" };
const gateway = buildBrowser({
  origin: "https://nora.test",
  auth,
  apiToken: "fixture-operator",
  apiOrigin: "http://127.0.0.1:1",
  accounts: {
    state: () => ({
      required: true,
      configured: true,
      server: "https://mcps.example.test",
      account: active,
    }),
    connect: async () => {
      throw Error("unused");
    },
    cancel: () => {},
    start: async () => {
      throw Error("unused");
    },
    poll: async () => {
      throw Error("unused");
    },
  },
  mcpConnections: current,
  remoteData: {
    status: async () => ({ services: [] }),
    call: async (_method, args) => {
      if (args.id !== project.id) throw Error("Foreign project");
      return { project };
    },
  },
});
let offline = false,
  lostCreate = false,
  creates = 0;
await page.route("**/ui/tools", (r) =>
  r.fulfill({ json: { items: noraTools } }),
);
await page.route("**/ui/projects?**", (r) =>
  r.fulfill({ json: { items: [project], nextCursor: null } }),
);
await page.route("**/ui/mcp/connections**", async (route) => {
  const req = route.request(),
    url = new URL(req.url());
  if (offline && req.method() === "GET")
    return route.fulfill({
      status: 503,
      json: { error: { code: "MCP_UNAVAILABLE" } },
    });
  const result = await gateway.inject({
    method: req.method(),
    url: url.pathname + url.search,
    headers: { cookie, origin: "https://nora.test", "x-nora-account": a.id },
    ...(req.postData() ? { payload: req.postDataJSON() } : {}),
  });
  if (req.method() === "POST" && url.pathname === "/ui/mcp/connections") {
    creates++;
    if (lostCreate) {
      lostCreate = false;
      return route.abort();
    }
  }
  return route.fulfill({
    status: result.statusCode,
    headers: {
      "Content-Type": String(
        result.headers["content-type"] ?? "application/json",
      ),
    },
    body: result.body,
  });
});
try {
  await mkdir(folder, { recursive: true });
  await page.goto(origin + "/connexions");
  await expect(
    page.getByRole("button", { name: "Ajouter un serveur MCP", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Ajouter un serveur MCP", exact: true })
    .click();
  await page
    .locator("#remote-mcp-form input[name=name]")
    .fill("Notes distantes");
  await page
    .locator("#remote-mcp-form input[name=url]")
    .fill("https://mcp.example.test/bearer");
  await page
    .locator("#remote-mcp-form select[name=auth]")
    .selectOption("bearer");
  await page
    .locator("#remote-mcp-form input[name=token]")
    .fill("fixture-bearer-secret");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 668 : 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: folder + "/add-" + width + ".png",
      fullPage: true,
    });
  }
  await page.locator("button[form=remote-mcp-form]").click();
  await expect(page.locator("#mcp-tool-search")).toBeVisible();
  await expect(page.locator(".mcp-tool-choice")).toHaveCount(60);
  expect((await current().list()).items).toHaveLength(1);
  expect(
    await current().catalog({ projectId: null, policy: "yolo" }),
  ).toHaveLength(0);
  await page.locator("[data-action=mcp-more-tools]").click();
  await expect(page.locator(".mcp-tool-choice")).toHaveCount(120);
  await page.locator("[data-action=mcp-more-tools]").click();
  await expect(page.locator(".mcp-tool-choice")).toHaveCount(123);
  const before = await page.locator("#mcp-tool-search").boundingBox();
  await page
    .locator("#settings .overlay-body")
    .evaluate((el) => (el.scrollTop = el.scrollHeight));
  expect(
    Math.abs(
      (await page.locator("#mcp-tool-search").boundingBox()).y - before.y,
    ),
  ).toBeLessThan(2);
  await page.locator("#mcp-tool-search").fill("extra_read_119");
  await expect(page.locator(".mcp-tool-choice")).toHaveCount(1);
  await page.locator(".mcp-tool-choice input").check();
  await page.locator("button[form=remote-mcp-form]").click();
  await expect(page.locator(".remote-mcp-section")).toContainText(
    "1/123 outils autorisés",
  );
  expect(
    await current().catalog({ projectId: null, policy: "read-only" }),
  ).toHaveLength(1);
  report.checks.realSdkDiscoveryAndExplicitSelection = true;
  expect(
    await page.evaluate(() =>
      JSON.stringify({ ...localStorage, ...sessionStorage }),
    ),
  ).not.toContain("fixture-bearer-secret");
  await page
    .locator("#remote-mcp-form select[name=scope]")
    .selectOption("projects");
  await page.locator("[data-action=mcp-projects]").click();
  await page.locator("#mcp-project-search").fill("Alpha");
  await expect(page.locator("[name=mcp-project]")).toHaveCount(1);
  await page.locator("[name=mcp-project]").check();
  await page.locator("[data-action=mcp-projects-back]").last().click();
  await page.locator("button[form=remote-mcp-form]").click();
  await expect
    .poll(
      async () =>
        (await current().catalog({ projectId: null, policy: "read-only" }))
          .length,
    )
    .toBe(0);
  expect(
    await current().catalog({ projectId: project.id, policy: "read-only" }),
  ).toHaveLength(1);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 668 : 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: folder + "/manage-" + width + ".png",
      fullPage: true,
    });
  }
  report.checks.searchedProjectScopeAndFourFormats = true;
  await page.locator("#remote-mcp-form input[name=enabled]").uncheck();
  await page.locator("button[form=remote-mcp-form]").click();
  await expect(page.locator(".remote-mcp-section")).toContainText("Suspendu");
  expect(
    await current().catalog({ projectId: project.id, policy: "yolo" }),
  ).toHaveLength(0);
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator(".remote-mcp-section")).toContainText("Suspendu");
  await page.locator(".remote-mcp-section [data-action=mcp-open]").click();
  await expect(page.locator("#mcp-tool-search")).toBeVisible();
  await page.locator("#remote-mcp-form input[name=enabled]").check();
  await page.locator("button[form=remote-mcp-form]").click();
  await page.locator(".mcp-configuration summary").click();
  await page
    .locator("#remote-mcp-form input[name=token]")
    .fill("fixture-bearer-secret");
  await page.locator("button[form=remote-mcp-form]").click();
  await expect(page.locator(".remote-mcp-section")).toContainText(
    "0/123 outils autorisés",
  );
  expect(
    await current().catalog({ projectId: project.id, policy: "yolo" }),
  ).toHaveLength(0);
  await page.locator("[data-action=mcp-reconnect]").click();
  await expect(page.locator(".remote-mcp-section")).toContainText("Vérifié");
  await page.keyboard.press("Escape");
  await page
    .locator(".capability-navigation")
    .getByRole("link", { name: "Outils", exact: true })
    .click();
  await page.locator("#tool-search").fill("extra_read_119");
  await expect(page.locator(".capability-row")).toContainText("Non autorisé");
  report.checks.suspendReloadResumeRotateAndInventory = true;
  await page
    .locator(".capability-navigation")
    .getByRole("link", { name: "Connexions MCP", exact: true })
    .click();
  await page.locator(".remote-mcp-section [data-action=mcp-open]").click();
  await expect(page.locator("#mcp-tool-search")).toBeVisible();
  await page.locator("[data-action=mcp-delete]").click();
  await page.keyboard.press("Escape");
  expect((await current().list()).items).toHaveLength(1);
  await page.locator(".remote-mcp-section [data-action=mcp-open]").click();
  await expect(page.locator("#mcp-tool-search")).toBeVisible();
  await page.locator("[data-action=mcp-delete]").click();
  await page.locator("button[form=remote-mcp-form]").click();
  await expect(
    page.locator(".remote-mcp-section [data-action=mcp-open]"),
  ).toHaveCount(0);
  expect((await current().list()).items).toHaveLength(0);
  report.checks.cancelAndDeleteWithoutAffectingBuiltins = true;
  offline = true;
  await page.locator("[data-action=mcp-list-refresh]").click();
  await expect(page.locator(".remote-mcp-section [role=alert]")).toBeVisible();
  offline = false;
  await page.locator("[data-action=mcp-list-refresh]").click();
  await page
    .getByRole("button", { name: "Ajouter un serveur MCP", exact: true })
    .click();
  await page.locator("#remote-mcp-form input[name=name]").fill("URL invalide");
  await page
    .locator("#remote-mcp-form input[name=url]")
    .fill("http://127.0.0.1/private");
  await page.locator("button[form=remote-mcp-form]").click();
  await expect(page.locator("#settings [role=alert]")).toContainText("Vérifie");
  expect((await current().list()).items).toHaveLength(0);
  report.checks.failureVisibleAndUnsafeUrlRejected = true;

  await page
    .locator("#remote-mcp-form input[name=name]")
    .fill("Réponse perdue");
  await page
    .locator("#remote-mcp-form input[name=url]")
    .fill("https://mcp.example.test/public");
  const beforeLost = creates;
  lostCreate = true;
  await page.locator("button[form=remote-mcp-form]").click();
  await expect(page.locator("#mcp-tool-search")).toBeVisible();
  expect(creates).toBe(beforeLost + 1);
  expect((await current().list()).items).toHaveLength(1);
  report.checks.lostCreationReconciledWithoutRepeatingCredentialWrite = true;
  await page.locator(".mcp-configuration summary").click();
  await page.locator("#remote-mcp-form input[name=name]").fill("Mon brouillon");
  let existing = (await current().list()).items[0];
  await current().edit(existing.id, {
    expectedVersion: existing.version,
    name: "Nom enregistré ailleurs",
  });
  await page.locator("button[form=remote-mcp-form]").click();
  await expect(page.locator("#settings [role=alert]")).toContainText("changé");
  await expect(page.locator("#remote-mcp-form input[name=name]")).toHaveValue(
    "Mon brouillon",
  );
  await page.locator("[data-action=mcp-reread]").click();
  await expect(page.locator("#remote-mcp-form input[name=name]")).toHaveValue(
    "Nom enregistré ailleurs",
  );
  await page.locator("[data-action=mcp-delete]").click();
  await page.locator("button[form=remote-mcp-form]").click();
  await expect(
    page.locator(".remote-mcp-section [data-action=mcp-open]"),
  ).toHaveCount(0);
  report.checks.conflictPreservesDraftUntilExplicitReread = true;

  expect(f.writes).toBe(0);
  expect(report.errors).toEqual([]);
  report.realMcpProtocol = true;
  report.passed = true;
} finally {
  await gateway.close();
  await f.close();
  await browser.close();
  server.close();
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
