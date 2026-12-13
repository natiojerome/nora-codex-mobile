import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const unified = process.argv.includes("--unified");
const dist = path.resolve("apps/web/dist"),
  folder = unified
    ? "output/playwright/mcp-bulk-unified"
    : "output/playwright/mcp-bulk-remote";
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
  b = {
    id: randomUUID(),
    email: "profil-secondaire-avec-une-adresse-longue@exemple.test",
  };
let active = a,
  fail = false,
  writes = 0;
const enabled = new Map([
  [a.id, new Set(["projects", "memory", "conversations", "vault"])],
  [b.id, new Set(["projects", "memory", "conversations", "vault"])],
]);
const policy = { projectTools: false, memoryTools: false };
const versions = new Map();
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
  if (p === "/ui/mcp/local")
    return send({ format: 1, discovery: "build-tools-list", items: [] });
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
  if (p === "/ui/data/status" && unified)
    return send(await current().dataStatus());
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
  if (p === "/ui/mcp/policy" && unified)
    return send(
      req.method() === "POST"
        ? await current().saveModelPolicy(
            req.postDataJSON().projectTools,
            req.postDataJSON().memoryTools,
          )
        : await current().modelPolicy(),
    );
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
    else {
      enabled.get(active.id).add(name);
      versions.set(active.id + name, (versions.get(active.id + name) ?? 0) + 1);
    }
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
f.many = !unified;
const auth = new BrowserAuth(path.join(f.folder, "browser"));
await auth.init();
const cookie = auth.cookie(await auth.issue(a.id)),
  managers = new Map();
const current = () => {
  let m = managers.get(active.id);
  if (!m) {
    const selected = active.id;
    m = unified
      ? f.managed(
          async () =>
            ["projects", "conversations", "memory", "vault"].map((service) => ({
              service,
              url: "https://mcp.example.test/" + service,
              credential: enabled.get(selected).has(service)
                ? {
                    url: "https://mcp.example.test/" + service,
                    token:
                      "private-" +
                      selected +
                      "-" +
                      service +
                      "-" +
                      (versions.get(selected + service) ?? 0),
                  }
                : null,
              legacyReads:
                selected === a.id && service === "projects"
                  ? ["projects_search", "projects_overview"]
                  : [],
            })),
          selected,
        )
      : f.manager(selected);
    managers.set(active.id, m);
  }
  return m;
};
const cookies = new Map([
  [a.id, cookie],
  [b.id, auth.cookie(await auth.issue(b.id))],
]);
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
  creates = 0,
  detailDelay = unified ? 250 : 0;
