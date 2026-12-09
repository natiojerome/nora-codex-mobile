import { createHash } from "node:crypto";
import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const dist = path.resolve("apps/web/dist");
const folder = "output/playwright/onboarding-identity";
const live = process.argv.includes("--https");
if (live && !process.argv.includes("--read-only"))
  throw Error("Read-only verification required");
let qa = null,
  qaContext;
if (live) {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  qa = JSON.parse(raw);
  raw = "";
}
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
const origin = live
    ? "https://dev.natio.re"
    : "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  missionWrites: 0,
  errors: [],
  screens: [],
};
let owner = "00000000-0000-4000-8000-000000000001",
  authenticated = true,
  failPrefs = false,
  lostPrefs = false,
  engineSaves = 0,
  prefPosts = 0;
let chatgpt = false,
  login = null,
  ready = false,
  profile = null,
  saved = null,
  invalidKey = true;
try {
  await mkdir(folder, {
    recursive: true,
  });
  const ctx = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  if (live) {
    qaContext = ctx;
    await ctx.addCookies([
      {
        name: "__Host-nora-session",
        value: qa.token,
        domain: "dev.natio.re",
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "Strict",
      },
    ]);
    qa.token = "";
    const release = await (
      await ctx.request.get(origin + "/release.json")
    ).json();
    for (const [asset, hash] of Object.entries(release.assetsSha256)) {
      expect(
        createHash("sha256")
          .update(await readFile("apps/web/dist/" + asset))
          .digest("hex"),
      ).toBe(hash);
      expect(
        createHash("sha256")
          .update(await (await ctx.request.get(origin + "/" + asset)).body())
          .digest("hex"),
      ).toBe(hash);
    }
    report.assetsMatchBuild = Object.keys(release.assetsSha256).length;
  }
  const state = () => ({
    required: !ready,
    ready,
    available: true,
    version: "0.167.0",
    profile,
    providers: [
      {
        id: "chatgpt",
        name: "ChatGPT",
        configured: chatgpt,
        connected: chatgpt,
        ...(chatgpt ? { email: "alice@example.test", plan: "plus" } : {}),
      },
      {
        id: "openai-api",
        name: "OpenAI API",
        configured: false,
        connected: false,
      },
      {
        id: "openrouter",
        name: "OpenRouter",
        configured: true,
        connected: false,
      },
    ],
    login,
  });
  const models = [
    {
      id: "fixture-small",
      name: "Small",
      efforts: ["low", "high"],
      defaultEffort: "low",
      isDefault: true,
      source: "codex",
    },
    {
      id: "fixture-large",
      name: "Large",
      efforts: ["low", "high"],
      defaultEffort: "low",
      isDefault: false,
      source: "codex",
    },
  ];
  const conversation = "a0000000-0000-4000-8000-000000000001";
  const fixtureMissions = [
    {
      id: "a0000000-0000-4000-8000-000000000002",
      sessionId: conversation,
      prompt: "Le projet Nora garde son nom Nora.",
      result: "Bonjour Nora reste dans cet ancien contenu.",
      status: "succeeded",
      engine: { provider: "chatgpt", model: "fixture-large", effort: "high" },
      createdAt: "2026-12-03T10:00:00Z",
      updatedAt: "2026-12-03T10:00:01Z",
      cancelRequested: false,
    },
  ];
  const sessions = sessionFixture(fixtureMissions, () =>
    profile
      ? {
          provider: profile.provider,
          model: profile.model,
          effort: profile.effort,
        }
      : null,
  );
  const { default: Fastify } = await import("fastify");
  const { registerProfilePreferences } =
    await import("../../dist/server/interfaces/http/profile-preferences.js");
  const { ZodError } = await import("zod");
  const api = Fastify(),
    documents = new Map(),
    receipts = new Set();
  const document = () =>
    documents.get(owner) ?? {
      version: 0,
      data: { prompts: [], preferences: {}, archived: [] },
    };
  api.setErrorHandler((e, _req, res) =>
    res.code(e instanceof ZodError ? 400 : 503).send({
      error: { code: e instanceof ZodError ? "INVALID" : "UNAVAILABLE" },
    }),
  );
  registerProfilePreferences(
    api,
    {
      read: async () => document(),
      receipt: async (_owner, key) => ({ applied: receipts.has(_owner + key) }),
      apply: async (_owner, key, op) => {
        if (receipts.has(_owner + key)) return document();
        const old = document();
        const data =
          op.type === "preferences"
            ? {
                ...old.data,
                preferences: { ...old.data.preferences, ...op.patch },
              }
            : op.type === "import"
              ? {
                  ...old.data,
                  preferences: {
                    ...op.data.preferences,
                    ...old.data.preferences,
                  },
                }
              : old.data;
        const value = { version: old.version + 1, data };
        documents.set(_owner, value);
        receipts.add(_owner + key);
        return value;
      },
    },
    { current: () => owner, run: (_id, next) => next() },
  );
  let holdPersona = null;
  const agentModes = new Map(),
    agentStyles = new Map();
  const style = () =>
    agentStyles.get(owner) ?? {
      layers: [
        {
          scope: "installation",
          revision: "r0",
          document: {
            mode: "base",
            name: "Nora",
            instructions: "",
            preferences: {},
          },
        },
      ],
      effective: {
        name: "Socle Nora",
        source: "installation",
        revision: "r0",
        preferences: { language: "fr", tone: "direct", verbosity: "balanced" },
      },
    };
  const backend = async (r) => {
    if (await sessions(r)) return;
    const p = new URL(r.request().url()).pathname;
    const send = (body, status = 200) =>
      r.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    if (p === "/ui/execution") {
      if (r.request().method() === "PATCH")
        agentModes.set(owner, r.request().postDataJSON().defaultPolicy);
      return send({
        defaultPolicy: agentModes.get(owner) ?? "read-only",
        availablePolicies: ["read-only", "workspace-write", "yolo"],
      });
    }
    if (p === "/ui/personas") {
      if (r.request().method() === "GET" && holdPersona) await holdPersona;
      if (r.request().method() === "POST") {
        const body = r.request().postDataJSON(),
          old = style();
        expect(body.scope).toBe("installation");
        expect(body.sessionId).toBeUndefined();
        if (body.expectedRevision !== old.layers[0].revision)
          return send({ error: { code: "CONFLICT" } }, 409);
        const revision = "r" + (Number(old.layers[0].revision.slice(1)) + 1);
        agentStyles.set(owner, {
          layers: [
            { scope: "installation", revision, document: body.document },
          ],
          effective: { ...old.effective, revision, name: body.document.name },
        });
      }
      return send(style());
    }
    if (p === "/ui/session")
      return send({
        authenticated,
        profilePreferences: true,
        accountRequired: true,
        configured: true,
        bootstrapReady: false,
        account: {
          id: owner,
          email: "alice@example.test",
        },
        services: ["memory", "projects", "vault"],
      });
    if (p.startsWith("/ui/preferences")) {
      const req = r.request();
      if (req.method() === "POST") {
        prefPosts++;
        if (failPrefs) return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      const reply = await api.inject({
        method: req.method(),
        url: p.replace("/ui/", "/v1/"),
        ...(req.postData() ? { payload: req.postDataJSON() } : {}),
      });
      if (req.method() === "POST" && lostPrefs) {
        lostPrefs = false;
        return r.abort();
      }
      return r.fulfill({
        status: reply.statusCode,
        contentType: "application/json",
        body: reply.body,
      });
    }
    if (p === "/ui/engine") return send(state());
    if (p === "/ui/engine/login") {
      login = {
        status: "pending",
        url: "https://auth.openai.com/codex/device",
        code: "ABCD-1234",
      };
      return send(login);
    }
    if (p === "/ui/engine/cancel") {
      login = { status: "cancelled" };
      return send({ ok: true });
    }
    if (p === "/ui/engine/models") return send(models);
    if (p === "/ui/engine/key")
      return invalidKey
        ? send({ error: { code: "INVALID_KEY" } }, 503)
        : send({ ok: true });
    if (p === "/ui/engine/save") {
      engineSaves++;
      saved = r.request().postDataJSON();
      profile = { ...saved, version: 1, completedAt: new Date().toISOString() };
      ready = true;
      return send(state());
    }
    if (p === "/ui/capabilities")
      return send({
        version: 1,
        engine: { name: "codex" },
        voice: false,
        interactiveApprovals: false,
        remoteDataConnections: false,
      });
    if (p === "/ui/missions") {
      if (r.request().method() === "POST") report.missionWrites++;
      return send({ items: fixtureMissions, nextAfter: null });
    }
    if (p === "/ui/data/status")
      return send({ error: { code: "DATA_UNAVAILABLE" } }, 503);
    if (p === "/ui/session" || p === "/ui/logout")
      return send({ authenticated: false });
    if (p.startsWith("/ui/missions/"))
      return send(
        p.endsWith("/events")
          ? { items: [], nextAfter: null }
          : fixtureMissions[0],
      );
    if (r.request().method() === "GET") {
      report.unavailableEndpoints ??= [];
      if (!report.unavailableEndpoints.includes(p))
        report.unavailableEndpoints.push(p);
      return send({ error: { code: "UNAVAILABLE" } }, 503);
    }
    throw Error("Unexpected fixture write: " + p);
  };
  await ctx.route("**/ui/**", backend);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.clock.install();
  await page.goto(origin);
  const step = () => page.locator(".setup-progress [aria-current=step]");
  async function capture(name) {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const labels = await page
        .locator(".setup-progress small")
        .evaluateAll((nodes) =>
          nodes.map((el) => el.scrollWidth <= el.clientWidth),
        );
      expect(labels.every(Boolean)).toBe(true);
      const avatar = await page.locator(".brand-avatar").boundingBox();
      expect(avatar.width).toBeGreaterThanOrEqual(28);
      const submit = page.locator(".setup-footer>.button");
      const primary = (await submit.count())
        ? await submit.boundingBox()
        : null;
      if (primary)
        expect(primary.y + primary.height).toBeLessThanOrEqual(
          width < 700 ? 668 : 900,
        );

      const file = folder + "/" + name + "-" + width + ".png";
      await page.screenshot({ path: file, fullPage: true });
      if (!report.screens.includes(file)) report.screens.push(file);
    }
  }
  await capture("provider");

  await expect(step()).toContainText("Fournisseur");
  await expect(page.locator(".setup-progress li")).toHaveCount(4);
  await page.locator('[data-provider="chatgpt"]').click();
  await page
    .getByRole("button", { name: "Connecter mon compte ChatGPT", exact: true })
    .click();
  await expect(page.getByText("ABCD-1234", { exact: true })).toBeVisible();
  await expect(step()).toContainText("Fournisseur");
  await capture("authorization");
  chatgpt = true;
  login = { status: "connected" };
  await page.clock.fastForward(2500);
  await expect(
    page.getByRole("heading", { name: "Choisis ton modèle.", exact: true }),
  ).toBeVisible();
  await page
    .locator("[data-action=engine-pick][data-model=fixture-large]")
    .click();
  await page.locator("select[name=effort]").selectOption("high");
  await capture("model");
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  await expect(step()).toContainText("Identité");
  await page.locator("input[name=name]").fill("Alice");
  await page.locator("input[name=assistantName]").fill("Écho");
  await page.locator("input[name=assistantAvatar][value=alma]").check();
  await page.locator("input[name=timezone]").fill("Indian/Reunion");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Tes préférences.", exact: true }),
  ).toBeVisible();
  await expect(page.locator("input[name=assistantName]")).toHaveValue("Écho");
  await expect(
    page.locator("input[name=assistantAvatar][value=alma]"),
  ).toBeChecked();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Tes préférences.", exact: true }),
  ).toBeVisible();
  await expect(page.locator("input[name=assistantName]")).toHaveValue("Écho");
  const storage = await page.evaluate(() =>
    JSON.stringify([
      Object.entries(localStorage),
      Object.entries(sessionStorage),
    ]),
  );
  expect(storage.includes("ABCD-1234")).toBe(false);
  expect(storage.includes("code_verifier")).toBe(false);
  await capture("identity");
  report.checks = { consistentProgressAndResumeWithoutSecrets: true };
  failPrefs = true;
  await page
    .getByRole("button", { name: "Valider et terminer", exact: true })
    .click();
  await expect(page.locator(".onboarding-copy [role=alert]")).toBeVisible();
  expect(engineSaves).toBe(0);
  expect(ready).toBe(false);
  await page.locator("input[name=assistantName]").fill("Astra");
  failPrefs = false;
  await page
    .getByRole("button", { name: "Valider et terminer", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Tout est prêt.", exact: true }),
  ).toBeVisible();
  await capture("ready");
  expect(engineSaves).toBe(1);
  expect(documents.get(owner).data.preferences.assistantName).toBe("Astra");
  expect(saved.model).toBe("fixture-large");
  expect(saved.effort).toBe("high");
  report.checks.failedIdentityNeverCompletesEngineAndLatestRetryWins = true;
  await page
    .getByRole("button", { name: "Commencer avec Astra", exact: true })
    .click();
  await expect(page.locator(".masthead>span:not(.avatar)")).toHaveText("Astra");
  await expect(page.locator(".masthead .avatar-alma")).toHaveCount(1);
  await page.goto(origin + "/agents?agent=principal");
  await expect(
    page.locator('dialog[data-overlay="agent-primary"]'),
  ).toBeVisible();
  await expect(page.locator('[data-action="team-delete"]')).toHaveCount(0);
  await page
    .getByRole("button", { name: "Modifier le profil", exact: true })
    .click();
  const longName = "Éclat des étoiles et des projets";
  await page.locator("input[name=assistantName]").fill(longName);
  await expect(page.locator("input[name=assistantAvatar]")).toHaveCount(6);
  await page.locator("input[name=assistantAvatar][value=visiere]").check();
  lostPrefs = true;
  const before = prefPosts;
  await page.locator('button[form="primary-agent-form"]').click();
  await expect(page.locator(".masthead>span:not(.avatar)")).toHaveText(
    longName,
  );
  expect(prefPosts).toBe(before + 1);
  await page.locator('[data-action="agent-primary-persona"]').click();
  await expect(page.locator("#persona-form")).toBeVisible();
  await page.locator('[name="persona-mode"]').selectOption("custom");
  await page.locator('[name="persona-name"]').fill("Serein");
  await page
    .locator('[name="persona-instructions"]')
    .fill("Répondre de façon calme et concrète.");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(
    page.locator('[data-action="agent-primary-persona"]'),
  ).toContainText("Serein");
  await page.locator('[data-action="agent-primary-execution"]').click();
  await page.locator('[name="policy"][value="yolo"]').check();
  await page.locator('button[form="execution-form"]').click();
  await expect(
    page.locator('[data-action="agent-primary-execution"]'),
  ).toContainText("YOLO");
  await page.locator('[data-action="agent-primary-model"]').click();
  await expect(page.locator("dialog.model-picker")).toContainText(
    "Défaut des nouvelles conversations",
  );
  await page
    .getByRole("button", { name: "Revenir au profil", exact: true })
    .click();
  await expect(
    page.locator('dialog[data-overlay="agent-primary"]'),
  ).toBeVisible();
  let releasePersona;
  holdPersona = new Promise((resolve) => (releasePersona = resolve));
  await page.locator('[data-action="agent-primary-persona"]').click();
  await expect(
    page.locator('dialog[data-overlay="agent-subloading"]'),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.locator('dialog[data-overlay="agent-primary"]'),
  ).toBeVisible();
  releasePersona();
  holdPersona = null;
  await expect(page.locator("#persona-form")).toHaveCount(0);
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page).toHaveURL(origin + "/agents");
  await page
    .getByRole("button", { name: "Profil de " + longName, exact: true })
    .click();
  await expect(
    page.locator('dialog[data-overlay="agent-primary"]'),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(origin + "/agents");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  report.checks.delayedChildCancelledAndBrowserBackClosesProfile = true;
  await page.goto(origin + "/reglages");
  await expect(
    page.locator(
      '[name="assistantName"],[name="assistantAvatar"],[data-action="execution-global"]',
    ),
  ).toHaveCount(0);
  report.checks.primaryAgentProfileOwnsIdentityPersonalityAndExecution = true;
  const isolated = await browser.newContext();
  await isolated.route("**/ui/**", backend);
  let releaseMode, beganMode;
  const modeHeld = new Promise((resolve) => (releaseMode = resolve));
  const modeStarted = new Promise((resolve) => (beganMode = resolve));
  await isolated.route("**/ui/execution", async (r) => {
    if (r.request().method() === "PATCH") {
      beganMode();
      await modeHeld;
      return r.fulfill({
        json: {
          defaultPolicy: "yolo",
          availablePolicies: ["read-only", "workspace-write", "yolo"],
        },
      });
    }
    return r.fulfill({
      json: {
        defaultPolicy: "read-only",
        availablePolicies: ["read-only", "workspace-write", "yolo"],
      },
    });
  });
  const guarded = await isolated.newPage();
  await guarded.clock.install();
  await guarded.goto(origin + "/agents?agent=principal");
  await guarded.locator('[data-action="agent-primary-execution"]').click();
  await guarded.locator('[name="policy"][value="yolo"]').check();
  const savingMode = guarded.evaluate(async () => {
    const execution = await import(
      document.scripts[0].src.replace("/main.js", "/execution.js")
    );
    await execution.submitExecution(
      document.querySelector("#execution-form"),
      () => {},
    );
    return execution.executionSummary();
  });
  await modeStarted;
  await guarded.evaluate(async () => {
    const { state } = await import(
        document.scripts[0].src.replace("/main.js", "/state.js")
      ),
      execution = await import(
        document.scripts[0].src.replace("/main.js", "/execution.js")
      );
    execution.resetExecution();
    state.account.account.id = "00000000-0000-4000-8000-000000000099";
  });
  releaseMode();
  expect(await savingMode).toBe("Configurer les permissions");
  await isolated.close();
  report.checks.lateModeSaveCannotPopulateAnotherProfile = true;
  const clean = await browser.newContext({
    viewport: { width: 390, height: 700 },
  });
  await clean.route("**/ui/**", backend);
  const cleanPage = await clean.newPage();
  cleanPage.on("pageerror", (e) => report.errors.push(e.message));
  await cleanPage.goto(origin + "/conversations/" + conversation);
  await expect(cleanPage.locator(".bubble.nora header strong")).toHaveText(
    longName,
  );
  await expect(
    cleanPage.locator(".bubble.nora>.avatar-assistant-visiere"),
  ).toHaveCount(1);
  await expect(cleanPage.locator("#prompt")).toHaveAttribute(
    "placeholder",
    "Écrire à " + longName + "…",
  );
  await expect(cleanPage.locator(".bubble.user .message-body")).toContainText(
    "Le projet Nora garde son nom Nora.",
  );
  await expect(cleanPage.locator(".bubble.nora .message-body")).toContainText(
    "Bonjour Nora reste dans cet ancien contenu.",
  );
  report.checks.persistedAcrossCleanBrowserAndUserContentUnchanged = true;
  for (const width of [320, 390, 768, 1440]) {
    await cleanPage.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    expect(
      await cleanPage.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const brand = await cleanPage
      .locator(".masthead>span:not(.avatar)")
      .boundingBox();
    expect(brand.width).toBeGreaterThanOrEqual(40);
    await cleanPage.screenshot({
      path: folder + "/conversation-" + width + ".png",
      fullPage: true,
    });
    await page.goto(origin + "/agents?agent=principal");
    await expect(
      page.locator('dialog[data-overlay="agent-primary"]'),
    ).toBeVisible();
    await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    await expect(
      page.getByRole("button", { name: "Modifier le profil", exact: true }),
    ).toBeEnabled();
    await page.screenshot({
      path: folder + "/settings-" + width + ".png",
      fullPage: true,
    });
    await page
      .getByRole("button", { name: "Modifier le profil", exact: true })
      .click();
    await page.screenshot({ path: folder + "/primary-edit-" + width + ".png" });
    await page.getByRole("button", { name: "Fermer", exact: true }).click();
  }
  if (process.argv.includes("--audit-all")) {
    const catalog = JSON.parse(
      await readFile("apps/web/dist/assets/catalog.json", "utf8"),
    );
    report.viewAudit = [];
    for (const meta of catalog) {
      for (const width of [320, 390, 768, 1440]) {
        await cleanPage.setViewportSize({
          width,
          height: width === 320 ? 668 : 900,
        });
        await cleanPage.goto(
          origin +
            "/#/" +
            meta.id +
            "?session=" +
            conversation +
            "&mission=a0000000-0000-4000-8000-000000000002&project=b0000000-0000-4000-8000-000000000001",
        );
        await expect(cleanPage.locator(".app-head")).toBeVisible();
        await expect(cleanPage.locator(".app-head h1")).not.toHaveText(
          "Chargement…",
        );
        expect(
          await cleanPage.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        const heading = await cleanPage
          .locator("dialog[open] h2,.app-head h1")
          .allTextContents();
        const header = await cleanPage.locator(".app-header").evaluate((el) => {
          const h = el.getBoundingClientRect();
          const rect = (n) => {
            const r = n.getBoundingClientRect();
            return {
              x: r.x,
              y: r.y,
              w: r.width,
              h: r.height,
              right: r.right,
              bottom: r.bottom,
            };
          };
          const controls = [...el.querySelectorAll(":scope > .iconbutton")]
            .filter((n) => getComputedStyle(n).display !== "none")
            .map(rect);
          return {
            bounds: rect(el),
            controls,
            fits: controls.every(
              (r) =>
                r.x >= h.x &&
                r.right <= h.right &&
                r.y >= h.y &&
                r.bottom <= h.bottom,
            ),
            square: controls.every((r) => r.w === 40 && r.h === 40),
            separate: controls.every(
              (r, i) => !i || r.x >= controls[i - 1].right,
            ),
          };
        });
        expect(header.fits, meta.id + " header controls fit " + width).toBe(
          true,
        );
        expect(header.square).toBe(true);
        expect(
          header.separate,
          JSON.stringify({ screen: meta.id, width, header }),
        ).toBe(true);
        const invalidLinks = await cleanPage.evaluate(async () => {
          const { matchPath } = await import(
            "/assets/route-paths.js" +
              new URL(document.querySelector('script[type="module"]').src)
                .search
          );
          return [...document.querySelectorAll("a[href]")]
            .map((a) => new URL(a.href))
            .filter(
              (u) => u.origin === location.origin && !matchPath(u.pathname),
            )
            .map((u) => u.pathname);
        });
        expect(invalidLinks, meta.id + " destinations").toEqual([]);
        await mkdir("output/playwright/global-audit", { recursive: true });
        await cleanPage.screenshot({
          path:
            "output/playwright/global-audit/" + meta.id + "-" + width + ".png",
        });
        report.viewAudit.push({
          header,
          id: meta.id,
          width,
          heading,
          dialog: await cleanPage.locator("dialog[open]").count(),
          prerequisiteError: await cleanPage.locator("[role=alert]").count(),
        });
      }
    }
    report.checks.fortyViewsMobileDesktopAndContextualDialogs = true;
    report.checks.headerControlsAndInternalDestinations = true;
    for (const [path, fallback] of [
      ["/conversations/selection/pieces-jointes", "/conversations"],
      ["/projets/selection/objectifs", "/projets"],
      ["/runs/selection/journal", "/runs"],
    ]) {
      await cleanPage.goto(origin + path);
      await expect(cleanPage).toHaveURL(origin + fallback);
    }
    await cleanPage.goto(origin + "/conversations/" + conversation + "/modele");
    await expect(cleanPage.locator("dialog.model-picker")).toBeVisible();
    await expect(cleanPage.locator("dialog.model-picker")).toContainText(
      "Cette conversation uniquement",
    );
    await expect(cleanPage).toHaveURL(
      origin + "/conversations/" + conversation,
    );
    await cleanPage.keyboard.press("Escape");
    await cleanPage.goto(origin + "/");
    for (const width of [320, 390, 768, 1440]) {
      await cleanPage.setViewportSize({
        width,
        height: width < 700 ? 668 : 900,
      });
      await cleanPage.evaluate(
        () => (document.documentElement.dataset.scale = "large"),
      );
      const menu = cleanPage.locator(".menu-trigger");
      if (width < 1100) {
        await menu.click();
        await expect(cleanPage.locator("#navigation-menu")).toBeVisible();
        await expect(
          cleanPage.locator('#navigation-menu a[href="/memoire"]'),
        ).toHaveCount(1);
        await expect(
          cleanPage.locator(
            '#navigation-menu a[href="/reglages/personnalite"]',
          ),
        ).toHaveCount(1);
        await expect(
          cleanPage.locator('#navigation-menu a[href="/skills"]'),
        ).toHaveCount(1);
        const fits = await cleanPage
          .locator("#navigation-menu")
          .evaluate((el) => el.scrollWidth <= el.clientWidth);
        expect(fits).toBe(true);
        await cleanPage.screenshot({
          path: "output/playwright/global-audit/menu-large-" + width + ".png",
        });
        await cleanPage.keyboard.press("Escape");
        await expect(cleanPage.locator("#navigation-menu")).not.toBeVisible();
        await expect(menu).toBeFocused();
      }
    }
    await cleanPage.setViewportSize({ width: 390, height: 844 });
    await cleanPage.goto(origin + "/conversations/" + conversation);
    await cleanPage.locator(".menu-trigger").click();
    await expect(
      cleanPage.locator(
        '#navigation-menu a[href="/skills?conversation=' + conversation + '"]',
      ),
    ).toHaveCount(1);
    await cleanPage.keyboard.press("Escape");
    report.checks.noSelectionFallbackAndMenuKeyboard = true;
    report.checks.memoryPersonalityReachableAndMenuContext = true;
    await writeFile(
      "output/playwright/global-audit/views.json",
      JSON.stringify(
        {
          passed: true,
          fixtureOnly: true,
          views: report.viewAudit,
          checks: report.checks,
        },
        null,
        2,
      ) + "\n",
    );
  }
  const scopedDoc = documents.get(owner);
  scopedDoc.version++;
  scopedDoc.data.prompts = [
    {
      id: "c0000000-0000-4000-8000-000000000001",
      name: "Audit prompt global",
      body: "Profil",
      usage: "active",
      scope: "personal",
      active: true,
      updatedAt: new Date().toISOString(),
      revision: 1,
    },
    {
      id: "c0000000-0000-4000-8000-000000000002",
      name: "Audit prompt du fil",
      body: "Fil",
      usage: "active",
      scope: "conversation",
      sessionId: conversation,
      active: true,
      updatedAt: new Date().toISOString(),
      revision: 1,
    },
  ];
  await cleanPage.goto(origin + "/prompts/actifs");
  await expect(cleanPage.locator(".content")).toContainText(
    "Audit prompt global",
  );
  await expect(cleanPage.locator(".content")).not.toContainText(
    "Audit prompt du fil",
  );
  await cleanPage.goto(origin + "/prompts/actifs?conversation=" + conversation);
  await expect(cleanPage.locator(".content")).toContainText(
    "Audit prompt du fil",
  );
  report.checks.activePromptsUseExplicitConversationContext = true;
  owner = "00000000-0000-4000-8000-000000000002";
  await cleanPage.reload();
  await expect(cleanPage.locator(".masthead>span:not(.avatar)")).toHaveText(
    "Nora",
  );
  await expect(cleanPage.locator(".masthead .avatar-nora")).toHaveCount(1);
  report.checks.otherProfileDefaultsAndExistingAccountNoReonboarding = true;
  authenticated = false;
  await cleanPage.reload();
  await expect(cleanPage.locator(".masthead>span:not(.avatar)")).toHaveText(
    "Nora",
  );
  await expect(
    cleanPage.locator(".setup-progress [aria-current=step]"),
  ).toContainText("Compte");
  report.checks.loggedOutIdentityNotLeaked = true;
  expect(report.errors).toEqual([]);
  expect(report.missionWrites).toBe(0);
  report.passed = true;
  await clean.close();
  if (live) {
    const real = await ctx.request.get(origin + "/ui/engine");
    expect(real.status()).toBe(200);
    expect((await real.json()).ready).toBe(true);
    report.deployed = true;
    report.businessWrites = 0;
    report.apiIntercepted = true;
  }
  await api.close();
} finally {
  if (live && qaContext) {
    const logout = await qaContext.request.post(origin + "/ui/logout", {
      headers: { Origin: origin },
    });
    report.qaSessionRevoked = logout.ok();
    if (!report.qaSessionRevoked) report.passed = false;
  }
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    folder + (live ? "/live.json" : "/browser.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
