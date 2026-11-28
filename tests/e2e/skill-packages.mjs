import { validatePackage } from "../../dist/server/modules/skills/validate.js";
import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { randomUUID } from "node:crypto";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile, mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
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
  if (
    p === "/ui/sessions/10000000-0000-4000-8000-000000000001" &&
    method === "GET"
  )
    return r.fulfill({
      json: {
        id: "10000000-0000-4000-8000-000000000001",
        workspace: "p-" + "b".repeat(64),
        project: {
          id: "20000000-0000-4000-8000-000000000001",
          accountId: "10000000-0000-4000-8000-000000000001",
          name: "Projet skills",
        },
        title: "Contexte de projet",
        engine: profile,
        createdAt: "2026-11-28T10:00:00Z",
        updatedAt: "2026-11-28T10:00:00Z",
      },
    });
  if (p === "/ui/skills/packages/preview") {
    try {
      return r.fulfill({
        json: validatePackage(request.postDataJSON()).preview,
      });
    } catch (e) {
      return r.fulfill({
        status: 422,
        json: { error: { code: e.code, issues: e.issues } },
      });
    }
  }
  if (p === "/ui/skills/packages/install") {
    const input = request.postDataJSON();
    packageWrites.push(input);
    if (!operations.has(input.operationId)) {
      const preview = validatePackage(input).preview;
      if (installed.some((s) => s.name === preview.name))
        return r.fulfill({
          status: 409,
          json: { error: { code: "ALREADY_EXISTS" } },
        });
      operations.set(input.operationId, preview);
      installed.push({
        id: String(installed.length + 10).padStart(64, "0"),
        name: preview.name,
        description: preview.description,
        scope: input.scope === "project" ? "repo" : "user",
        enabled: true,
      });
    }
    if (losePackage) {
      losePackage = false;
      return r.fulfill({
        status: 503,
        json: { error: { code: "OUTCOME_UNKNOWN" } },
      });
    }
    return r.fulfill({
      json: {
        name: operations.get(input.operationId).name,
        digest: input.digest,
        installed: true,
      },
    });
  }
  if (await sessions(r)) return;
  const send = (body, status = 200) => r.fulfill({ status, json: body });
  if (p === "/ui/skills" && method === "GET") {
    if (failList) return send({ error: { code: "UNAVAILABLE" } }, 503);
    lastWorkspace = u.searchParams.get("workspace");
    return send(skillCatalog());
  }
  if (p === "/ui/skills/config") {
    const input = request.postDataJSON();
    skillWrites.push(input);
    if (conflict) {
      conflict = false;
      skillRevision++;
      return send({ error: { code: "CONFLICT" } }, 409);
    }
    if (input.revision !== String(skillRevision).padStart(64, "0"))
      return send({ error: { code: "CONFLICT" } }, 409);
    skillEnabled = input.enabled;
    skillRevision++;
    if (unknown) {
      unknown = false;
      return send({ error: { code: "OUTCOME_UNKNOWN" } }, 503);
    }
    return send(skillCatalog());
  }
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
  if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
  return send({ error: { code: "NOT_FOUND" } }, 404);
}
const folder = "qualification/ui/skill-packages";
const packageWrites = [],
  operations = new Map(),
  installed = [];
let losePackage = false;
let skillEnabled = true,
  skillRevision = 0,
  conflict = false,
  unknown = false,
  failList = false;
