import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { LocalWhisper } from "../../dist/server/modules/voice/local.js";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const realVoice = process.argv.includes("--real-voice");
const voiceFolder = realVoice
  ? await mkdtemp(path.join(os.tmpdir(), "nora-browser-voice-"))
  : undefined;
const microphoneFile = voiceFolder && path.join(voiceFolder, "microphone.wav");
if (microphoneFile)
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-i",
    "tests/fixtures/voice/minds14-fr-2.wav",
    "-af",
    "apad",
    "-t",
    "30",
    "-ar",
    "48000",
    "-ac",
    "1",
    microphoneFile,
  ]);
const transcriber = realVoice
  ? new LocalWhisper(
      "/opt/nora/voice/bin/whisper-cli",
      "/opt/nora/voice/models/ggml-small-q5_1.bin",
    )
  : undefined;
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
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    ...(microphoneFile
      ? ["--use-file-for-fake-audio-capture=" + microphoneFile]
      : []),
  ],
});
const first = "10000000-0000-4000-8000-000000000001",
  second = "10000000-0000-4000-8000-000000000002";
let missions = [
  {
    id: crypto.randomUUID(),
    sessionId: first,
    prompt: "Ancienne demande",
    displayPrompt: "Mon ancienne question",
    engine: { provider: "chatgpt", model: "small", effort: "low" },
    status: "running",
    result: null,
    createdAt: "2026-11-20T10:00:00Z",
    updatedAt: "2026-11-20T10:00:01Z",
    cancelRequested: false,
  },
  {
    id: crypto.randomUUID(),
    sessionId: second,
    prompt: "Deuxième conversation",
    engine: { provider: "chatgpt", model: "small", effort: "low" },
    status: "succeeded",
    result: "Réponse secondaire",
    createdAt: "2026-11-21T10:00:00Z",
    updatedAt: "2026-11-21T10:00:01Z",
    cancelRequested: false,
  },
];
const usage = { totalTokens: 1234 };
let engineReads = 0,
  defaultWrites = 0,
  posts = [],
  projectTools = false,
  voicePosts = 0,
  delayMission = false,
  largeCatalog = false;
