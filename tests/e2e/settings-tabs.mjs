import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
const folder =
  process.env.NORA_SETTINGS_OUTPUT ?? "output/playwright/settings-tabs";
await mkdir(folder, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    const file = path.resolve(
      "apps/web/dist",
      "." + fixturePath(new URL(req.url, "http://fixture").pathname),
    );
    if (!file.startsWith(path.resolve("apps/web/dist") + path.sep))
      throw Error();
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
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch();
const owner = randomUUID(),
  session = randomUUID(),
  mission = randomUUID();
const item = {
  id: mission,
  sessionId: session,
  workspace: "demo",
  prompt: "Demande de qualification avec un titre long pour vérifier la liste",
  displayPrompt:
    "Demande de qualification avec un titre long pour vérifier la liste",
  status: "succeeded",
  result: "Réponse visible",
  createdAt: "2026-12-09T05:00:00Z",
  updatedAt: "2026-12-09T05:00:01Z",
  engine: { provider: "chatgpt", model: "fixture", effort: "low" },
  cancelRequested: false,
};
const missions = [item],
  sessions = sessionFixture(missions);

let version = 1,
  failProfileReads = false,
  profileData = { prompts: [], preferences: { name: "Fixture" }, archived: [] },
  logged = true,
  engineReady = true,
  model = "fixture",
  modelWrites = 0,
  notifWrites = 0,
  deviceWrites = 0,
  conflict = false,
  lose = false;
let pref = {
  version: 1,
  value: { completed: true, failed: true, attention: true, pushEnabled: true },
};
const unknown = [],
  errors = [],
  report = {
    passed: false,
    fixtureOnly: true,
    modelCalls: 0,
    missionWrites: 0,
    checks: {},
    errors,
  };
function engine() {
  return {
    ready: engineReady,
    required: !engineReady,
    available: engineReady,
    version: "0.fixture",
    profile: engineReady
      ? {
          provider: "chatgpt",
          model,
          effort: "low",
          name: "Fixture",
          timezone: "UTC",
        }
      : null,
    providers: [
      { id: "chatgpt", name: "ChatGPT", configured: true, connected: true },
    ],
    login: null,
  };
}
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.addInitScript(() => {
    window.__permissionCalls = 0;
    window.__subscribeCalls = 0;
    Object.defineProperty(window, "Notification", {
      configurable: true,
      value: {
        permission: "default",
        requestPermission: () => {
          window.__permissionCalls++;
          return new Promise((r) => {
            window.__resolvePermission = r;
          });
        },
      },
    });
    Object.defineProperty(window, "PushManager", {
      configurable: true,
      value: function () {},
    });
    const reg = {
      pushManager: {
        getSubscription: async () => null,
        subscribe: async () => {
          window.__subscribeCalls++;
          return {
            endpoint: "https://push.example.test/fixture",
            toJSON: () => ({ keys: { p256dh: "key", auth: "fixture" } }),
            unsubscribe: async () => true,
          };
        },
      },
    };
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register: async () => reg, ready: Promise.resolve(reg) },
    });
  });
  await context.route("**/ui/**", async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      p = u.pathname,
      method = req.method();
    const send = (json, status = 200) => route.fulfill({ status, json });
    if (p === "/ui/library/status")
      return send({ state: "saved", lastSavedAt: "2026-12-09T05:00:00Z" });
    if (p === "/ui/session")
      return send({
        authenticated: logged,
        accountRequired: true,
        profilePreferences: true,
        profileManagement: true,
        configured: true,
        ...(logged
          ? {
              account: {
                id: owner,
                email: "profil-avec-une-adresse-vraiment-longue@exemple.test",
              },
            }
          : {}),
      });
    if (p === "/ui/logout") {
      logged = false;
      return send({ ok: true });
    }
    if (p === "/ui/profiles")
      return send({
        items: [
          {
            id: owner,
            email: "profil-avec-une-adresse-vraiment-longue@exemple.test",
          },
        ],
      });
    if (p === "/ui/preferences")
      return failProfileReads
        ? send({ error: { code: "PROFILE_UNAVAILABLE" } }, 503)
        : send({ version, data: profileData });
    if (p === "/ui/preferences/operations" && method === "POST") {
      const b = req.postDataJSON();
      expect(b.operation.type).toBe("preferences");
      profileData.preferences = {
        ...profileData.preferences,
        ...b.operation.patch,
      };
      version++;
      return send({ version, data: profileData });
    }
    if (p === "/ui/diagnostic")
      return send({
        database: true,
        free: 3000000000,
        total: 18000000000,
        update: null,
      });
    if (p === "/ui/engine") return send(engine());
    if (p === "/ui/engine/save") {
      model = req.postDataJSON().model;
      modelWrites++;
      return send(engine());
    }
    if (p === "/ui/engine/models")
      return send(
        ["fixture", "fixture-long-model-selected-by-default"].map((id) => ({
          id,
          name: id,
          efforts: ["low"],
          defaultEffort: "low",
          isDefault: id === model,
          source: "fixture",
          tools: true,
        })),
      );
    if (p === "/ui/notifications/preferences") {
      if (method === "PUT") {
        const b = req.postDataJSON();
        notifWrites++;
        if (conflict) {
          conflict = false;
          pref.version++;
          return send({ error: { code: "CONFLICT" } }, 409);
        }
        expect(b.expectedVersion).toBe(pref.version);
        pref = { version: pref.version + 1, value: b.value };
        if (lose) {
          lose = false;
          return send({ error: { code: "UNAVAILABLE" } }, 503);
        }
      }
      return send(pref);
    }
    if (p === "/ui/push/key")
      return send({ available: true, publicKey: "B" + "a".repeat(86) });
    if (p === "/ui/push/browser") {
      if (method !== "GET") deviceWrites++;
      return send({ active: false, devices: 0, lastTest: null });
    }
    if (p === "/ui/missions") {
      if (method !== "GET") report.missionWrites++;
      return send({
        items: missions.filter(
          (m) =>
            !u.searchParams.get("sessionId") ||
            m.sessionId === u.searchParams.get("sessionId"),
        ),
        nextAfter: null,
      });
    }
    if (p === "/ui/data/status") return send({ services: [] });
    if (p === "/ui/capabilities")
      return send({ version: 1, engine: { name: "codex" } });
    if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
    if (await sessions(route)) return;
    unknown.push(p);
    return send({ error: { code: "UNKNOWN_FIXTURE" } }, 404);
  });
  const page = await context.newPage();
  const loadedVersions = new Set();
  let documentLoads = 0;
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.isNavigationRequest()) documentLoads++;
    if (
      url.pathname.startsWith("/assets/") &&
      /\.(?:js|mjs)$/.test(url.pathname)
    )
      loadedVersions.add(url.searchParams.get("v"));
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin + "/reglages?conversation=" + session);
  await expect(page.locator("#preferences-form")).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(3);
  for (const [path, name] of [
    ["/reglages", "Général"],
    ["/reglages/notifications", "Notifications"],
    ["/reglages/systeme", "Système"],
  ]) {
    const link = page.getByRole("tab", { name, exact: true });
    await expect(link).toHaveAttribute(
      "href",
      `${path}?conversation=${session}`,
    );
    expect(await link.evaluate((node) => node.tagName)).toBe("A");
    await expect(link).not.toHaveAttribute("data-action", /./);
  }
  report.checks.realSectionLinksPreserveConversation = true;
  // Cold entry and repeated document reloads resolve the section from the path.
  const cold = await context.newPage();
  for (const [path, name] of [
    ["/reglages", "Général"],
    ["/reglages/notifications", "Notifications"],
    ["/reglages/systeme", "Système"],
  ]) {
    await cold.goto(origin + path + "?conversation=" + session);
    for (let reload = 0; reload < 3; reload++) {
      await expect(
        cold.getByRole("tab", { name, exact: true }),
      ).toHaveAttribute("aria-selected", "true");
      expect(new URL(cold.url()).pathname).toBe(path);
      if (reload < 2) await cold.reload();
    }
  }
  for (const [url, path, name] of [
    [
      "/reglages?onglet=notifications",
      "/reglages/notifications",
      "Notifications",
    ],
    ["/reglages?onglet=system", "/reglages/systeme", "Système"],
    [
      "/#/S079?onglet=notifications",
      "/reglages/notifications",
      "Notifications",
    ],
    [
      "/reglages/notifications?onglet=system",
      "/reglages/notifications",
      "Notifications",
    ],
  ]) {
    await cold.goto(origin + url);
    await expect(cold.getByRole("tab", { name, exact: true })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(new URL(cold.url()).pathname).toBe(path);
  }
  await cold.close();
  report.checks.coldSectionPathsRepeatedReloadsAndLegacyQueries = true;

  const initialDocuments = documentLoads;
  await page.getByRole("tab", { name: "Notifications", exact: true }).click();
  await expect(page.locator("#notification-settings-form")).toBeVisible();
  await page.getByRole("tab", { name: "Général", exact: true }).click();
  await expect(page.locator("#preferences-form")).toBeVisible();
  expect(documentLoads).toBe(initialDocuments);
  report.checks.localSelectionKeepsDocument = true;

  // Native links still navigate if no application click handler gets the event.
  await page.evaluate(() =>
    document.addEventListener(
      "click",
      (event) => event.stopImmediatePropagation(),
      { capture: true, once: true },
    ),
  );
  await Promise.all([
    page.waitForNavigation(),
    page.getByRole("tab", { name: "Notifications", exact: true }).click(),
  ]);
  await expect(page.locator("#notification-settings-form")).toBeVisible();
  expect(documentLoads).toBe(initialDocuments + 1);
  expect(new URL(page.url()).searchParams.get("conversation")).toBe(session);
  report.checks.nativeNavigationWithoutApplicationClickHandlers = true;

  // Normal tab selection has no dependency on the Window event relay.
  await page.evaluate(() => {
    window.__settingsDispatch = window.dispatchEvent;
    window.dispatchEvent = function (event) {
      if (event.type === "nora-routechange")
        throw Error("Window relay unavailable");
      return window.__settingsDispatch.call(this, event);
    };
  });
  await page.getByRole("tab", { name: "Système", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: "Système", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  expect(documentLoads).toBe(initialDocuments + 1);
  await page.evaluate(() => {
    window.dispatchEvent = window.__settingsDispatch;
  });
  report.checks.directControllerWithoutWindowRelay = true;

  // An unavailable controller still uses the real section path natively.
  await page.evaluate(async () => {
    const settings = await import(
      document.scripts[0].src.replace("/main.js", "/settings.js")
    );
    settings.initSettingsNavigation(() => {});
  });
  await Promise.all([
    page.waitForNavigation(),
    page.getByRole("tab", { name: "Notifications", exact: true }).click(),
  ]);
  await expect(
    page.getByRole("tab", { name: "Notifications", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  expect(documentLoads).toBe(initialDocuments + 2);
  report.checks.nativeFallbackWhenLocalRenderDoesNotRun = true;

  const [popup] = await Promise.all([
    context.waitForEvent("page"),
    page
      .getByRole("tab", { name: "Notifications", exact: true })
      .click({ modifiers: ["ControlOrMeta"] }),
  ]);
  await expect(popup.locator("#notification-settings-form")).toBeVisible();
  expect(new URL(popup.url()).searchParams.get("conversation")).toBe(session);
  await popup.close();
  report.checks.modifiedClickOpensIndependentSection = true;
  await page.getByRole("tab", { name: "Général", exact: true }).click();
  await expect(page.locator("#preferences-form")).toBeVisible();
  const { version: buildVersion } = JSON.parse(
    await readFile("apps/web/dist/build.json", "utf8"),
  );
  expect([...loadedVersions]).toEqual([buildVersion]);
  report.checks.loadedModuleGraphHasOneVersion = true;

  failProfileReads = true;
  await page.getByRole("tab", { name: "Notifications", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: "Notifications", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#notification-settings-form")).toBeVisible();
  await page.getByRole("tab", { name: "Système", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: "Système", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Général", exact: true }).click();
  await expect(page.locator("#preferences-form")).toBeVisible();
  failProfileReads = false;
  report.checks.tabsDoNotDependOnProfileService = true;

  await expect(page.getByText("Ma session", { exact: true })).toHaveCount(0);
  await expect(
    page.getByText("Moteur et capacités", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.locator(".settings-session [data-action=logout]"),
  ).toBeVisible();
  await page
    .getByLabel("Prénom", { exact: true })
    .fill("Prénom conservé entre les onglets");
  await page.getByRole("tab", { name: "Notifications", exact: true }).click();
  await expect(page).toHaveURL(/\/reglages\/notifications/);
  await expect(
    page.locator("#settings-notification-panel #notification-settings-form"),
  ).toBeVisible();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(await page.evaluate(() => window.__permissionCalls)).toBe(0);
  await page.locator('[name="completed"]').uncheck();
  await page.getByRole("tab", { name: "Général", exact: true }).click();
  await expect(page.getByLabel("Prénom", { exact: true })).toHaveValue(
    "Prénom conservé entre les onglets",
  );
  await page.getByRole("tab", { name: "Notifications", exact: true }).click();
  await expect(page.locator('[name="completed"]')).not.toBeChecked();
  lose = true;
  await page.locator('[data-action="notification-save"]').click();
  await expect(page.locator('[name="completed"]')).not.toBeChecked();
  await expect.poll(() => pref.value.completed).toBe(false);
  await expect(page.locator("#notification-settings-form")).not.toHaveAttribute(
    "inert",
    "",
  );
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(notifWrites).toBe(1);
  await page.locator('[name="attention"]').uncheck();
  conflict = true;
  await page.locator('[data-action="notification-save"]').click();
  await expect(
    page.locator('[data-action="notification-reread"]'),
  ).toBeVisible();
  await expect(
    page.locator('[data-action="notification-save"]'),
  ).toBeDisabled();
  await expect(page.locator('[name="attention"]')).not.toBeChecked();
  await page.locator('[data-action="notification-reread"]').click();
  await page.locator('[data-action="notification-save"]').click();
  await expect.poll(() => pref.value.attention).toBe(false);
  await expect(page.locator('[data-action="notification-save"]')).toBeEnabled();
  await page.locator('[data-action="notification-device"]').click();
  await expect
    .poll(() => page.evaluate(() => window.__permissionCalls))
    .toBe(1);
  await page.getByRole("tab", { name: "Général", exact: true }).click();
  await expect(page.locator("#preferences-form")).toBeVisible();
  await page.evaluate(() => window.__resolvePermission("granted"));
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  expect(await page.evaluate(() => window.__subscribeCalls)).toBe(0);
  expect(deviceWrites).toBe(0);
  report.checks.inlineNotificationsDraftConflictLostReplyAndLatePermission = true;
  await page.getByRole("tab", { name: "Général", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("tab", { name: "Notifications", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("End");
  await expect(
    page.getByRole("tab", { name: "Système", exact: true }),
  ).toBeFocused();
  await page.getByRole("tab", { name: "Notifications", exact: true }).focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#notification-settings-form")).toBeVisible();
  const keyboardDocuments = documentLoads;
  await page.keyboard.press("Enter");
  expect(documentLoads).toBe(keyboardDocuments);
  await page.getByRole("tab", { name: "Système", exact: true }).click();
  report.checks.linksSupportSpaceAndEnter = true;
  await expect(page.locator(".provider-connection")).toHaveCount(1);
  await expect(page.locator(".settings-diagnostic")).not.toHaveAttribute(
    "open",
    "",
  );
  await page.locator(".settings-diagnostic summary").click();
  await expect(page.locator(".settings-diagnostic")).toContainText("0.fixture");
  await page
    .getByRole("button", { name: "Modifier le modèle par défaut", exact: true })
    .click();
  await expect(page.locator("#settings.model-picker")).toBeVisible();
  await page
    .locator(
      '[data-action="model-pick"][data-model="fixture-long-model-selected-by-default"]',
    )
    .click();
  await page
    .getByRole("button", { name: "Définir par défaut", exact: true })
    .click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(modelWrites).toBe(1);
  expect(missions[0].engine.model).toBe("fixture");
  await expect(page.locator(".settings-option").first()).toContainText(model);
  await page
    .getByRole("button", { name: "Modifier le mode par défaut", exact: true })
    .click();
  await expect(page.locator("#settings")).toBeVisible();
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  report.checks.tabsKeyboardAndDefaultsKeepExistingConversation = true;
  await page.getByRole("tab", { name: "Général", exact: true }).click();
  await expect(page.getByLabel("Prénom", { exact: true })).toHaveValue(
    "Prénom conservé entre les onglets",
  );
  await page.locator('#preferences-form [name="reduceMotion"]').check();
  await page.locator("#preferences-form .button.primary").click();
  await expect
    .poll(() => profileData.preferences.name)
    .toBe("Prénom conservé entre les onglets");
  await expect(page.locator("#notice")).toHaveText("Préférences enregistrées.");
  await page.reload();
  await expect(page.getByLabel("Prénom", { exact: true })).toHaveValue(
    profileData.preferences.name,
  );
  await expect(
    page.locator('#preferences-form [name="reduceMotion"]'),
  ).toBeChecked();
  await page
    .getByRole("button", { name: "Changer de profil", exact: true })
    .click();
  await expect(page.locator("#settings")).toContainText("Profils Nora");
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  report.checks.generalSaveReloadAndProfileDialog = true;
  for (const legacy of [
    "/reglages/session",
    "/reglages/moteur",
    "/#/S083",
    "/#/S085",
  ]) {
    await page.goto(origin + legacy);
    const system = legacy.includes("moteur") || legacy.includes("S085");
    await expect(page).toHaveURL(
      origin + (system ? "/reglages/systeme" : "/reglages"),
    );
    await expect(
      page.getByRole("tab", {
        name: system ? "Système" : "Général",
        exact: true,
      }),
    ).toHaveAttribute("aria-selected", "true");
  }
  report.checks.legacyBookmarksResolveToOnePage = true;
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 680 ? 844 : 1000 });
    await page.goto(origin + "/reglages");
    for (const [tab, name] of [
      ["general", "Général"],
      ["notifications", "Notifications"],
      ["system", "Système"],
    ]) {
      await page.getByRole("tab", { name, exact: true }).click();
      await expect(
        page.getByRole("tab", { name, exact: true }),
      ).toHaveAttribute("aria-selected", "true");
      if (tab === "notifications")
        await expect(page.locator("#notification-settings-form")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(
        (await page.locator("#settings-toolbar").boundingBox()).height,
      ).toBeLessThanOrEqual(40);
      await page.screenshot({
        path: folder + "/" + tab + "-" + width + ".png",
      });
    }
  }
  report.checks.threeCompactSectionsFourFormats = true;
  engineReady = false;
  await page.goto(origin + "/reglages");
  await expect(page.locator("#preferences-form")).toBeVisible();
  report.checks.settingsRemainAvailableWithoutEngine = true;
  await page.locator(".settings-session [data-action=logout]").click();
  await expect.poll(() => logged).toBe(false);
  await expect(page.locator("#preferences-form")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#preferences-form")).toHaveCount(0);
  expect(report.missionWrites).toBe(0);
  expect(errors).toEqual([]);
  expect(unknown).toEqual([]);
  report.checks.directLogoutAndReloadNoPrivateForm = true;
  report.passed = true;
} catch (e) {
  report.failure = String(e);
  throw e;
} finally {
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  await browser.close();
  await new Promise((r) => server.close(r));
}
console.log(JSON.stringify(report));
