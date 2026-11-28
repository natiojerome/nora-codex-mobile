import { sessionFixture } from "./session-fixture.mjs";
// Browser UI qualification against isolated HTTP fixtures. No real LLM or user data.
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const dist = path.resolve("apps/web/dist");
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = path.resolve(
      dist,
      "." + (pathname === "/" ? "/index.html" : pathname),
    );
    if (!file.startsWith(dist + path.sep)) return res.writeHead(403).end();
    const types = {
      ".js": "text/javascript",
      ".json": "application/json",
      ".css": "text/css",
      ".png": "image/png",
      ".html": "text/html",
    };
    res.setHeader(
      "Content-Type",
      types[path.extname(file)] ?? "application/octet-stream",
    );
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self';script-src 'self';style-src 'self';img-src 'self' data:;connect-src 'self';frame-ancestors 'none';base-uri 'none';form-action 'self'",
    );
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  fixtureOnly: true,
  modelCalls: 0,
  passed: false,
  routes: [],
  errors: [],
  posts: 0,
};
const screens = JSON.parse(
  await readFile(path.join(dist, "assets/catalog.json"), "utf8"),
);
let authenticated = true,
  missions = [],
  postRecords = [],
  abortNext = true;
const keys = new Map();
try {
  await mkdir("qualification/ui/station", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const sessions = sessionFixture(missions);
  await context.route("**/ui/**", async (r) => {
    if (await sessions(r)) return;
    const req = r.request(),
      u = new URL(req.url()),
      name = u.pathname.slice(3);
    const fulfill = (body) =>
      r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    if (name === "/session")
      return fulfill({
        authenticated,
        accountRequired: true,
        configured: true,
        account: {
          id: "20000000-0000-4000-8000-000000000001",
          email: "fixture@example.test",
        },
      });
    if (name === "/engine")
      return fulfill({
        required: false,
        ready: true,
        available: true,
        version: "0.167.0",
        login: null,
        profile: {
          provider: "chatgpt",
          model: "fixture-model",
          effort: "medium",
          name: "Jérôme",
          timezone: "Europe/Paris",
        },
        providers: [
          { id: "chatgpt", name: "ChatGPT", configured: true, connected: true },
        ],
      });
    if (name === "/engine/models")
      return fulfill([
        {
          id: "fixture-model",
          name: "Modèle de qualification",
          efforts: ["medium"],
          defaultEffort: "medium",
          isDefault: true,
          source: "codex",
        },
      ]);
    if (name === "/projects") return fulfill({ items: [], nextCursor: null });
    if (name === "/data/status")
      return fulfill({
        services: [
          { id: "projects", configured: true, connected: true, tools: 13 },
          {
            id: "conversations",
            configured: false,
            connected: false,
            tools: 0,
          },
        ],
      });
    if (name === "/logout") {
      authenticated = false;
      return fulfill({ ok: true });
    }
    if (!authenticated)
      return r.fulfill({
        status: 401,
        contentType: "application/json",
        body: "{}",
      });
    if (name === "/capabilities")
      return fulfill({
        version: 1,
        engine: { name: "Fixture" },
        voice: false,
        remoteDataConnections: false,
        interactiveApprovals: false,
      });
    if (name === "/sessions")
      return fulfill({
        items: [...new Set(missions.map((m) => m.sessionId))].map((id) => {
          const m = missions.filter((m) => m.sessionId === id).at(-1);
          return {
            id,
            prompt: m.displayPrompt ?? m.prompt,
            engine: m.engine ?? null,
            updatedAt: m.createdAt,
          };
        }),
        nextAfter: null,
      });
    if (name === "/mcp/policy") return fulfill({ projectTools: false });
    if (name === "/voice/status") return fulfill({ available: false });
    if (name === "/missions" && req.method() === "GET")
      return fulfill({
        items: u.searchParams.has("sessionId")
          ? missions.filter(
              (m) => m.sessionId === u.searchParams.get("sessionId"),
            )
          : missions,
        nextAfter: null,
      });
    if (name === "/missions" && req.method() === "POST") {
      const key = req.headers()["idempotency-key"],
        input = req.postDataJSON();
      if (!key || input.policy !== "read-only" || input.workspace !== "demo")
        throw Error("Invalid submission contract");
      postRecords.push({ key, prompt: input.prompt });
      report.posts++;
      if (!keys.has(key)) {
        const m = {
          ...input,
          id: crypto.randomUUID(),
          sessionId: input.sessionId ?? crypto.randomUUID(),
          status: "succeeded",
          result: "Réponse de qualification, sans appel modèle.",
          errorCode: null,
          cancelRequested: false,
          createdAt: "2026-11-27T13:00:00.000Z",
          updatedAt: "2026-11-27T13:00:01.000Z",
        };
        keys.set(key, m);
        missions.push(m);
      }
      if (abortNext) {
        abortNext = false;
        return r.abort("failed");
      }
      return fulfill(keys.get(key));
    }
    if (name.endsWith("/events"))
      return fulfill({
        items: [
          {
            sequence: 1,
            kind: "succeeded",
            data: { fixture: true },
            createdAt: "2026-11-27T13:00:01Z",
          },
        ],
        nextAfter: null,
      });
    return r.fulfill({
      status: 404,
      contentType: "application/json",
      body: "{}",
    });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /Content Security Policy|Refused to/.test(m.text())
    )
      report.errors.push(m.text());
  });
  await page.goto(origin, { waitUntil: "networkidle" });
  await expect(page.locator('[data-screen="S003"]')).toBeVisible();
  await expect(page.locator(".navbar")).toHaveCount(0);
  const ids = new Set(screens.map((s) => s.id));
  expect(screens.length).toBe(34);
  expect(screens.every((s) => !("html" in s) && !("destinations" in s))).toBe(
    true,
  );
  const assetFailures = [];
  page.on("response", (r) => {
    if (r.url().includes("/assets/") && r.status() >= 400)
      assetFailures.push(r.url());
  });
  for (const meta of screens) {
    await page.evaluate((id) => (location.hash = "/" + id), meta.id);
    await expect(
      page.locator(
        `[data-screen="${["S001", "S002"].includes(meta.id) ? "S002" : meta.id === "S122" ? "S021" : meta.id === "S006" ? "S003" : meta.id}"]`,
      ),
    ).toBeVisible();
    if (["S021", "S122"].includes(meta.id))
      await page.locator(".conversation-loading").waitFor({ state: "hidden" });
    expect(
      await page
        .locator(
          ".preview-mode,.preview-label,.instrument-rail,[data-action=voice],[data-action=photo],[data-action=notifications]",
        )
        .count(),
    ).toBe(0);
    const links = await page
      .locator('a[href^="#/"],[data-go]')
      .evaluateAll((els) =>
        els.map(
          (el) =>
            el.getAttribute("data-go") ??
            el.getAttribute("href")?.slice(2).split("?")[0],
        ),
      );
    for (const id of links)
      expect(
        ids.has(id),
        "Unavailable destination " + id + " on " + meta.id,
      ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      await page
        .locator(".content")
        .evaluateAll((els) =>
          els.every((el) => el.scrollWidth <= el.clientWidth + 1),
        ),
    ).toBe(true);
    // The root owns only the dynamic visible-viewport height for mobile keyboards.
    expect(await page.locator("[style]:not(html)").count()).toBe(0);
    await page.locator(".masthead img[alt=Nora]").waitFor();
    expect(
      await page
        .locator("img")
        .evaluateAll((images) =>
          images.every((i) => i.complete && i.naturalWidth > 0),
        ),
    ).toBe(true);
    report.routes.push({ id: meta.id, mode: "product" });
  }
  for (const id of [
    "catalogue",
    "S026",
    "S031",
    "S043",
    "S049",
    "S052",
    "S073",
    "S082",
    "S117",
    "S118",
  ]) {
    await page.evaluate((id) => (location.hash = "/" + id + "?design=1"), id);
    await expect(page.locator('[data-screen="S003"]')).toBeVisible();
    expect(page.url()).not.toContain("design=");
  }
  report.removedRoutesCannotOpenPreviews = true;
  report.assetsLoaded = true;
  expect(assetFailures).toEqual([]);
  report.normalRoutes = screens.length;
  report.innerContentOverflowChecked = true;
  report.normalViewport = { width: 320, height: 568 };
  await page.setViewportSize({ width: 360, height: 780 });
  // Work through real controls with isolated API fixtures.
  await page.evaluate(() => (location.hash = "/S110"));
  await page.locator("[name=name]").fill("Prompt de qualification");
  const promptBody = "Réponds brièvement. <img src=x onerror=alert(1)>";
  await page.locator("[name=body]").fill(promptBody);
  await page
    .getByRole("button", { name: "Enregistrer le prompt", exact: true })
    .click();
  await expect(page.locator(".prompt-item")).toHaveCount(1);
  await expect(page.locator("img[onerror]")).toHaveCount(0);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator(".prompt-item")).toHaveCount(1);
  await page.getByRole("button", { name: "Insérer", exact: true }).click();
  await expect(page.locator("#prompt")).toHaveValue(promptBody);
  if (report.posts) throw Error("Prompt insertion auto-submitted");
  await page.evaluate(() => (location.hash = "/S110"));
  await page.locator("[name=name]").fill("Prompt actif de qualification");
  await page
    .locator("[name=body]")
    .fill("Consigne active choisie pour cette conversation.");
  await page.locator("[name=usage]").selectOption("active");
  await page.locator("[name=scope]").selectOption("conversation");
  await page
    .getByRole("button", { name: "Enregistrer le prompt", exact: true })
    .click();
  await page.evaluate(() => (location.hash = "/S021"));
  await page
    .locator("#prompt")
    .fill("Demande de qualification <script>alert(1)</script>");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Envoyer", exact: true }),
  ).toBeEnabled();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator("#prompt")).toHaveValue(
    "Demande de qualification <script>alert(1)</script>",
  );
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.locator(".bubble.nora")).toContainText(
    "Réponse de qualification",
  );
  if (
    postRecords.length !== 2 ||
    postRecords[0].key !== postRecords[1].key ||
    missions.length !== 1
  )
    throw Error("Ambiguous send duplicated mission");
  await expect(
    page.locator(
      '.bubble.user .message-head [aria-label="Relancer la demande"]',
    ),
  ).toHaveCount(1);
  await expect(
    page.locator(
      '.bubble.nora .message-head [aria-label="Relancer la demande"]',
    ),
  ).toHaveCount(0);
  await expect(page.locator(".bubble.nora .message-meta")).not.toContainText(
    "GPT-5",
  );
  await page.locator('.bubble.user [aria-label="Copier le message"]').click();
  if (
    (await page.evaluate(() => navigator.clipboard.readText())) !==
    (missions[0].displayPrompt ?? missions[0].prompt)
  )
    throw Error("Copy mismatch");
  await page.locator("#notice.visible").waitFor({ state: "hidden" });
  await page.evaluate(() => (location.hash = "/S128"));
  await page
    .getByRole("button", { name: "Archiver sur cet appareil", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Voir les archives", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Restaurer sur cet appareil",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Restaurer sur cet appareil", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Voir mes conversations", exact: true })
    .click();
  await expect(
    page.locator(
      `.route-row[href^="#/S021?"][href*="session=${missions[0].sessionId}"]`,
    ),
  ).toBeVisible();
  await page
    .locator(
      `.route-row[href^="#/S021?"][href*="session=${missions[0].sessionId}"]`,
    )
    .click();
  report.archiveAndRestore = true;
  if (
    !postRecords[0].prompt.includes(
      "Consigne active choisie pour cette conversation.",
    )
  )
    throw Error("Active prompt not applied");
  await expect(page.locator(".topbar h1")).toContainText(
    "Demande de qualification",
  );
  await expect(page.locator(".topbar h1")).not.toContainText("Prompts actifs");
  await expect(page.locator(".message-head time").first()).toContainText(
    "14:00",
  );
  report.humanTitleAndConfiguredTimezone = true;
  report.activePromptScoped = true;
  report.copy = true;
  report.promptInsertAndPersistence = true;
  report.ambiguousSendIdempotentAfterReload = true;
  await page.evaluate(() =>
    localStorage.setItem(
      "nora-station-v1:preferences",
      JSON.stringify({
        name: "Jérôme Natio au nom très long pour tester",
        scale: "normal",
        reduceMotion: true,
      }),
    ),
  );
  await page.evaluate(() => (location.hash = "/S128"));
  await page.evaluate(() => (location.hash = "/S021"));
  for (const [width, height] of [
    [320, 568],
    [360, 648],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    if (
      !(await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ))
    )
      throw Error("Conversation overflow " + width);
    const geometry = await page
      .locator(".message-head")
      .evaluateAll((headers) =>
        headers.every((h) => {
          const bounds = h.getBoundingClientRect();
          const parts = [...h.children].map((e) => e.getBoundingClientRect());
          return (
            parts.every(
              (p) => p.left >= bounds.left - 1 && p.right <= bounds.right + 1,
            ) && parts.slice(1).every((p, i) => p.left >= parts[i].right - 1)
          );
        }),
      );
    expect(geometry, "Message header overlap at " + width).toBe(true);
    const topbarFits = await page.locator(".topbar").evaluate((bar) => {
      const b = bar.getBoundingClientRect();
      return [...bar.querySelectorAll("h1,.context")].every((el) => {
        const r = el.getBoundingClientRect();
        return (
          r.top >= b.top - 1 &&
          r.bottom <= b.bottom + 1 &&
          r.left >= b.left - 1 &&
          r.right <= b.right + 1
        );
      });
    });
    expect(topbarFits, "Conversation title clipped at " + width).toBe(true);

    expect(await page.locator(".message-meta").innerText()).toContain("1 s");
    const input = await page.locator("#prompt").boundingBox();
    if (input.y < 0 || input.y + input.height > height)
      throw Error("Composer out of viewport");
  }
  // Navigation must be a compact modal, preserving the actual conversation.
  await page.locator("#prompt").fill("Brouillon conservé pendant le menu");
  const conversationUrl = page.url();
  const contentScroll = await page.locator(".content").evaluate((el) => {
    el.scrollTop = 20;
    return el.scrollTop;
  });
  for (const [width, height] of [
    [320, 568],
    [360, 648],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const menu = page.locator("#navigation-menu");
    await expect(menu).toBeVisible();
    expect(page.url()).toBe(conversationUrl);
    await expect(menu.locator("a")).toHaveCount(9);
    await expect(menu.locator('[data-action="new-chat"]')).toHaveCount(0);
    await expect(menu.locator('[aria-current="page"]')).toHaveText(
      "Conversations",
    );
    expect(
      await menu.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    ).toBe(true);
    expect(
      await menu
        .locator(".navigation-body")
        .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    ).toBe(true);
    expect(
      await menu
        .locator(".navigation-grid a")
        .evaluateAll((els) =>
          els.every((el) => el.getBoundingClientRect().height >= 44),
        ),
    ).toBe(true);
    const rows = await menu.locator(".navigation-grid").evaluateAll((groups) =>
      groups.map((group) =>
        [...group.querySelectorAll("a")].map((a) => {
          const b = a.getBoundingClientRect();
          return { y: b.y, h: b.height };
        }),
      ),
    );
    expect(rows).toHaveLength(3);
    expect(rows.map((group) => group.length)).toEqual([3, 2, 3]);
    expect(rows[0][0].y).toBeLessThan(rows[1][0].y);
    expect(rows[1][0].y).toBeLessThan(rows[2][0].y);
    for (let i = 0; i < 14; i++) {
      await page.keyboard.press("Tab");
      expect(
        await menu.evaluate((el) => el.contains(document.activeElement)),
      ).toBe(true);
    }
    const logo = await page.locator(".app-header .masthead").boundingBox(),
      trigger = await page.locator(".menu-trigger").boundingBox();
    expect(logo.x + logo.width < trigger.x).toBe(true);
    if (width === 320) {
      await mkdir("qualification/ui/menu-layout", { recursive: true });
      await page.screenshot({
        path: "qualification/ui/menu-layout/menu-320.png",
      });
    }
    await page.keyboard.press("Escape");
    await expect(menu).not.toBeVisible();
    await expect(page.locator(".menu-trigger")).toBeFocused();
    await expect(page.locator("#prompt")).toHaveValue(
      "Brouillon conservé pendant le menu",
    );
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await expect
    .poll(() => page.locator(".content").evaluate((el) => el.scrollTop))
    .toBe(contentScroll);
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.mouse.click(2, 2);
  await expect(page.locator("#navigation-menu")).not.toBeVisible();
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.locator('#navigation-menu a[href^="#/S055"]').click();
  await expect(page.locator("#navigation-menu")).not.toBeVisible();
  await expect(page).toHaveURL(/S055/);
  await page.goto(conversationUrl);
  await expect(page.locator("#prompt")).toHaveValue(
    "Brouillon conservé pendant le menu",
  );
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.locator('#navigation-menu a[href^="#/S019"]').click();
  await page
    .getByRole("button", { name: "Nouvelle conversation", exact: true })
    .click();
  await expect(page.locator("#prompt")).toBeVisible();
  await expect(page).toHaveURL(/S021\?session=/);
  expect(page.url()).not.toBe(conversationUrl);
  await page.goto(conversationUrl);
  await expect(page.locator("#prompt")).toHaveValue(
    "Brouillon conservé pendant le menu",
  );
  // Very short viewports and enlarged text may scroll, but never hide destinations.
  await page.setViewportSize({ width: 568, height: 320 });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page
    .locator('#navigation-menu a[href^="#/S079"]')
    .scrollIntoViewIfNeeded();
  await expect(
    page.locator('#navigation-menu a[href^="#/S079"]'),
  ).toBeInViewport();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator("#notice.visible").waitFor({ state: "hidden" });
  await page.screenshot({
    path: "qualification/ui/menu-layout/conversation-320.png",
  });
  report.compactOverlayMenu = {
    unchangedUrlAndDraft: true,
    noScrollAtFiveViewports: true,
    focusTrapAndRestore: true,
    escapeAndBackdrop: true,
    shortViewportAccessible: true,
  };
  await page.evaluate(() => (location.hash = "/S115"));
  const chooser = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Fichier texte", exact: true })
    .click();
  await (
    await chooser
  ).setFiles({
    name: "qualification.md",
    mimeType: "text/markdown",
    buffer: Buffer.from("Contenu synthétique"),
  });
  await expect(
    page.getByRole("heading", { name: "qualification.md", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Revenir au message", exact: false })
    .click();
  await expect(page.locator(".attached-files")).toContainText(
    "qualification.md",
  );
  await page.locator(".attached-files [data-action=remove-file]").click();
  await expect(page.locator(".attached-files")).toHaveCount(0);
  report.textAttachmentWorks = true;
  await expect(page.locator("#notice")).not.toHaveClass(/visible/, {
    timeout: 7000,
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.screenshot({
    path: "qualification/ui/station/conversation-320.png",
  });
  await page.evaluate(() => (location.hash = "/S006"));
  await expect(page.locator("#navigation-menu")).toBeVisible();
  await page.screenshot({ path: "qualification/ui/station/menu-320.png" });
  await page.evaluate(() => (location.hash = "/S021"));
  await page.setViewportSize({ width: 360, height: 780 });
  await page.screenshot({
    path: "qualification/ui/station/conversation-fixture.png",
  });
  await page.evaluate(() => (location.hash = "/S006"));
  await expect(page.locator("#navigation-menu")).toBeVisible();
  await page.screenshot({ path: "qualification/ui/station/menu.png" });
  await page
    .getByRole("button", { name: "Fermer le menu", exact: true })
    .click();
  await page.evaluate(() => (location.hash = "/S003"));
  await expect(page.locator("#navigation-menu")).not.toBeVisible();
  await page.screenshot({ path: "qualification/ui/station/home-fixture.png" });
  await page.evaluate(
    () =>
      (location.hash = "/S039?mission=10000000-0000-4000-8000-000000000099"),
  );
  await expect(
    page.getByRole("heading", {
      name: "Aucune demande sélectionnée",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Réponse de qualification, sans appel modèle.", {
      exact: true,
    }),
  ).toHaveCount(0);
  report.missingMissionDoesNotShowAnother = true;
  await page.evaluate(() => (location.hash = "/S111"));
  await expect(
    page.getByRole("heading", {
      name: "Choisis un prompt à modifier",
      exact: true,
    }),
  ).toBeVisible();
  report.missingPromptHasSelectionState = true;
  await page.evaluate(() => (location.hash = "/S083"));
  await page
    .getByRole("button", {
      name: "Se déconnecter de ce navigateur",
      exact: true,
    })
    .click();
  await page.evaluate(() => (location.hash = "/S109"));
  await expect(page.locator(".prompt-item")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "J’ai déjà un compte", exact: true }),
  ).toBeVisible();
  report.logoutHidesPrivateData = true;
  await page.evaluate(() => (location.hash = "/S125"));
  await expect(
    page.getByRole("heading", { name: /Ce lien a expiré/ }),
  ).toBeVisible();
  report.expiredLinkHasRealPublicState = true;
  if (report.errors.length) throw Error("Browser/CSP errors");
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    "qualification/ui/station/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify({ ...report, routes: report.routes.length }));