await page.route("**/ui/tools", (r) =>
  r.fulfill({
    json: {
      items: unified
        ? noraTools.filter((t) => t.origin === "local")
        : noraTools,
    },
  }),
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
  if (
    detailDelay &&
    req.method() === "GET" &&
    /^\/ui\/mcp\/connections\/[^/]+$/.test(url.pathname)
  )
    await new Promise((resolve) => setTimeout(resolve, detailDelay));
  const result = await gateway.inject({
    method: req.method(),
    url: url.pathname + url.search,
    headers: {
      cookie: cookies.get(active.id),
      origin: "https://nora.test",
      "x-nora-account": active.id,
    },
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
  if (unified) {
    await mkdir(folder, { recursive: true });
    await page.goto(origin + "/connexions");
    await expect(
      page.locator(".connection-service [data-action=mcp-open]"),
    ).toHaveCount(4);
    await expect(page.locator(".connection-permission")).toHaveCount(0);
    await expect(
      page.locator(".remote-mcp-section [data-action=mcp-open]"),
    ).toHaveCount(4);
    await expect(page.locator(".mcp-required")).toHaveCount(3);
    const filterButton = (name) =>
      page.getByRole("button", { name, exact: true });
    const search = page.getByRole("searchbox", {
      name: "Rechercher un serveur MCP",
      exact: true,
    });
    await expect(page.locator(".connection-services")).toHaveCount(1);
    await expect(
      page.locator(
        ".mcp-group-title,.mcp-group-description,.mcp-service-description",
      ),
    ).toHaveCount(0);
    await filterButton("Essentiels").click();
    await expect(filterButton("Essentiels")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator(".connection-service")).toHaveCount(3);
    await search.fill("memoire");
    await expect(search).toBeFocused();
    await expect(page.locator(".connection-service")).toHaveCount(1);
    await expect(page.locator("[data-service=memory]")).toBeVisible();
    await filterButton("Facultatifs").click();
    await expect(search).toHaveValue("memoire");
    await expect(page.locator(".connection-service")).toHaveCount(0);
    await expect(page.locator("#mcp-results")).toContainText(
      "Aucun serveur dans cette sélection",
    );
    await search.fill("");
    await expect(page.locator("[data-service=vault]")).toBeVisible();
    await page
      .getByRole("button", { name: "Actualiser les serveurs MCP", exact: true })
      .click();
    await expect(filterButton("Facultatifs")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.locator(".connection-service")).toHaveCount(1);
    await filterButton("Tous").click();
    await search.fill("mcp.example.test/memory");
    await expect(page.locator(".connection-service")).toHaveCount(1);
    await search.fill("");
    await search.pressSequentially("pro");
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("pro");
    await expect(page.locator(".connection-service")).toHaveCount(1);
    await page
      .locator(".capability-navigation")
      .getByRole("link", { name: "Outils", exact: true })
      .click();
    await page
      .locator(".capability-navigation")
      .getByRole("link", { name: "MCP", exact: true })
      .click();
    await expect(search).toHaveValue("pro");
    await expect(page.locator(".connection-service")).toHaveCount(1);
    await search.fill("");
    await expect(page.locator(".connection-service")).toHaveCount(4);
    report.checks.localCombinedFiltersSearchFocusAndNavigation = true;

    await page
      .locator("[data-service=projects] [data-action=mcp-open]")
      .focus();
    await page
      .locator("[data-service=projects] [data-action=mcp-open]")
      .press("Enter");
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await expect(page.locator(".mcp-tool-choice")).toHaveCount(3);
    await expect(page.locator(".mcp-tool-choice input:checked")).toHaveCount(2);
    const selectAll = page.locator("[data-action=mcp-tools-all]");
    const selectNone = page.locator("[data-action=mcp-tools-none]");
    await selectAll.click();
    await expect(page.locator(".mcp-tool-choice input:checked")).toHaveCount(3);
    await expect(selectAll).toBeDisabled();
    await page.locator("input[name=grant][value=projects_create]").uncheck();
    await expect(selectAll).toBeEnabled();
    await selectAll.click();
    await selectNone.click();
    await expect(page.locator(".mcp-tool-choice input:checked")).toHaveCount(0);
    await expect(selectNone).toBeDisabled();
    expect(
      (await current().list()).items.find(
        (i) => i.managedService === "projects",
      ).allowedTools,
    ).toBe(2);
    await page.keyboard.press("Escape");
    await page
      .locator("[data-service=projects] [data-action=mcp-open]")
      .click();
    await expect(page.locator(".mcp-tool-choice input:checked")).toHaveCount(2);
    await selectAll.click();
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    expect(
      (await current().list()).items.find(
        (i) => i.managedService === "projects",
      ).allowedTools,
    ).toBe(3);
    await selectNone.click();
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    expect(
      (await current().list()).items.find(
        (i) => i.managedService === "projects",
      ).allowedTools,
    ).toBe(0);
    await page.locator("input[name=grant][value=projects_search]").check();
    await page.locator("input[name=grant][value=projects_overview]").check();
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    report.checks.bulkSaveClearCancelAndIndividualSelection = true;

    await page.locator(".mcp-configuration summary").click();
    await expect(
      page.locator("#remote-mcp-form input[name=name]"),
    ).toBeDisabled();
    await expect(
      page.locator("#remote-mcp-form select[name=auth]"),
    ).toBeDisabled();
    await expect(
      page.locator("#remote-mcp-form input[name=token]"),
    ).toHaveCount(0);
    await expect(page.locator("[data-action=mcp-delete]")).toHaveCount(0);
    await expect(page.locator("input[name=enabled]")).toBeDisabled();
    await page.locator(".mcp-configuration summary").click();
    await page.locator("input[name=grant][value=projects_search]").uncheck();
    await page.locator("input[name=grant][value=projects_overview]").uncheck();
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    expect(
      (await current().catalog({ projectId: null, policy: "read-only" }))
        .length,
    ).toBe(0);
    expect((await current().dataCall("projects_search", {})).ok).toBe(true);
    await page.locator("input[name=grant][value=projects_create]").check();
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    expect(
      (await current().catalog({ projectId: null, policy: "workspace-write" }))
        .length,
    ).toBe(1);
    expect(
      (await current().catalog({ projectId: null, policy: "read-only" }))
        .length,
    ).toBe(0);
    report.checks.sameOverlayAndHistoricalReadMigration = true;
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.locator(".mcp-selection-actions").scrollIntoViewIfNeeded();
      await page.screenshot({
        path: folder + "/managed-" + width + ".png",
        fullPage: true,
      });
    }
    await page.keyboard.press("Escape");
    await page
      .locator(".capability-navigation")
      .getByRole("link", { name: "Outils", exact: true })
      .click();
    await page.locator("#tool-search").fill("projects_create");
    await expect(page.locator(".capability-row")).toHaveCount(1);
    await expect(page.locator(".capability-row")).toContainText(
      "Nora · action",
    );
    await page.locator("#tool-search").fill("projects_search");
    await expect(page.locator(".capability-row")).toHaveCount(1);
    await expect(page.locator(".capability-row")).toContainText("Non autorisé");
    report.checks.inventoryNoDuplicatesAndActionPolicy = true;
    await page
      .locator(".capability-navigation")
      .getByRole("link", { name: "MCP", exact: true })
      .click();
    await page
      .locator("[data-service=projects] [data-action=mcp-open]")
      .click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await expect(page.locator("#mcp-tool-search")).toBeVisible();
    await page
      .getByRole("button", { name: "Gérer l’accès du compte", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Remplacer la clé", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Remplacer la clé", exact: true })
      .click();
    await page.locator("#connection-form input[name=password]").fill("wrong");
    fail = true;
    await page.locator("button[form=connection-form]").click();
    await expect(page.locator("#settings [role=alert]")).toBeVisible();
    await expect(
      page.locator("#connection-form input[name=password]"),
    ).toHaveValue("");
    expect(enabled.get(a.id).has("projects")).toBe(true);
    fail = false;
    await page
      .locator("#connection-form input[name=password]")
      .fill("fixture-password");
    await page.locator("button[form=connection-form]").click();
    await expect(
      page.locator("[data-service=projects] [data-action=mcp-open]"),
    ).toHaveAttribute("aria-label", "Gérer Projets");
    await expect(
      page.locator("[data-service=projects] .mcp-service-facts"),
    ).toContainText("0/3 outils");
    await expect(page.locator(".connection-profile")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Changer de profil", exact: true }),
    ).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 700 });
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(
      page
        .locator("#navigation-menu")
        .getByRole("link", { name: "MCP", exact: true }),
    ).toBeVisible();
    await expect(
      page
        .locator("#navigation-menu")
        .getByRole("link", { name: "Connexions", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Fermer le menu", exact: true })
      .click();
    report.checks.accountInSettingsAndConsistentMcpNavigation = true;
    await page
      .locator("[data-service=projects] [data-action=mcp-open]")
      .click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await expect(page.locator("input[name=enabled]")).toBeChecked();
    await expect(page.locator("input[name=enabled]")).toBeDisabled();
    await page
      .getByRole("button", { name: "Gérer l’accès du compte", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Déconnecter", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByText("Service essentiel à Nora : la connexion reste active."),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await page.locator("[data-service=vault] [data-action=mcp-open]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await expect(page.locator("input[name=enabled]")).toBeEnabled();
    await page.locator("input[name=enabled]").uncheck();
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await page.keyboard.press("Escape");
    await expect(
      page.locator("[data-service=vault] .connection-service-heading .badge"),
    ).toHaveText("Suspendu");
    await page.locator("[data-service=vault] [data-action=mcp-open]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await page.locator("input[name=enabled]").check();
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await expect(
      page.locator("[data-service=vault] .connection-service-heading .badge"),
    ).toHaveText("Connecté");
    await page
      .getByRole("button", { name: "Gérer l’accès du compte", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Déconnecter", exact: true })
      .click();
    const beforeCancel = writes;
    await page.getByRole("button", { name: "Annuler", exact: true }).click();
    expect(writes).toBe(beforeCancel);
    await page.locator("[data-service=vault] [data-action=mcp-open]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await page
      .getByRole("button", { name: "Gérer l’accès du compte", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Déconnecter", exact: true })
      .click();
    await page.locator("button[form=connection-form]").click();
    await expect(
      page.locator("[data-service=vault] [data-action=connection-manage]"),
    ).toBeVisible();
    await page
      .locator("[data-service=vault] [data-action=connection-manage]")
      .click();
    await page
      .locator("#connection-form input[name=password]")
      .fill("fixture-password");
    await page.locator("button[form=connection-form]").click();
    await expect(
      page.locator("[data-service=vault] .connection-service-heading .badge"),
    ).toHaveText("Connecté");
    await expect(page.locator(".mcp-required")).toHaveCount(3);
    report.checks.accountRotationDisconnectReconnectNoGrantResurrection = true;
    await page.goto(origin + "/reglages");
    await page
      .getByRole("button", { name: "Changer de profil", exact: true })
      .click();
    await page
      .locator("[data-action=connection-pick-profile]")
      .filter({ hasText: b.email })
      .click();
    await page
      .locator("#connection-form input[name=password]")
      .fill("wrong-password");
    await page.locator("button[form=connection-form]").click();
    await expect(page.locator("#settings [role=alert]")).toContainText(
      "incorrect",
    );
    await expect(page.locator(".connection-profile")).toContainText(a.email);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.locator("#settings [role=alert]").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: folder + "/profile-error-320.png",
      fullPage: true,
    });

    await page
      .locator("#connection-form input[name=password]")
      .fill("fixture-password");
    await page.locator("button[form=connection-form]").click();
    await expect(page).toHaveURL(origin + "/reglages");
    await expect(page.locator(".connection-profile")).toContainText(b.email);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: folder + "/account-" + width + ".png",
        fullPage: true,
      });
    }

    await page.goto(origin + "/connexions");
    await expect(page.locator(".connection-profile")).toHaveCount(0);
    await expect(
      page.locator("[data-service=projects] [data-action=mcp-open]"),
    ).toHaveAttribute("aria-label", "Gérer Projets");
    await page.goto(origin + "/reglages");
    await page
      .getByRole("button", { name: "Changer de profil", exact: true })
      .click();
    await page
      .locator("[data-action=connection-pick-profile]")
      .filter({ hasText: a.email })
      .click();
    await page
      .locator("#connection-form input[name=password]")
      .fill("fixture-password");
    await page.locator("button[form=connection-form]").click();
    await expect(page).toHaveURL(origin + "/reglages");
    await expect(page.locator(".connection-profile")).toContainText(a.email);
    await page.goto(origin + "/connexions");
    await expect(
      page.locator("[data-service=projects] .mcp-service-facts"),
    ).toContainText("0/3 outils");
    await expect(page.locator(".connection-profile")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Changer de profil", exact: true }),
    ).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 700 });
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await expect(
      page
        .locator("#navigation-menu")
        .getByRole("link", { name: "MCP", exact: true }),
    ).toBeVisible();
    await expect(
      page
        .locator("#navigation-menu")
        .getByRole("link", { name: "Connexions", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Fermer le menu", exact: true })
      .click();
    report.checks.accountInSettingsAndConsistentMcpNavigation = true;
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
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
    report.checks.cancelNoWriteAndFailedRenewalPreservesAccess = true;
    report.checks.separateProfiles = true;
    expect(f.writes).toBe(0);
    expect(report.errors).toEqual([]);
    report.realMcpProtocol = true;
    report.passed = true;
  } else {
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
      .fill(
        "Notes, documents et archives de tous mes projets professionnels et personnels",
      );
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
    await page.locator("[data-action=mcp-tools-all]").click();
    await expect(page.locator(".mcp-tool-choice input:checked")).toHaveCount(
      60,
    );
    await expect(page.locator(".mcp-grant-count")).toContainText(
      "123 autorisé(s)",
    );
    expect((await current().list()).items[0].allowedTools).toBe(0);

    expect((await current().list()).items).toHaveLength(1);
    expect(
      await current().catalog({ projectId: null, policy: "yolo" }),
    ).toHaveLength(0);
    await page.locator("[data-action=mcp-more-tools]").click();
    await expect(page.locator(".mcp-tool-choice")).toHaveCount(120);
    await page.locator("[data-action=mcp-more-tools]").click();
    await expect(page.locator(".mcp-tool-choice")).toHaveCount(123);
    await expect(page.locator(".mcp-tool-choice input:checked")).toHaveCount(
      123,
    );
    await page.locator("#mcp-tool-search").fill("extra_read_119");
    await page
      .getByRole("button", { name: "Décocher les résultats", exact: true })
      .click();
    await expect(page.locator(".mcp-tool-choice input:checked")).toHaveCount(0);
    await expect(page.locator(".mcp-grant-count")).toContainText(
      "122 autorisé(s)",
    );
    await page.setViewportSize({ width: 320, height: 668 });
    await page.locator(".mcp-selection-actions").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: folder + "/filtered-bulk-320.png",
      fullPage: true,
    });
    await page
      .getByRole("button", { name: "Cocher les résultats", exact: true })
      .click();
    await expect(page.locator(".mcp-grant-count")).toContainText(
      "123 autorisé(s)",
    );
    await page.locator("#mcp-tool-search").fill("aucun_outil_fixture");
    await expect(page.locator("[data-action=mcp-tools-all]")).toBeDisabled();
    await expect(page.locator("[data-action=mcp-tools-none]")).toBeDisabled();
    await page.locator("#mcp-tool-search").fill("");
    await page.locator("[data-action=mcp-tools-none]").click();
    await expect(page.locator(".mcp-grant-count")).toContainText(
      "0 autorisé(s)",
    );
    // Restore full pagination for the existing scroll/search assertions.
    await page.locator("[data-action=mcp-more-tools]").click();
    await page.locator("[data-action=mcp-more-tools]").click();
    report.checks.bulkIncludesUnrenderedPagesAndPreservesUnfilteredChoices = true;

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
      "1/123 outils",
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
    await page.keyboard.press("Escape");
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await expect(
        page.locator(".connection-service .mcp-endpoint"),
      ).toHaveCount(0);
      const heading = page.locator(".mcp-card-name");
      await expect(heading).toContainText("professionnels et personnels");
      expect(
        await heading.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBe(true);
      await page.screenshot({
        path: folder + "/overview-long-" + width + ".png",
        fullPage: true,
      });
    }
    await page.locator(".remote-mcp-section [data-action=mcp-open]").click();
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
    detailDelay = 250;
    await page.locator(".remote-mcp-section [data-action=mcp-open]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await expect(page.locator("#mcp-tool-search")).toBeVisible();
    const activeConnection = page.locator(
      "#remote-mcp-form input[name=enabled]",
    );
    // The toolbar exists while detail is still loading. Wait for the persisted
    // suspended state, otherwise check() can accept the temporary checked value.
    await expect(activeConnection).toBeEnabled();
    await expect(activeConnection).not.toBeChecked();
    detailDelay = 0;
    await activeConnection.check();
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(page.locator(".remote-mcp-section")).toContainText("Connecté");
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await page.locator(".mcp-configuration summary").click();
    await page
      .locator("#remote-mcp-form input[name=token]")
      .fill("fixture-bearer-secret");
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(page.locator(".remote-mcp-section")).toContainText(
      "0/123 outils",
    );
    expect(
      await current().catalog({ projectId: project.id, policy: "yolo" }),
    ).toHaveLength(0);
    await page.locator("[data-action=mcp-reconnect]").click();
    await expect(page.locator(".remote-mcp-section")).toContainText(
      "Connexion prête · aucun outil autorisé",
    );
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
      .getByRole("link", { name: "MCP", exact: true })
      .click();
    await page.locator(".remote-mcp-section [data-action=mcp-open]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await expect(page.locator("#mcp-tool-search")).toBeVisible();
    await page.locator("[data-action=mcp-delete]").click();
    await page.keyboard.press("Escape");
    expect((await current().list()).items).toHaveLength(1);
    await page.locator(".remote-mcp-section [data-action=mcp-open]").click();
    await expect(page.locator("button[form=remote-mcp-form]")).toBeEnabled();
    await expect(page.locator("#mcp-tool-search")).toBeVisible();
    await page.locator("[data-action=mcp-delete]").click();
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(
      page.locator(".remote-mcp-section [data-action=mcp-open]"),
    ).toHaveCount(0);
    expect((await current().list()).items).toHaveLength(0);
    report.checks.cancelAndDeleteWithoutAffectingBuiltins = true;
    await expect(
      page.locator(".app-header [data-action=mcp-list-refresh]"),
    ).toHaveCount(1);
    await page
      .locator("#mcp-server-search")
      .fill("aucun serveur correspondant");
    await expect(page.locator(".page-refresh")).toHaveCount(1);
    await expect(
      page.locator(".content [data-action=mcp-list-refresh]"),
    ).toHaveCount(0);
    await page.locator("#mcp-server-search").fill("");
    await expect(page.locator(".page-refresh")).toHaveCount(1);
    report.checks.headerRefreshRemainsUniqueAfterLocalFiltering = true;

    offline = true;
    await page.locator("[data-action=mcp-list-refresh]").click();
    await expect(
      page.locator(".remote-mcp-section [role=alert]"),
    ).toBeVisible();
    offline = false;
    await page.locator("[data-action=mcp-list-refresh]").click();
    await page
      .getByRole("button", { name: "Ajouter un serveur MCP", exact: true })
      .click();
    await page
      .locator("#remote-mcp-form input[name=name]")
      .fill("URL invalide");
    await page
      .locator("#remote-mcp-form input[name=url]")
      .fill("http://127.0.0.1/private");
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(page.locator("#settings [role=alert]")).toContainText(
      "Vérifie",
    );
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
    await page
      .locator("#remote-mcp-form input[name=name]")
      .fill("Mon brouillon");
    let existing = (await current().list()).items[0];
    await current().edit(existing.id, {
      expectedVersion: existing.version,
      name: "Nom enregistré ailleurs",
    });
    await page.locator("button[form=remote-mcp-form]").click();
    await expect(page.locator("#settings [role=alert]")).toContainText(
      "changé",
    );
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
  }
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