const skillWrites = [];
let lastWorkspace = "demo";
function skillCatalog() {
  return {
    workspace: lastWorkspace,
    revision: String(skillRevision).padStart(64, "0"),
    items: [
      ...installed,
      {
        id: "a".repeat(64),
        name: "quality-check",
        description: "Vérifier un résultat avec des preuves concrètes.",
        scope: "user",
        enabled: skillEnabled,
      },
      {
        id: "b".repeat(64),
        name: "project-review",
        description:
          '<img src=x onerror="window.skillInjected=true"> Instructions de relecture.',
        scope: "repo",
        enabled: false,
      },
    ],
    warnings: 0,
    truncated: false,
  };
}
await mkdir(folder, { recursive: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.route("**/ui/**", backend);
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.goto(origin + "/skills");
  await page
    .getByRole("button", { name: "Ajouter un skill", exact: true })
    .click();
  await expect(page.locator("#settings")).toBeVisible();
  await page
    .getByRole("button", { name: "Créer un skill", exact: true })
    .click();
  await page.locator('[name="skill-name"]').fill("check-created");
  await page
    .locator('[name="skill-description"]')
    .fill("Vérifier un résultat concret.");
  await page
    .locator('[name="skill-instructions"]')
    .fill("Lire le résultat puis vérifier les preuves.");
  await page
    .getByRole("button", { name: "Voir l’aperçu", exact: true })
    .click();
  await expect(page.locator(".skill-preview")).toContainText(
    'name: "check-created"',
  );
  await page.screenshot({ path: folder + "/create-preview-390.png" });
  expect(packageWrites.length).toBe(0);
  await page
    .getByRole("button", { name: "Installer le skill", exact: true })
    .click();
  await expect(page.locator(".skill-row")).toHaveCount(3);
  expect(packageWrites[0].scope).toBe("installation");
  expect(packageWrites[0].files[0].path).toBe("SKILL.md");
  report.checks.createPreviewBeforeInstallAndNativeRefresh = true;
  await page
    .getByRole("button", { name: "Ajouter un skill", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Importer des fichiers", exact: true })
    .click();
  await page.locator("#skill-files").setInputFiles([
    {
      name: "SKILL.md",
      mimeType: "text/markdown",
      buffer: Buffer.from("invalid input"),
    },
  ]);
  await page
    .getByRole("button", { name: "Voir l’aperçu", exact: true })
    .click();
  await expect(page.locator('#settings [role="alert"]')).toContainText(
    "frontmatter",
  );
  const original =
    "---\nname: check-imported\ndescription: Import a local skill.\n---\n\nRead the guide.md file. <img src=x onerror=alert(1)>\n";
  await page.locator("#skill-files").setInputFiles([
    {
      name: "SKILL.md",
      mimeType: "text/markdown",
      buffer: Buffer.from(original),
    },
    {
      name: "guide.md",
      mimeType: "text/markdown",
      buffer: Buffer.from("A local resource.\n"),
    },
  ]);
  await page
    .getByRole("button", { name: "Voir l’aperçu", exact: true })
    .click();
  await expect(page.locator(".skill-preview")).toHaveText(original);
  expect(await page.locator(".skill-preview img").count()).toBe(0);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(
      page.getByRole("button", { name: "Installer le skill", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/preview-" + width + ".png" });
  }
  losePackage = true;
  await page
    .getByRole("button", { name: "Installer le skill", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Vérifier cette installation",
      exact: true,
    }),
  ).toBeVisible();
  const operation = packageWrites.at(-1).operationId;
  await page.reload();
  await page
    .getByRole("button", { name: "Ajouter un skill", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Vérifier cette installation",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Vérifier cette installation", exact: true })
    .click();
  await expect(page.locator(".skill-row")).toHaveCount(4);
  expect(packageWrites.at(-1).operationId).toBe(operation);
  expect(operations.size).toBe(2);
  expect(
    Buffer.from(packageWrites.at(-1).files[0].base64, "base64").toString(),
  ).toBe(original);
  report.checks.importValidationEscapingAndPreservedFiles = true;
  report.checks.unknownInstallSurvivesReloadSameOperation = true;
  report.checks.overlayGeometryMobileDesktop = true;
  await page
    .getByRole("button", { name: "Ajouter un skill", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Créer un skill", exact: true })
    .click();
  await page.locator('[name="skill-name"]').fill("check-created");
  await page.locator('[name="skill-description"]').fill("Existing name.");
  await page
    .locator('[name="skill-instructions"]')
    .fill("Do something useful.");
  await page
    .getByRole("button", { name: "Voir l’aperçu", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Installer le skill", exact: true })
    .click();
  await expect(page.locator('#settings [role="alert"]')).toContainText(
    "déjà ce nom",
  );
  expect(operations.size).toBe(2);
  await page.keyboard.press("Escape");
  await expect(page.locator("#settings")).not.toBeVisible();
  await page.goto(origin + "/projets");
  await expect(page.locator("#settings")).not.toBeVisible();
  await page.goto(origin + "/skills");
  await page
    .getByRole("button", { name: "Ajouter un skill", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Créer un skill", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  report.checks.existingNamePreservedAndOverlayClosedOnNavigation = true;
  await page.goto(
    origin + "/skills?conversation=10000000-0000-4000-8000-000000000001",
  );
  await page
    .getByRole("button", { name: "Ajouter un skill", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Importer des fichiers", exact: true })
    .click();
  await expect(page.locator('[name="skill-scope"]')).toHaveValue("project");
  const source = await mkdtemp(path.join(os.tmpdir(), "nora-skill-folder-ui-"));
  try {
    await mkdir(path.join(source, "references"));
    await writeFile(
      path.join(source, "SKILL.md"),
      "---\nname: project-folder-check\ndescription: Check a project folder.\n---\nRead references/guide.md.\n",
    );
    await writeFile(
      path.join(source, "references/guide.md"),
      "A nested resource.\n",
    );
    await page.locator("#skill-folder").setInputFiles(source);
    await expect(page.locator("#settings")).toContainText(
      "references/guide.md",
    );
    await page
      .getByRole("button", { name: "Voir l’aperçu", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Installer le skill", exact: true })
      .click();
    await expect(page.locator(".skill-row")).toHaveCount(5);
    expect(packageWrites.at(-1).scope).toBe("project");
    expect(packageWrites.at(-1).workspace).toBe("p-" + "b".repeat(64));
    expect(
      packageWrites.at(-1).files.some((f) => f.path === "references/guide.md"),
    ).toBe(true);
  } finally {
    await rm(source, { recursive: true, force: true });
  }
  report.checks.projectScopeAndFolderImportPreserveRelativePaths = true;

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
