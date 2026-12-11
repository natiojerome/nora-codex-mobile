import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import Fastify from "fastify";
import { ZodError } from "zod";
import { devTeam } from "../../dist/server/core/dev-team.js";
import {
  resolveDevTeam,
  teamSkills,
  resolveTeamSkills,
} from "../../dist/server/core/dev-team-settings.js";
import { registerDevTeam } from "../../dist/server/interfaces/http/dev-team.js";
import { RequestProfile } from "../../dist/server/modules/storage/postgres/profile-scope.js";
import { DomainError } from "../../dist/server/contracts/mission.js";
import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
const folder = "output/playwright/team-catalog",
  live = process.argv.includes("--https");
if (live && !process.argv.includes("--read-only"))
  throw Error("Read-only verification required");
let credential;
if (live) {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  credential = JSON.parse(raw);
  raw = "";
}
const server = createServer(async (req, res) => {
  try {
    const file = path.resolve(
      "apps/web/dist",
      "." + fixturePath(new URL(req.url, "http://local").pathname),
    );
    if (!file.startsWith(path.resolve("apps/web/dist") + path.sep))
      return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".webp": "image/webp",
        ".ttf": "font/ttf",
      }[path.extname(file)] ?? "application/octet-stream",
    );
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = live
    ? "https://dev.natio.re"
    : "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true }),
  scope = new RequestProfile(),
  api = Fastify();
const A = "00000000-0000-4000-8000-000000000001",
  B = "00000000-0000-4000-8000-000000000002",
  docs = new Map(),
  receipts = new Map();
const get = (owner) => {
  if (!docs.has(owner)) docs.set(owner, { version: 0, overrides: {} });
  const d = docs.get(owner),
    all = resolveDevTeam(d.overrides, true);
  return {
    version: d.version,
    management: true,
    availableSkills: resolveTeamSkills(d.overrides),
    agents: all.filter((a) => !a.deleted),
    archived: all.filter((a) => a.deleted),
  };
};
let nativeBody =
    "---\nname: qa-edit\ndescription: Méthode de vérification\n---\n\nContrôler le résultat.\n",
  nativeRevision = "b".repeat(64),
  nativeLost = true;
const nativeReceipts = new Set();
let commits = 0,
  conflictCreate = true,
  lostCreate = true,
  lostDelete = true,
  failReceipt = false;
const team = {
  read: async (owner) => get(owner),
  write: async () => {
    throw Error("Legacy write not expected");
  },
  receipt: async (owner, key) => ({ applied: receipts.has(owner + ":" + key) }),
  apply: async (owner, key, op) => {
    const digest = JSON.stringify(op),
      old = receipts.get(owner + ":" + key);
    if (old) {
      if (old !== digest)
        throw new DomainError("CONFLICT", "Identifiant déjà utilisé");
      return get(owner);
    }
    const d = docs.get(owner) ?? { version: 0, overrides: {} };
    docs.set(owner, d);
    if (conflictCreate && op.type === "create") {
      conflictCreate = false;
      d.version++;
    }
    if (d.version !== op.expectedVersion)
      throw new DomainError("CONFLICT", "Version concurrente");
    const current = resolveDevTeam(d.overrides, true).find(
      (a) => a.id === op.agentId,
    );
    if (op.type === "skill") {
      d.overrides.$skills = {
        ...d.overrides.$skills,
        [op.skillName]: op.value,
      };
    } else if (op.type === "create") {
      if (current) throw new DomainError("CONFLICT", "Déjà créé");
      d.overrides[op.agentId] = { ...op.value, deleted: false };
    } else {
      if (!current) throw new DomainError("NOT_FOUND", "Absent");
      d.overrides[op.agentId] =
        op.type === "update"
          ? { ...d.overrides[op.agentId], ...op.value }
          : {
              enabled: current.enabled,
              personality: current.personality,
              skills: current.selectedSkills,
              ...d.overrides[op.agentId],
              deleted: op.type === "delete",
            };
    }
    d.version++;
    commits++;
    receipts.set(owner + ":" + key, digest);
    return get(owner);
  },
};
api.setErrorHandler((e, _req, res) =>
  res
    .code(
      e instanceof ZodError
        ? 400
        : e instanceof DomainError && e.code === "CONFLICT"
          ? 409
          : 503,
    )
    .send({ error: { code: e instanceof DomainError ? e.code : "INVALID" } }),
);
registerDevTeam(api, team, scope);
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  businessWrites: 0,
  errors: [],
  checks: {},
  screens: [],
};
let qaContext;
const engineProfile = {
    provider: "chatgpt",
    model: "fixture",
    effort: "low",
    name: "Alice",
    timezone: "Indian/Reunion",
  },
  sessions = sessionFixture([], () => engineProfile);