let delaySession = false;
const report = {
  at: new Date().toISOString(),
  passed: false,
  fixtureOnly: !realVoice,
  realVoice,
  modelCalls: 0,
  errors: [],
  checks: {},
};
try {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
    permissions: ["microphone"],
  });
  const sessions = sessionFixture(missions, () => ({
    provider: "chatgpt",
    model: "small",
    effort: "low",
  }));
  await context.route("**/ui/**", async (route) => {
    if (delaySession && route.request().method() === "PUT")
      await new Promise((resolve) => setTimeout(resolve, 1000));
    if (await sessions(route)) return;
    const req = route.request(),
      url = new URL(req.url()),
      p = url.pathname;
    const send = (body, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    if (p === "/ui/session")
      return send({
        authenticated: true,
        accountRequired: true,
        configured: true,
        account: { id: first, email: "fixture@example.test" },
      });
    if (p === "/ui/engine") {
      engineReads++;
      return send({
        required: false,
        ready: true,
        available: true,
        profile: {
          provider: "chatgpt",
          model: "small",
          effort: "low",
          name: "Jérôme",
          timezone: "UTC",
        },
        providers: [
          { id: "chatgpt", name: "ChatGPT", configured: true, connected: true },
          {
            id: "openrouter",
            name: "OpenRouter",
            configured: true,
            connected: true,
          },
        ],
        login: null,
      });
    }
    if (p === "/ui/engine/save") {
      defaultWrites++;
      return send({});
    }
    if (
      p === "/ui/engine/models" &&
      url.searchParams.get("provider") === "openrouter" &&
      largeCatalog
    )
      return send(
        Array.from({ length: 300 }, (_, i) => ({
          id: "bulk-" + String(i).padStart(3, "0"),
          name: "Modèle " + String(i).padStart(3, "0"),
          efforts: [],
          defaultEffort: null,
          tools: true,
          pricing: { input: 0, output: 0 },
        })),
      );
    if (p === "/ui/engine/models")
      return send(
        url.searchParams.get("provider") === "chatgpt"
          ? [
              {
                id: "small",
                name: "Petit modèle",
                efforts: ["low"],
                defaultEffort: "low",
                isDefault: true,
              },
              {
                id: "large",
                name: "Grand modèle",
                efforts: ["low", "high"],
                defaultEffort: "high",
              },
            ]
          : [
              {
                id: "free",
                name: "Libre",
                efforts: [],
                defaultEffort: null,
                pricing: { input: 0, output: 0 },
                tools: true,
                contextWindow: 32000,
              },
              {
                id: "cheap",
                name: "Économique",
                efforts: [],
                defaultEffort: null,
                pricing: { input: 0.2, output: 0.4 },
                tools: true,
                contextWindow: 100000,
              },
              {
                id: "costly",
                name: "Premium",
                efforts: [],
                defaultEffort: null,
                pricing: { input: 8, output: 24 },
                tools: true,
                contextWindow: 200000,
              },
              {
                id: "unknown:free",
                name: "Inconnu",
                efforts: [],
                defaultEffort: null,
                pricing: null,
                tools: null,
              },
              {
                id: "text",
                name: "Texte seul",
                efforts: [],
                defaultEffort: null,
                pricing: { input: 0, output: 0 },
                tools: false,
              },
            ],
      );
    if (p === "/ui/capabilities")
      return send({ version: 1, engine: { name: "codex" }, voice: false });
    if (p === "/ui/sessions")
      return send({
        items: [first, second].map((id) => {
          const m = missions.filter((m) => m.sessionId === id).at(-1);
          return {
            id,
            prompt: m.displayPrompt ?? m.prompt,
            engine: m.engine,
            updatedAt: m.createdAt,
          };
        }),
        nextAfter: null,
      });
    if (p === "/ui/missions" && req.method() === "GET")
      return send({
        items: url.searchParams.has("sessionId")
          ? missions.filter(
              (m) => m.sessionId === url.searchParams.get("sessionId"),
            )
          : missions.filter((m) => m.sessionId === second),
        nextAfter: null,
      });
    if (p === "/ui/missions" && req.method() === "POST") {
      const body = req.postDataJSON();
      posts.push(body);
      const m = {
        ...body,
        id: crypto.randomUUID(),
        sessionId: body.sessionId ?? crypto.randomUUID(),
        status: "succeeded",
        result: "Nouvelle réponse",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        cancelRequested: false,
      };
      missions.push(m);
      if (delayMission)
        await new Promise((resolve) => setTimeout(resolve, 1200));
      return send(m, 201);
    }
    if (p.endsWith("/events"))
      return send({
        items:
          Number(url.searchParams.get("after") ?? 0) > 0
            ? []
            : [{ sequence: 1, kind: "engine.usage", data: usage }],
        nextAfter: null,
      });
    if (p === "/ui/data/status")
      return send({
        services: [
          {
            id: "projects",
            connected: true,
            configured: true,
            tools: 2,
            toolDetails: [
              {
                name: "projects_search",
                description: "Rechercher un projet.",
                readOnly: true,
              },
              {
                name: "projects_update",
                description: "Modifier un projet.",
                readOnly: false,
              },
            ],
          },
        ],
      });
    if (p === "/ui/mcp/policy") {
      if (req.method() === "POST")
        projectTools = req.postDataJSON().projectTools;
      return send({ projectTools });
    }
    if (p === "/ui/voice/status")
      return send({ available: true, engine: "Whisper local", maxSeconds: 30 });
    if (p === "/ui/voice/transcribe") {
      voicePosts++;
      expect(req.postDataJSON().audio.length).toBeGreaterThan(100);
      if (transcriber) {
        const { audio, mime } = req.postDataJSON();
        return send(await transcriber.transcribe(audio, mime));
      }
      await new Promise((r) => setTimeout(r, 200));
      return send({ text: "Voici ma demande dictée." });
    }
    return send({ error: { code: "NOT_FOUND" } }, 404);
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.goto(origin + "/#/S021?session=" + first);
  await expect(page.locator(".bubble.user")).toContainText(
    "Mon ancienne question",
  );
  await page.locator("#prompt").fill("Un brouillon à conserver");
  await page.locator("#prompt").focus();
  await page.evaluate(() => {
    window.originalTextarea = document.querySelector("#prompt");
  });
  missions[0].status = "succeeded";
  missions[0].result = "La réponse est arrivée pendant la saisie.";
  await expect(page.locator(".bubble.nora")).toContainText(
    "La réponse est arrivée",
    { timeout: 8000 },
  );
  expect(
    await page.evaluate(
      () =>
        document.querySelector("#prompt") === window.originalTextarea &&
        document.activeElement === window.originalTextarea,
    ),
  ).toBe(true);
  await expect(page.locator("#prompt")).toHaveValue("Un brouillon à conserver");
  expect(engineReads).toBe(1);
  report.checks.focusAndPolling = true;
  await page
    .getByRole("button", { name: "Modèle de cette conversation", exact: true })
    .click();
  await expect(page.locator(".model-picker")).toBeVisible();
  await page.locator('[data-action="model-pick"][data-model="large"]').click();
  await page.locator("#conversation-model-form select").selectOption("high");
  await page.locator("#conversation-model-form button").click();
  await expect(page.locator(".engine-model-label")).toHaveText("large");
  await page.locator('#composer [type="submit"]').click();
  await expect.poll(() => posts.length).toBe(1);
  expect(posts[0].engine).toEqual({
    provider: "chatgpt",
    model: "large",
    effort: "high",
  });
  expect(posts[0].sessionId).toBe(first);
  await expect(page.locator("#prompt")).toHaveValue("");
  expect(defaultWrites).toBe(0);
  await page.goto(origin + "/#/S021?session=" + second);
  await expect(page.locator(".engine-model-label")).toHaveText("small");
  await page
    .getByRole("button", { name: "Modèle de cette conversation", exact: true })
    .click();
  await page.locator("#model-provider").selectOption("openrouter");
  await expect(page.locator("#model-results .model-card")).toHaveCount(5);
  await page.locator("#model-cost").selectOption("free");
  await expect(page.locator("#model-results .model-card")).toHaveCount(2);
  await page.locator("#model-tools").check();
  await expect(page.locator("#model-results .model-card")).toHaveCount(1);
  await page.locator("#model-cost").selectOption("all");
  await page.locator("#model-tools").uncheck();
  await page.locator("#model-sort").selectOption("desc");
  await expect(
    page.locator("#model-results .model-card").first(),
  ).toHaveAttribute("data-model", "costly");
  await expect(
    page.locator("#model-results .model-card").last(),
  ).toHaveAttribute("data-model", "unknown:free");
  await page.locator("#model-search").fill("économique");
  await expect(page.locator("#model-results .model-card")).toHaveCount(1);
  await page.locator("#model-search").fill("");
  await page.locator('[data-model="free"]').click();
  await page.locator("#conversation-model-form button").click();
  await expect(page.locator(".engine-model-label")).toHaveText("free");
  await page.locator("#prompt").fill("Autre demande");
  await page.locator('#composer [type="submit"]').click();
  await expect.poll(() => posts.length).toBe(2);
  expect(posts[1].engine.provider).toBe("openrouter");
  expect(posts[1].sessionId).toBe(second);
  report.checks.perConversationModelsAndFilters = true;
  if (!realVoice) {
    await page.evaluate(() => {
      const original = navigator.mediaDevices.getUserMedia.bind(
        navigator.mediaDevices,
      );
      let delayed = true;
      navigator.mediaDevices.getUserMedia = (constraints) => {
        if (!delayed) return original(constraints);
        delayed = false;
        return new Promise((resolve, reject) => {
          window.releaseMicrophonePermission = () =>
            original(constraints).then(resolve, reject);
        });
      };
    });
    await page.locator('[data-action="voice-toggle"]').click();
    await page.waitForFunction(
      () => typeof window.releaseMicrophonePermission === "function",
    );
    await page.evaluate((id) => {
      location.hash = "/S021?session=" + id;
    }, first);
    await expect(page.locator(".engine-model-label")).toHaveText("large");
    await page.evaluate((id) => {
      location.hash = "/S021?session=" + id;
    }, second);
    await expect(page.locator(".engine-model-label")).toHaveText("free");
    await page.locator('[data-action="voice-toggle"]').click();
    await expect(
      page.getByRole("button", { name: "Arrêter la dictée", exact: true }),
    ).toBeEnabled();
    await page.evaluate(() => window.releaseMicrophonePermission());
    await page.waitForTimeout(200);
    await expect(
      page.getByRole("button", { name: "Arrêter la dictée", exact: true }),
    ).toBeEnabled();
    await page.evaluate((id) => {
      location.hash = "/S021?session=" + id;
    }, first);
    await expect(page.locator(".engine-model-label")).toHaveText("large");
    await page.evaluate((id) => {
      location.hash = "/S021?session=" + id;
    }, second);
    await expect(page.locator(".engine-model-label")).toHaveText("free");
    expect(voicePosts).toBe(0);
    report.checks.lateMicrophonePermissionCannotReplaceNewCapture = true;
  }
  await page.locator('[data-action="voice-toggle"]').click();
  await expect(
    page.getByRole("button", { name: "Arrêter la dictée" }),
  ).toBeVisible();
  await page.waitForTimeout(realVoice ? 16000 : 1200);
  await page.getByRole("button", { name: "Arrêter la dictée" }).click();
  await expect(page.locator("#prompt")).toHaveValue(
    realVoice
      ? /chang(?:er|é) d.adresse.*quelques semaines.*démarches.*carte bancaire/is
      : "Voici ma demande dictée.",
    { timeout: realVoice ? 100000 : 10000 },
  );
  if (realVoice)
    report.voiceTranscript = await page.locator("#prompt").inputValue();
  expect(voicePosts).toBe(1);
  expect(posts.length).toBe(2);
  report.checks.microphoneCaptureAndDraft = true;
  delayMission = true;
  await page.locator('#composer [type="submit"]').click();
  await expect.poll(() => posts.length).toBe(3);
  await page.evaluate((id) => {
    location.hash = "/S021?session=" + id;
  }, first);
  await expect(page.locator(".engine-model-label")).toHaveText("large");
  await page.waitForTimeout(1500);
  expect(sessionInUrl(page.url())).toBe(first);
  await expect(page.locator("#prompt")).toHaveValue("");
  expect(posts[2].sessionId).toBe(second);
  report.checks.inFlightNavigationKeepsConversation = true;

  await page.goto(origin + "/#/S061");
  await expect(
    page.locator('[data-action="data-toggle-project-tools"]'),
  ).toHaveAttribute("aria-checked", "false");
  await page.locator('[data-action="data-toggle-project-tools"]').click();
  await expect(
    page.locator('[data-action="data-toggle-project-tools"]'),
  ).toHaveAttribute("aria-checked", "true");
  await page.locator(".mcp-tools summary").click();
  await expect(page.locator(".mcp-tools")).toContainText("projects_search");
  report.checks.mcpToolsAndActivation = true;
  largeCatalog = true;
  await page.goto(origin + "/#/S021?session=" + second);
  await page.reload();
  await page
    .getByRole("button", { name: "Modèle de cette conversation", exact: true })
    .click();
  await expect(page.locator("#model-results .model-card")).toHaveCount(60);
  await page.locator('[data-action="model-more"]').click();
  await expect(page.locator("#model-results .model-card")).toHaveCount(120);

  await page.setViewportSize({ width: 390, height: 844 });
  const headerY = (await page.locator("#settings .panel-head").boundingBox()).y;
  const controlsY = (
    await page.locator("#settings .model-controls").boundingBox()
  ).y;
  await page.locator("#model-catalog").evaluate((el) => (el.scrollTop = 600));
  expect((await page.locator("#settings .panel-head").boundingBox()).y).toBe(
    headerY,
  );
  expect(
    Math.abs(
      (await page.locator("#settings .model-controls").boundingBox()).y -
        controlsY,
    ),
  ).toBeLessThanOrEqual(1);
  await mkdir("qualification/ui/onde-product/regression/aurore", {
    recursive: true,
  });
  await page.screenshot({
    path: "qualification/ui/onde-product/regression/aurore/models-390.png",
  });
  await page.locator("#model-catalog").evaluate((el) => (el.scrollTop = 0));

  await page.locator("#model-search").fill("bulk-299");
  await expect(page.locator("#model-results .model-card")).toHaveCount(1);
  await expect(page.locator("#model-results .model-card")).toHaveAttribute(
    "data-model",
    "bulk-299",
  );
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  report.checks.largeCatalogBoundedAndSearchable = true;

  await page.goto(origin + "/#/S006");
  await expect(page.locator(".menu-groups")).toBeVisible();
  await page.locator("#notice.visible").waitFor({ state: "hidden" });
  for (const screen of ["S006", "S021?session=" + second]) {
    await page.goto(origin + "/#/" + screen);
    await page.waitForTimeout(300);
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: 648 });
      expect(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth + 1),
      ).toBe(true);
      await mkdir("qualification/ui/onde-product/regression/conversations", {
        recursive: true,
      });
      await page.screenshot({
        path: `qualification/ui/onde-product/regression/conversations/${screen.slice(0, 4)}-${width}.png`,
        fullPage: true,
      });
    }
  }

  // Onde: fixed landmarks, real avatars, overlay preservation and isolated global entry.
  await mkdir("qualification/ui/onde-product/regression/aurore", {
    recursive: true,
  });
  await page.goto(origin + "/#/S021?session=" + first);
  await expect(page.locator("#prompt")).toBeVisible();
  await page.locator("#prompt").fill("Brouillon du fil à conserver");
  for (const [width, height] of [
    [320, 568],
    [360, 648],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    const titleY = (await page.locator(".topbar").boundingBox()).y;
    await page
      .locator(".content")
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    expect((await page.locator(".topbar").boundingBox()).y).toBe(titleY);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (width < 1100) {
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      const menu = page.locator("#navigation-menu");
      await expect(menu).toBeVisible();
      expect(
        await menu
          .locator(".navigation-body")
          .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
      ).toBe(true);
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Tab");
        expect(
          await menu.evaluate((el) => el.contains(document.activeElement)),
        ).toBe(true);
      }
      await page.screenshot({
        path:
          "qualification/ui/onde-product/regression/aurore/menu-" +
          width +
          ".png",
      });
      await page.keyboard.press("Escape");
      await expect(page.locator("#prompt")).toHaveValue(
        "Brouillon du fil à conserver",
      );
      await expect(page.locator(".menu-trigger")).toBeFocused();
    } else {
      await expect(page.locator(".desktop-sidebar")).toBeVisible();
    }

    await page.screenshot({
      path:
        "qualification/ui/onde-product/regression/aurore/conversation-" +
        width +
        ".png",
    });
  }
  report.checks.ondeFixedChromeAndAccessibleMenu = true;
  await page.goto(origin + "/#/S150");
  await expect(page.locator(".character-grid figure")).toHaveCount(11);
  const backgrounds = await page
    .locator(".coordinator .avatar,.character-grid .avatar")
    .evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).backgroundPosition),
    );
  expect(new Set(backgrounds).size).toBe(12);
  expect(
    await page
      .locator(".brand-avatar")
      .evaluate((el) => getComputedStyle(el).backgroundImage),
  ).toContain("avatars.png");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "qualification/ui/onde-product/regression/aurore/characters-390.png",
  });
  report.checks.twelveApprovedAvatars = true;
  await page.goto(origin + "/#/S003");
  await expect(page.locator("#global-prompt")).toBeVisible();
  await page.locator("#global-prompt").fill("Demande globale indépendante");
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#global-prompt")).toHaveValue(
    "Demande globale indépendante",
  );
  const previousPosts = posts.length;
  await page.locator('#global-composer [type="submit"]').click();
  await expect.poll(() => posts.length).toBe(previousPosts + 1);
  const globalId = posts.at(-1).sessionId;
  expect(globalId).not.toBe(first);
  expect(globalId).not.toBe(second);
  expect(posts.at(-1).displayPrompt).toBe("Demande globale indépendante");
  await expect(page).toHaveURL(new RegExp(globalId));
  await page.goto(origin + "/#/S021?session=" + first);
  await expect(page.locator("#prompt")).toHaveValue(
    "Brouillon du fil à conserver",
  );
  await expect(page.locator(".engine-model-label")).toHaveText("large");
  report.checks.globalComposerCreatesDurableIsolatedThread = true;

  delaySession = true;
  await page.goto(origin + "/#/S003");
  await page
    .locator("#global-prompt")
    .fill("Brouillon pendant changement de page");
  const beforeAbandonedSend = posts.length;
  await page.locator('#global-composer [type="submit"]').click();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.locator('#navigation-menu a[href^="/agents"]').click();
  await expect(page.locator(".character-grid")).toBeVisible();
  await page.waitForTimeout(1400);
  await expect(page).toHaveURL(/\/agents/);
  await expect(page.locator("#global-prompt")).toHaveValue(
    "Brouillon pendant changement de page",
  );
  expect(posts.length).toBe(beforeAbandonedSend);
  report.checks.globalOpeningCannotStealNavigationOrDraft = true;

  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  if (voiceFolder) await rm(voiceFolder, { recursive: true, force: true });
  await new Promise((r) => server.close(r));
  await mkdir("qualification/ui/onde-product/regression/conversations", {
    recursive: true,
  });
  await writeFile(
    realVoice
      ? "qualification/voice/browser-real.json"
      : "qualification/ui/onde-product/regression/conversations/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
