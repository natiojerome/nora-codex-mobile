import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { randomUUID } from "node:crypto";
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
const missions = [],
  puts = [],
  posts = [],
  updates = [];
let profile = {
    provider: "chatgpt",
    model: "small",
    effort: "low",
    name: "Jérôme",
    timezone: "UTC",
  },
  defaultWrites = 0,
  failRename = false;
const sessions = sessionFixture(missions, () => ({
  provider: profile.provider,
  model: profile.model,
  effort: profile.effort,
}));
const report = {
  at: new Date().toISOString(),
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
function engine() {
  return {
    ready: true,
    required: false,
    available: true,
    profile,
    providers: [
      { id: "chatgpt", name: "ChatGPT", connected: true, configured: true },
      {
        id: "openai-api",
        name: "OpenAI API",
        connected: false,
        configured: false,
      },
      {
        id: "openrouter",
        name: "OpenRouter",
        connected: false,
        configured: false,
      },
    ],
    login: null,
  };
}
async function backend(r) {
  const request = r.request(),
    u = new URL(request.url()),
    p = u.pathname,
    method = request.method();
  if (p.startsWith("/ui/sessions/") && method === "PUT") puts.push(p);
  if (p.startsWith("/ui/sessions/") && method === "PATCH")
    updates.push(request.postDataJSON());
  if (
    p.startsWith("/ui/sessions/") &&
    method === "PATCH" &&
    request.postDataJSON()?.title &&
    failRename
  )
    return r.fulfill({
      status: 503,
      json: { error: { code: "TEMPORARILY_UNAVAILABLE" } },
    });
  if (await sessions(r)) return;
  const send = (body, status = 200) => r.fulfill({ status, json: body });
  if (p === "/ui/session")
    return send({
      authenticated: true,
      accountRequired: true,
      configured: true,
      account: {
        id: "10000000-0000-4000-8000-000000000001",
        email: "fixture@example.test",
      },
    });
  if (p === "/ui/engine") return send(engine());
  if (p === "/ui/engine/models")
    return send(
      ["small", "large", "medium"].map((id) => ({
        id,
        name: id,
        efforts: ["low", "high"],
        defaultEffort: "low",
        isDefault: id === "small",
      })),
    );
  if (p === "/ui/engine/save") {
    defaultWrites++;
    profile = { ...profile, ...request.postDataJSON() };
    return send(engine());
  }
  if (p === "/ui/engine/key")
    return send({ error: { code: "INVALID_KEY" } }, 503);
  if (p === "/ui/capabilities")
    return send({ version: 1, engine: { name: "codex" } });
  if (p === "/ui/data/status")
    return send({
      services: [
        { id: "projects", configured: true, connected: true, tools: 2 },
        { id: "memory", configured: true, connected: true, tools: 0 },
      ],
    });
  if (p === "/ui/memories") return send({ items: [], nextCursor: null });
  if (p === "/ui/mcp/policy") return send({ projectTools: false });
  if (p === "/ui/projects")
    return send({
      items: [
        {
          id: "20000000-0000-4000-8000-000000000001",
          name: "Nora mobile",
          objective: "Piloter les projets avec Nora",
          nextAction: "Valider le composeur",
          description: "Une assistante mobile",
          status: "active",
          version: 1,
          updatedAt: "2026-11-28T10:00:00Z",
        },
      ],
      nextCursor: null,
    });
  if (p.startsWith("/ui/projects/"))
    return send({
      project: {
        id: "20000000-0000-4000-8000-000000000001",
        name: "Nora mobile",
        objective: "Piloter les projets avec Nora",
        nextAction: "Valider le composeur",
        description: "Une assistante mobile",
        status: "active",
        version: 1,
        updatedAt: "2026-11-28T10:00:00Z",
      },
      items: [],
      statistics: [],
      nextCursor: null,
    });
  if (p === "/ui/missions" && method === "GET")
    return send({
      items: u.searchParams.has("sessionId")
        ? missions.filter(
            (m) => m.sessionId === u.searchParams.get("sessionId"),
          )
        : missions,
      nextAfter: null,
    });
  if (p === "/ui/missions" && method === "POST") {
    const input = request.postDataJSON();
    posts.push(input);
    const m = {
      ...input,
      id: randomUUID(),
      sessionId: input.sessionId,
      status: "succeeded",
      result: "Réponse de test " + posts.length,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      cancelRequested: false,
    };
    missions.push(m);
    return send(m, 201);
  }
  const resource = /^\/ui\/missions\/([0-9a-f-]{36})(\/reconcile)?$/.exec(p);
  if (resource) {
    const mission = missions.find((m) => m.id === resource[1]);
    if (resource[2]) {
      mission.status = "cancelled";
      mission.version++;
      return send(mission);
    }
    return send(mission);
  }
  if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
  return send({ error: { code: "NOT_FOUND" } }, 404);
}
const folder = "qualification/ui/onde-product";
const session = "10000000-0000-4000-8000-000000000001";
missions.push({
  id: "30000000-0000-4000-8000-000000000001",
  sessionId: session,
  prompt: "Fais le point sur mon projet.",
  displayPrompt: "Fais le point sur mon projet.",
  status: "succeeded",
  result:
    "Le composeur est prêt. Les prompts rapides ajoutent leur contenu au brouillon ; tu gardes la main sur l’envoi.",
  createdAt: "2026-11-28T10:12:00Z",
  updatedAt: "2026-11-28T10:12:02Z",
  engine: { provider: "chatgpt", model: "small", effort: "low" },
  cancelRequested: false,
});
await mkdir(folder, { recursive: true });
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await ctx.route("**/ui/**", backend);
  await ctx.addInitScript(
    ({ session }) => {
      localStorage.setItem(
        "nora-station-v1:prompts",
        JSON.stringify([
          {
            id: "40000000-0000-4000-8000-000000000001",
            name: "Faire le point",
            body: "Fais le point : avancement, blocages et prochaine action.",
            usage: "insert",
            scope: "personal",
            active: false,
            updatedAt: "2026-11-28",
          },
          {
            id: "40000000-0000-4000-8000-000000000002",
            name: "Prompt privé du fil",
            body: "Contenu limité à ce fil.",
            usage: "insert",
            scope: "conversation",
            sessionId: session,
            active: false,
            updatedAt: "2026-11-28",
          },
          {
            id: "40000000-0000-4000-8000-000000000003",
            name: "Autre conversation",
            body: "Ne doit pas apparaître.",
            usage: "insert",
            scope: "conversation",
            sessionId: "50000000-0000-4000-8000-000000000001",
            active: false,
            updatedAt: "2026-11-28",
          },
        ]),
      );
    },
    { session },
  );
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") report.errors.push(m.text());
  });
  await page.goto(origin + "/#/S021?session=" + session);
  await expect(page.locator(".bubble.nora")).toBeVisible();
  const widths = [
    [320, 568],
    [360, 640],
    [390, 844],
    [768, 1024],
    [1440, 900],
    [390, 500],
  ];
  report.geometry = [];
  for (const [width, height] of widths) {
    await page.setViewportSize({ width, height });
    await page.locator("#prompt").fill("");
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await page.locator(".content").evaluate((el) => (el.scrollTop = 0));
    const geometry = await page.evaluate(() => {
      const rect = (s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        return {
          x: r.x,
          y: r.y,
          w: r.width,
          h: r.height,
          right: r.right,
          bottom: r.bottom,
        };
      };
      return {
        head: rect(".app-head"),
        header: rect(".app-header"),
        css: [".app-head", ".app-header", ".topbar"].map((s) => {
          const el = document.querySelector(s),
            c = getComputedStyle(el);
          return {
            s,
            border: c.borderLeftWidth,
            margin: c.margin,
            padding: c.padding,
            width: c.width,
            html: el.className,
          };
        }),
        title: rect(".title"),
        body: rect(".message-body"),
        author: rect(".message-head"),
        bubble: rect(".bubble"),
        footer: rect(".footer"),
        input: rect("#prompt"),
        field: rect(".compose-input"),
        toolbar: rect(".composer-toolbar"),
        mic: rect(".voice-button"),
      };
    });
    expect(geometry.title.x).toBe(geometry.body.x);
    expect(geometry.author.x).toBe(geometry.body.x);
    expect(geometry.head.x).toBe(geometry.bubble.x);
    expect(geometry.footer.x).toBe(geometry.bubble.x);
    expect(geometry.input.w).toBe(geometry.footer.w - 18);
    expect(geometry.input.h).toBe(48);
    expect(geometry.toolbar.y).toBeGreaterThanOrEqual(geometry.input.bottom);
    expect(geometry.footer.bottom).toBeLessThanOrEqual(height - 15);
    expect(await page.locator(".compose-input button").count()).toBe(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: folder + "/conversation-" + width + "x" + height + ".png",
    });
    await page.locator("#prompt").fill("Ligne\n".repeat(20));
    expect((await page.locator("#prompt").boundingBox()).height).toBe(160);
    await page.locator("#prompt").fill("À conserver");
    expect((await page.locator("#prompt").boundingBox()).height).toBe(48);
    await page
      .getByRole("button", { name: "Prompts rapides", exact: true })
      .click();
    await expect(page.locator(".quick-prompt")).toHaveCount(2);
    await page.locator("#quick-prompt-search").fill("point");
    await expect(page.locator(".quick-prompt:visible")).toHaveCount(1);
    await page.locator(".quick-prompt:visible").click();
    await expect(page.locator("#prompt")).toHaveValue(
      "À conserver\n\nFais le point : avancement, blocages et prochaine action.",
    );
    expect(posts.length).toBe(0);
    if (width < 1100) {
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      await expect(page.locator("#navigation-menu")).toBeVisible();
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Tab");
        expect(
          await page
            .locator("#navigation-menu")
            .evaluate((el) => el.contains(document.activeElement)),
        ).toBe(true);
      }
      if (width === 390 && height === 844)
        await page.screenshot({ path: folder + "/menu-390.png" });
      await page.keyboard.press("Escape");
      await expect(page.locator(".menu-trigger")).toBeFocused();
      await expect(page.locator("#prompt")).toHaveValue(/À conserver/);
    } else {
      await expect(page.locator(".desktop-sidebar")).toBeVisible();
      await expect(page.locator(".desktop-context")).toBeVisible();
    }
    report.geometry.push({ width, height, ...geometry });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Prompts rapides", exact: true })
    .click();
  await page.screenshot({ path: folder + "/quick-prompts-390.png" });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Joindre un fichier texte" }).click();
  await expect(page.locator("#settings")).toContainText("Pièces jointes");
  expect(sessionInUrl(page.url())).toBe(session);
  await page.screenshot({ path: folder + "/attachments-390.png" });
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page).toHaveURL(new RegExp("/conversations/" + session));
  await page
    .getByRole("button", { name: "Modèle de cette conversation" })
    .click();
  await expect(page.locator("#model-search")).toBeVisible();
  await page.screenshot({ path: folder + "/models-390.png" });
  await page.keyboard.press("Escape");
  const routes = [
    "S003",
    "S007",
    "S009?project=20000000-0000-4000-8000-000000000001",
    "S019",
    "S150",
    "S109",
    "S055",
    "S061",
    "S037",
    "S079",
  ];
  for (const [width, height] of widths) {
    await page.setViewportSize({ width, height });
    for (const route of routes) {
      await page.goto(origin + "/#/" + route);
      await expect(page.locator(".app-head")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator(".content")).toBeVisible();
      if (route.startsWith("S009"))
        await expect(page.locator(".content")).toContainText(
          "Valider le composeur",
        );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const y = (await page.locator(".app-head").boundingBox()).y;
      await page
        .locator(".content")
        .evaluate((el) => (el.scrollTop = el.scrollHeight));
      expect((await page.locator(".app-head").boundingBox()).y).toBe(y);
      if (width === 390 && height === 844) {
        await page.locator(".content").evaluate((el) => (el.scrollTop = 0));
        await page.screenshot({
          path: folder + "/" + route.slice(0, 4) + "-390.png",
        });
      }
    }
  }
  await page.goto(origin + "/#/S003");
  await expect(page.locator("#global-prompt")).toBeVisible();
  await page.locator("#global-prompt").fill("Demande globale");
  await page
    .getByRole("button", { name: "Prompts rapides", exact: true })
    .click();
  await expect(page.locator(".quick-prompt")).toHaveCount(1);
  await page.locator(".quick-prompt").click();
  await expect(page.locator("#global-prompt")).toHaveValue(/Demande globale/);
  expect(posts.length).toBe(0);
  expect(puts.length).toBe(0);
  const auditFolder = "qualification/ui/execution-navigation";
  await mkdir(auditFolder, { recursive: true });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(origin + "/reglages");
  await page.getByRole("button", { name: /Mode d’exécution ·/ }).click();
  await expect(page.locator("#execution-form")).toBeVisible();
  await page.locator('input[name="policy"][value="yolo"]').check();
  await page.screenshot({ path: auditFolder + "/global-mode-320.png" });
  await page.getByRole("button", { name: "Appliquer", exact: true }).click();
  await expect(page.locator("#settings")).not.toBeVisible();
  await expect(page.locator(".page-actions")).toContainText("YOLO");
  await page.goto(origin + "/conversations/" + session);
  await expect(page.locator(".execution-indicator")).toHaveText("YOLO");
  await page.locator("#prompt").fill("Brouillon conservé pendant les réglages");
  await page.locator(".execution-indicator").click();
  await page.locator('input[name="policy"][value="read-only"]').check();
  await page.getByRole("button", { name: "Appliquer", exact: true }).click();
  await expect(page.locator(".execution-indicator")).toHaveText(
    "Lecture seule",
  );
  await page.reload();
  await expect(page.locator(".execution-indicator")).toHaveText(
    "Lecture seule",
  );
  await expect(page.locator("#prompt")).toHaveValue(
    "Brouillon conservé pendant les réglages",
  );
  await page.locator(".execution-indicator").click();
  await page.locator('input[name="policy"][value="inherit"]').check();
  await page.getByRole("button", { name: "Appliquer", exact: true }).click();
  await expect(page.locator(".execution-indicator")).toHaveText("YOLO");
  expect(updates.some((p) => p.policy === null)).toBe(true);
  expect(defaultWrites).toBe(0);
  await page
    .getByRole("button", { name: "Prompts rapides", exact: true })
    .click();
  await page
    .getByRole("link", { name: "Gérer les prompts", exact: true })
    .click();
  await expect(page).toHaveURL(/\/prompts\?conversation=/);
  await expect(
    page.getByRole("button", {
      name: "Revenir à la conversation",
      exact: true,
    }),
  ).toBeVisible();
  await page.screenshot({ path: auditFolder + "/prompts-return-320.png" });
  await page
    .getByRole("link", { name: "Créer un prompt", exact: true })
    .click();
  await expect(page.locator("#prompt-form")).toBeVisible();
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page.locator("#prompt-form")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Revenir à la conversation", exact: true })
    .click();
  await expect(page.locator("#prompt")).toHaveValue(
    "Brouillon conservé pendant les réglages",
  );
  expect(sessionInUrl(page.url())).toBe(session);
  // Direct entry + reload must have a safe contextual fallback, without browser history.
  const direct = await ctx.newPage();
  await direct.goto(origin + "/prompts?conversation=" + session);
  await direct.reload();
  await direct
    .getByRole("button", { name: "Revenir à la conversation", exact: true })
    .click();
  await expect(direct).toHaveURL(new RegExp("/conversations/" + session));
  await direct.close();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 768 ? 568 : 900 });
    for (const path of [
      "/reglages",
      "/prompts?conversation=" + session,
      "/conversations/" + session + "/reglages",
    ]) {
      await page.goto(origin + path);
      await expect(page.locator(".app-head")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (path.endsWith("/reglages") && path.includes("/conversations/")) {
        await expect(page.locator("#settings")).toBeVisible();
        const geometry = await page
          .locator(".overlay-body > :is(.button,.route-row)")
          .evaluateAll((nodes) =>
            nodes.map((n) => {
              const r = n.getBoundingClientRect();
              return {
                x: r.x,
                y: r.y,
                w: r.width,
                h: r.height,
                bottom: r.bottom,
              };
            }),
          );
        for (let i = 1; i < geometry.length; i++) {
          expect(geometry[i].y - geometry[i - 1].bottom).toBeGreaterThanOrEqual(
            11,
          );
          expect(geometry[i].x).toBe(geometry[0].x);
          expect(geometry[i].w).toBe(geometry[0].w);
        }
      }
      if (width === 390 || width === 1440)
        await page.screenshot({
          path:
            auditFolder +
            "/" +
            (path.startsWith("/prompts")
              ? "prompts"
              : path.startsWith("/reglages")
                ? "settings"
                : "conversation-settings") +
            "-" +
            width +
            ".png",
        });
    }
  }
  expect(posts.length).toBe(0);
  expect(puts.length).toBe(0);
  missions[0].status = "needs_reconciliation";
  missions[0].version = 2;
  await page.goto(origin + "/conversations/" + session);
  await page
    .getByRole("button", { name: "Vérifier les actions", exact: true })
    .click();
  await expect(page.locator("#execution-recovery-form")).toBeVisible();
  const noRetry = posts.length;
  await page
    .getByRole("button", { name: "Clore sans relancer", exact: true })
    .click();
  await expect(page.locator("#execution-recovery-form")).toBeVisible();
  await page.locator('input[name="verified"]').check();
  await page
    .getByRole("button", { name: "Clore sans relancer", exact: true })
    .click();
  await expect(page.locator("#execution-recovery-form")).toHaveCount(0);
  expect(missions[0].status).toBe("cancelled");
  expect(posts.length).toBe(noRetry);
  report.checks = {
    uncertainExecutionClosedWithoutAnotherRun: true,
    executionGlobalAndConversationInheritance: true,
    contextualBackAndDirectReload: true,
    alignedOverlayActionsFourFormats: true,
    realProductGeometrySixFormats: true,
    fullWidthAutogrow: true,
    scopedQuickPromptsWithoutNetworkOrSend: true,
    fixedHeaderAndMenuFocus: true,
    attachmentsOverlayAndSessionRetained: true,
    connectedRoutesResponsive: true,
    globalPromptDoesNotCreateConversation: true,
  };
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
console.log(
  JSON.stringify({
    passed: report.passed,
    checks: report.checks,
    errors: report.errors,
  }),
);