function backend(owner) {
  return async (r) => {
    const url = new URL(r.request().url()),
      p = url.pathname,
      method = r.request().method(),
      send = (v, status = 200) =>
        r.fulfill({
          status,
          contentType: "application/json",
          body: JSON.stringify(v),
        });
    if (p === "/ui/account")
      return send({
        accountRequired: true,
        configured: true,
        authenticated: true,
        account: {
          id: owner,
          email: owner === A ? "alice@example.test" : "bob@example.test",
        },
        services: [],
        profilePreferences: false,
      });
    if (p === "/ui/engine")
      return send({
        ready: true,
        required: false,
        available: true,
        profile: engineProfile,
        providers: [{ id: "chatgpt", connected: true, configured: true }],
      });
    if (await sessions(r)) return;
    if (p === "/ui/team" || p.startsWith("/ui/team/operations")) {
      if (p.includes("/operations/") && failReceipt) {
        failReceipt = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      const data = method === "GET" ? undefined : r.request().postDataJSON();
      const response = await new Promise((resolve, reject) =>
        scope.run(
          owner,
          () =>
            void api
              .inject({
                method,
                url: p.replace("/ui/", "/v1/"),
                ...(data ? { payload: data } : {}),
              })
              .then(resolve, reject),
        ),
      );
      if (
        method === "POST" &&
        response.statusCode === 200 &&
        data.operation.type === "create" &&
        lostCreate
      ) {
        lostCreate = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      if (
        method === "POST" &&
        response.statusCode === 200 &&
        data.operation.type === "delete" &&
        lostDelete
      ) {
        lostDelete = false;
        failReceipt = true;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      return r.fulfill({
        status: response.statusCode,
        contentType: "application/json",
        body: response.body,
      });
    }
    if (p === "/ui/skills")
      return send({
        workspace: "demo",
        revision: "c".repeat(64),
        items: [
          {
            id: "a".repeat(64),
            name: "qa-edit",
            description: "Méthode de vérification",
            scope: "user",
            enabled: true,
          },
        ],
        warnings: 0,
        truncated: false,
      });
    if (p === "/ui/skills/content") {
      const item = {
        id: "a".repeat(64),
        name: "qa-edit",
        description: "Méthode de vérification",
        scope: "user",
        enabled: true,
      };
      if (method === "POST") {
        const input = r.request().postDataJSON();
        if (!nativeReceipts.has(input.operationId)) {
          if (input.revision !== nativeRevision)
            return send({ error: { code: "CONFLICT" } }, 409);
          nativeBody = input.markdown;
          nativeRevision = "d".repeat(64);
          nativeReceipts.add(input.operationId);
          if (nativeLost) {
            nativeLost = false;
            return send({ error: { code: "UNAVAILABLE" } }, 503);
          }
        }
      }
      return send({
        item,
        markdown: nativeBody,
        revision: nativeRevision,
        editable: true,
      });
    }
    if (p === "/ui/missions") return send({ items: [], nextAfter: null });
    if (p === "/ui/capabilities")
      return send({
        version: 1,
        engine: { name: "codex" },
        voice: false,
        interactiveApprovals: false,
      });
    if (p === "/ui/profile/status") return send({ preferencesRequired: false });
    if (p === "/ui/quotas") return send({ available: false });
    if (p === "/ui/session") return send({ authenticated: true });
    if (p === "/ui/logout") return send({ authenticated: false });
    if (method === "GET") return send({ error: { code: "UNAVAILABLE" } }, 503);
    throw Error("Unexpected business write: " + p);
  };
}
try {
  await mkdir(folder, { recursive: true });
  qaContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    acceptDownloads: true,
  });
  if (live) {
    await qaContext.addCookies([
      {
        name: "__Host-nora-session",
        value: credential.token,
        domain: "dev.natio.re",
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "Strict",
      },
    ]);
    credential.token = "";
    const release = await (
      await qaContext.request.get(origin + "/release.json")
    ).json();
    for (const [file, hash] of Object.entries(release.assetsSha256)) {
      expect(
        createHash("sha256")
          .update(await readFile("apps/web/dist/" + file))
          .digest("hex"),
      ).toBe(hash);
      expect(
        createHash("sha256")
          .update(
            await (await qaContext.request.get(origin + "/" + file)).body(),
          )
          .digest("hex"),
      ).toBe(hash);
    }
    report.assetsMatchBuild = Object.keys(release.assetsSha256).length;
  }
  await qaContext.route("**/ui/**", backend(A));
  const page = await qaContext.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.clock.install();
  await page.goto(origin + "/agents");
  await expect(
    page.getByRole("button", { name: "Profil de Iris", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Ajouter un agent", exact: true })
    .click();
  await page.locator('[name="name"]').fill("Alex");
  await page.locator('[name="role"]').fill("Analyse et données");
  await page.locator('[name="avatar"][value="jules"]').check();
  await page.getByRole("button", { name: "Style", exact: true }).click();
  await page.getByText("Instructions avancées", { exact: true }).click();
  for (const [field, value] of Object.entries({
    mission: "Analyser les données avec preuves",
    activation: "Pour une analyse bornée",
    deliverables: "Rapport et sources",
    validation: "Calculs reproductibles",
  }))
    await page.locator('[name="guide-' + field + '"]').fill(value);
  await page
    .getByRole("button", { name: "Outils et skills", exact: true })
    .click();
  await page.locator('[name="team-skill"][value="dev-backend"]').check();
  await page
    .getByRole("button", { name: "Créer l’agent", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Relire la version actuelle",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Relire la version actuelle", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Créer l’agent", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Créer l’agent", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Profil de Alex", exact: true }),
  ).toBeVisible();
  expect(commits).toBe(1);
  const id = get(A).agents.find((a) => a.name === "Alex").id;
  report.checks.createConflictAndLostReplySingleIdentity = true;
  await page
    .getByRole("button", { name: "Profil de Alex", exact: true })
    .click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    await expect(page.locator(".agent-profile-hero")).toContainText("Alex");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const file = folder + "/profile-" + width + ".png";
    await page.screenshot({ path: file });
    report.screens.push(file);
  }
  report.checks.specialistProfileBeforeEditingFourFormats = true;
  await page
    .getByRole("button", { name: "Modifier le profil", exact: true })
    .click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    for (const tab of ["Profil", "Style", "Outils et skills", "Exécution"]) {
      await page.getByRole("button", { name: tab, exact: true }).click();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const box = await page.locator("#settings").boundingBox();
      expect(box.width).toBeLessThanOrEqual(width);
      const file = folder + "/editor-" + tab + "-" + width + ".png";
      await page.screenshot({ path: file });
      report.screens.push(file);
    }
  }
  report.checks.fourFormatsTabsAndNoOverflow = true;
  report.checks.toolServicesEditable = true;
  await page
    .getByRole("button", { name: "Outils et skills", exact: true })
    .click();
  await page.locator('[name="team-tool-service"][value="billing"]').check();
  await page.locator('[name="team-tool-service"][value="mail"]').check();
  await page.getByRole("button", { name: "Exécution", exact: true }).click();
  await page.locator('[name="executionPolicy"]').selectOption("read-only");
  await page.getByRole("button", { name: "Profil", exact: true }).click();
  await page.locator('[name="name"]').fill("Alex précis");
  await page.getByRole("button", { name: "Style", exact: true }).click();
  await page
    .locator('[name="personality"]')
    .fill("Curieux, concret, sources obligatoires.");
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exporter AGENTS.md", exact: true })
    .click();
  expect((await download).suggestedFilename()).toBe("AGENTS.md");
  docs.get(A).version++;
  docs.get(A).overrides[id].definition.guide.mission =
    "Mission concurrente à comparer";
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page
    .getByRole("button", { name: "Relire la version actuelle", exact: true })
    .click();
  await expect(page.locator(".team-latest")).toContainText(
    "Mission concurrente à comparer",
  );
  await page
    .getByRole("button", { name: "Conserver mon édition", exact: true })
    .click();
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  report.checks.updateConflictShowsCompleteCurrentProfile = true;
  await expect(page.locator(".agent-profile-hero")).toBeVisible();
  expect(docs.get(A).overrides[id].executionPolicy).toBe("read-only");
  expect(docs.get(A).overrides[id].toolServices).toEqual(["billing", "mail"]);
  await expect(page.locator(".agent-profile-sections")).toContainText(
    "Lecture seule",
  );
  report.checks.executionLimitPersistsAndAppearsInProfile = true;
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Profil de Alex précis", exact: true }),
  ).toBeVisible();
  const fresh = await browser.newContext();
  await fresh.route("**/ui/**", backend(A));
  const clean = await fresh.newPage();
  await clean.goto(origin + "/agents");
  await expect(
    clean.getByRole("button", { name: "Profil de Alex précis", exact: true }),
  ).toBeVisible();
  await fresh.close();
  report.checks.editExportAndCleanBrowserPersistence = true;
  await page
    .getByRole("button", { name: "Profil de Alex précis", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Modifier le profil", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Supprimer de mon équipe", exact: true })
    .click();
  const before = commits;
  await page.keyboard.press("Escape");
  expect(commits).toBe(before);
  await page
    .getByRole("button", { name: "Profil de Alex précis", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Modifier le profil", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Supprimer de mon équipe", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Supprimer de mon équipe", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Vérifier l’enregistrement",
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", {
      name: "Une modification reste à vérifier",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Vérifier l’enregistrement", exact: true })
    .click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(get(A).agents.some((a) => a.id === id)).toBe(false);
  await page.getByRole("button", { name: /Profils supprimés/ }).click();
  await page
    .locator('[data-action="team-restore"][data-agent="' + id + '"]')
    .click();
  await page.getByRole("button", { name: "Restaurer", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Profil de Alex précis", exact: true }),
  ).toBeVisible();
  expect(get(A).agents.find((a) => a.id === id).personality).toBe(
    "Curieux, concret, sources obligatoires.",
  );
  report.checks.deleteCancelUnknownReceiptReloadAndRestoreSameIdentity = true;
  const beta = await browser.newContext();
  await beta.route("**/ui/**", backend(B));
  const other = await beta.newPage();
  await other.goto(origin + "/agents");
  await expect(
    other.getByRole("button", { name: "Profil de Iris", exact: true }),
  ).toBeVisible();
  await expect(
    other.getByRole("button", { name: "Profil de Alex précis", exact: true }),
  ).toHaveCount(0);
  await beta.close();
  report.checks.separateProfiles = true;
  await page.locator("#team-search").fill("Alex");
  await expect(page.locator(".character-grid .team-card")).toHaveCount(1);
  await page.locator("#team-search").fill("");
  await page.locator("#team-filter").selectOption("disabled");
  await expect(page.locator(".character-grid .team-card")).toHaveCount(0);
  await page.locator("#team-filter").selectOption("all");
  await page.clock.fastForward(5000);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const file = folder + "/gallery-" + width + ".png";
    await page.screenshot({ path: file, fullPage: true });
    report.screens.push(file);
  }
  report.checks.searchAndHumanoidPortraits = true;
  await page.goto(origin + "/skills");
  const skillName = "dev-review",
    content = "# Revue privée\n\nVérifier <script> et conserver les preuves.\n";
  await page
    .locator(
      '[data-action="skills-team-detail"][data-skill="' + skillName + '"]',
    )
    .first()
    .click();
  await page.locator('[data-action="skills-edit-team"]').click();
  await page
    .locator('[name="description"]')
    .fill("Procédure propre au compte Alice");
  await page.locator('[name="instructions"]').fill(content);
  await page.locator('button[form="skill-content-form"]').click();
  await expect(page.locator("#skill-content-form")).toHaveCount(0);
  await page.reload();
  await page
    .locator(
      '[data-action="skills-team-detail"][data-skill="' + skillName + '"]',
    )
    .first()
    .click();
  await expect(page.locator(".instruction-document-content")).toContainText(
    "Revue privée",
  );
  await page.locator('[data-action="skills-edit-team"]').click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const file = folder + "/skill-edit-" + width + ".png";
    await page.screenshot({ path: file, fullPage: true });
    report.screens.push(file);
  }
  // Simulate an independent save while this dialog remains open.
  docs.get(A).version++;
  await page
    .locator('[name="instructions"]')
    .fill("Brouillon concurrent conservé");
  await page.locator('button[form="skill-content-form"]').click();
  await expect(page.getByRole("alert")).toContainText("changé ailleurs");
  await expect(page.locator('[name="instructions"]')).toHaveValue(
    "Brouillon concurrent conservé",
  );
  expect(
    resolveTeamSkills(docs.get(B)?.overrides).find((s) => s.name === skillName)
      .instructions,
  ).not.toContain("Revue privée");
  await page.goto(origin + "/skills");
  await page.locator('[data-action="skills-detail"]').first().click();
  await page.locator('[data-action="skills-edit-native"]').click();
  const updatedNative = nativeBody.replace(
    "Contrôler le résultat.",
    "Contrôler et documenter le résultat.",
  );
  await page.locator('[name="markdown"]').fill(updatedNative);
  await page.locator('button[form="skill-content-form"]').click();
  await expect(page.getByRole("alert")).toContainText(
    "Enregistrement à vérifier",
  );
  await expect(page.locator('[name="markdown"]')).toHaveAttribute(
    "readonly",
    "",
  );
  await page.locator('button[form="skill-content-form"]').click();
  await expect(page.locator("#skill-content-form")).toHaveCount(0);
  expect(nativeReceipts.size).toBe(1);
  await page.reload();
  await page.locator('[data-action="skills-detail"]').first().click();
  await expect(page.locator(".instruction-document-content")).toContainText(
    "Contrôler et documenter",
  );
  report.checks.skillEditingPersistenceConflictAndLostAck = true;

  if (live) {
    const actual = await (
      await qaContext.request.get(origin + "/ui/team")
    ).json();
    expect(actual.management).toBe(true);
    const receipt = await qaContext.request.get(
      origin + "/ui/team/operations/" + randomUUID(),
    );
    expect(receipt.status()).toBe(200);
    expect((await receipt.json()).applied).toBe(false);
    expect(actual.agents.every((a) => a.guide?.mission && a.avatar)).toBe(true);
    report.realTeamRead = true;
    report.deployed = true;
  }
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  if (live && qaContext) {
    const logout = await qaContext.request.post(origin + "/ui/logout", {
      headers: { Origin: origin },
    });
    report.qaSessionRevoked = logout.ok();
    if (!report.qaSessionRevoked) report.passed = false;
  }
  await api.close();
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    folder + (live ? "/live.json" : "/browser.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
