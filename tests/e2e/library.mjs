import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
const folder = process.env.NORA_SETTINGS_OUTPUT ?? "output/playwright/library";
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

const binary = new Uint8Array([0, 255, 1]),
  digest = createHash("sha256").update(binary).digest("hex");
const snapshot = {
  id: randomUUID(),
  sourceLabel:
    "Installation personnelle avec un nom long pour vérifier les retours à la ligne",
  createdAt: "2026-12-09T05:00:00Z",
  artifactCount: 4,
  byteCount: 3,
};
const artifactId = randomUUID(),
  conflictId = randomUUID();
const preview = {
  id: randomUUID(),
  snapshot,
  items: [
    {
      id: artifactId,
      name: "Skill avec un titre long pour vérifier les retours à la ligne sur petit écran",
      kind: "skill",
      scope: "profile",
      action: "create",
    },
    {
      id: randomUUID(),
      name: "Skill intégré",
      kind: "skill",
      scope: "profile",
      action: "same",
    },
    {
      id: conflictId,
      name: "Agent personnalisé avec ses instructions de validation détaillées",
      kind: "agent",
      scope: "profile",
      action: "conflict",
      reason: "Les permissions d’exécution actuelles sont conservées.",
    },
    {
      id: randomUUID(),
      name: "Personnalité du projet absent",
      kind: "assistant",
      scope: "project",
      action: "unavailable",
      reason: "Le projet doit être présent sur cette installation.",
    },
  ],
};
const manifest = {
  schema: "nora-library/v1",
  artifacts: [
    {
      id: artifactId,
      kind: "skill",
      name: "exemple",
      scope: "profile",
      metadata: {},
      dependencies: [],
      files: [{ path: "SKILL.md", digest, size: 3 }],
    },
  ],
};
let restoreBody,
  job,
  loseRestoreReply = true,
  firstRestoreId;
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
      return send({
        state: job
          ? job.status === "completed"
            ? "saved"
            : "restoring"
          : "saved",
        lastSavedAt: "2026-12-09T05:00:00Z",
        ...(job ? { job } : {}),
      });
    if (p === "/ui/library/snapshots")
      return send({ items: [snapshot], nextCursor: null });
    if (p === "/ui/library/preview") return send(preview);
    if (p === "/ui/library/restore") {
      restoreBody = req.postDataJSON();
      if (!firstRestoreId) firstRestoreId = restoreBody.id;
      else expect(restoreBody.id).toBe(firstRestoreId);
      job = {
        ...restoreBody,
        snapshotId: snapshot.id,
        status: "completed",
        applied: restoreBody.selected.map((id) => ({ id, key: "fixture" })),
        checkpointId: randomUUID(),
      };
      if (loseRestoreReply) {
        loseRestoreReply = false;
        return send({ error: { code: "LIBRARY_OUTCOME_UNKNOWN" } }, 503);
      }
      return send(job);
    }
    if (p === "/ui/library/snapshots/" + snapshot.id) return send({ manifest });
    if (p.includes("/blobs/"))
      return send({ base64: Buffer.from(binary).toString("base64") });
    if (p === "/ui/library/sync")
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
  await expect(page.locator(".library-card")).toContainText("Sauvegardé le");
  const initialDocuments = documentLoads;
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator("[data-action=library-open]").click();
    await expect(page.locator(".library-snapshot")).toHaveCount(1);
    await page.screenshot({ path: folder + "/history-" + width + ".png" });
    await page.locator("[data-action=library-preview]").click();
    await expect(page.locator(".library-choice")).toHaveCount(4);
    await expect(page.locator("[data-action=library-restore]")).toContainText(
      "(2)",
    );
    await expect(
      page.locator(".library-choice.unavailable input"),
    ).toBeDisabled();
    expect(
      await page
        .locator("#settings")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    expect(
      await page
        .locator(".overlay-body")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: folder + "/preview-" + width + ".png" });
    await page.locator("[data-action=library-select-none]").click();
    await expect(page.locator("[data-action=library-restore]")).toBeDisabled();
    await page.locator("[data-action=library-select-all]").click();
    await expect(page.locator("[data-action=library-restore]")).toContainText(
      "(3)",
    );
    await page.locator("#settings [data-action=close-panel]").click();
  }
  report.checks.fourWidthsNoHorizontalOverflowAndExplicitConflicts = true;
  await page.locator("[data-action=library-open]").click();
  await page.locator("[data-action=library-preview]").click();
  await page.locator("[data-action=library-select-all]").click();
  await page.locator("[data-action=library-restore]").click();
  await expect(page.locator("#settings [role=alert]")).toBeVisible();
  await page.locator("[data-action=library-restore]").click();
  await expect(page.locator(".library-job")).toContainText(
    "Restauration terminée",
  );
  expect(restoreBody.replacements).toEqual([conflictId]);
  expect(restoreBody.selected).toHaveLength(3);
  await expect(page.locator("[data-action=library-preview]")).toContainText(
    "point de retour",
  );
  await page.screenshot({ path: folder + "/completed.png" });
  report.checks.restoreSelectionReplacementAndCheckpoint = true;
  report.checks.lostRestoreReplyRetainsOperationId = true;
  await page.locator("[data-action=library-back]").click();
  const downloading = page.waitForEvent("download");
  await page.locator("[data-action=library-download]").click();
  const downloaded = await downloading;
  expect(downloaded.suggestedFilename()).toMatch(/nora-bibliotheque-.*\.zip/);
  const bytes = await readFile(await downloaded.path());
  const { unzipSync } = await import("fflate"),
    archive = unzipSync(bytes);
  expect([...archive["artifacts/" + artifactId + "/SKILL.md"]]).toEqual([
    ...binary,
  ]);
  expect(
    JSON.parse(new TextDecoder().decode(archive["manifest.json"])),
  ).toEqual(manifest);
  report.checks.portableZipExactBinary = true;
  await page.locator("#settings [data-action=close-panel]").click();
  await page.getByRole("tab", { name: "Notifications", exact: true }).click();
  await page.getByRole("tab", { name: "Général", exact: true }).click();
  expect(documentLoads).toBe(initialDocuments);
  report.checks.settingsTabsStillLocal = true;
  await page.locator("[data-action=library-open]").click();
  let lateDownloads = 0;
  page.on("download", () => lateDownloads++);
  await page.evaluate(() => {
    const original = crypto.subtle.digest.bind(crypto.subtle);
    Object.defineProperty(crypto.subtle, "digest", {
      configurable: true,
      value: async (...args) => {
        window.__digestWaiting = true;
        await new Promise((resolve) => (window.__releaseDigest = resolve));
        return original(...args);
      },
    });
  });
  await page.locator("[data-action=library-download]").click();
  await page.waitForFunction(() => window.__digestWaiting);
  logged = false;
  await page.evaluate(() => {
    document.dispatchEvent(new Event("nora-auth-expired"));
    window.__releaseDigest();
  });
  await page.waitForTimeout(300);
  expect(lateDownloads).toBe(0);
  report.checks.noLateDownloadAfterLogout = true;
  expect(errors).toEqual([]);
  expect(unknown).toEqual([]);
  expect(report.missionWrites).toBe(0);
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
