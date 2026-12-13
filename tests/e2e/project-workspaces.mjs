import { fixturePath } from "./routing-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/project-workspaces";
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
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".html": "text/html",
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
  browser = await chromium.launch({ headless: true });
const project = {
    id: "20000000-0000-4000-8000-000000000001",
    name: "Projet Nora — instructions et conversations durables",
    objective: "Piloter ce projet",
    nextAction: "Vérifier son fil",
    status: "active",
    description: "",
    version: 1,
    updatedAt: new Date().toISOString(),
  },
  owner = "10000000-0000-4000-8000-000000000001",
  workspace = "p-" + "a".repeat(64),
  threads = new Map(),
  missions = [],
  puts = [],
  posts = [];
const profile = {
  provider: "chatgpt",
  model: "small",
  effort: "low",
  name: "Jérôme",
  timezone: "UTC",
};
let loseCreation = true,
  deny = false,
  loseSend = false,
  refuseAssociation = false,
  loseAssociation = false;
async function backend(r) {
  const req = r.request(),
    u = new URL(req.url()),
    p = u.pathname,
    method = req.method(),
    send = (json, status = 200) => r.fulfill({ json, status });
  if (p === "/ui/receipt") {
    const mission = missions.find(
      (m) => m.key === req.headers()["idempotency-key"],
    );
    return send(
      mission ? { status: "accepted", mission } : { status: "unknown" },
    );
  }
  if (p === "/ui/notifications")
    return send({ items: [], unread: 0, next: null, through: "0" });
  if (p === "/ui/session")
    return send({
      authenticated: true,
      accountRequired: true,
      configured: true,
      account: { id: owner, email: "fixture@example.test" },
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
  if (p === "/ui/data/status")
    return send({
      services: [
        { id: "projects", configured: true, connected: true, tools: 2 },
      ],
    });
  if (p === "/ui/engine/models")
    return send(
      ["small", "large"].map((id) => ({
        id,
        name: id,
        efforts: ["low"],
        defaultEffort: "low",
        isDefault: id === "small",
      })),
    );
  if (p === "/ui/sessions") {
    const items = [...threads.values()].filter(
      (t) =>
        (!u.searchParams.has("projectId") ||
          t.project?.id === u.searchParams.get("projectId")) &&
        missions.some((m) => m.sessionId === t.id),
    );
    return send({ items, nextAfter: null });
  }
  if (p.endsWith("/project") && p.startsWith("/ui/sessions/")) {
    if (refuseAssociation) return send({ error: { code: "CONFLICT" } }, 409);
    const id = p.split("/").at(-2);
    const thread = threads.get(id);
    Object.assign(thread, {
      workspace,
      project: { id: project.id, accountId: owner, name: project.name },
    });
    if (loseAssociation) {
      loseAssociation = false;
      return send({ error: { code: "UNAVAILABLE" } }, 503);
    }
    return send(thread);
  }
  if (p.startsWith("/ui/sessions/")) {
    const id = p.split("/").at(-1);
    if (method === "PUT") {
      const body = req.postDataJSON();
      puts.push({ id, ...body });
      if (deny && body.projectId)
        return send({ error: { code: "DATA_NOT_FOUND" } }, 404);
      if (!threads.has(id))
        threads.set(id, {
          id,
          workspace: body.projectId ? workspace : "demo",
          project: body.projectId
            ? { id: project.id, accountId: owner, name: project.name }
            : null,
          title: "Nouvelle conversation",
          engine: { provider: "chatgpt", model: "small", effort: "low" },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      if (loseCreation) {
        loseCreation = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
      return send(threads.get(id));
    }
    if (!threads.has(id)) return send({ error: { code: "NOT_FOUND" } }, 404);
    if (method === "PATCH") Object.assign(threads.get(id), req.postDataJSON());
    return send(threads.get(id));
  }
  if (p === "/ui/projects")
    return send({
      items:
        !u.searchParams.get("query") ||
        project.name
          .toLowerCase()
          .includes(u.searchParams.get("query").toLowerCase())
          ? [project]
          : [],
      nextCursor: null,
    });
  if (p.startsWith("/ui/projects/"))
    return send({ project, items: [], statistics: [], nextCursor: null });
  if (p === "/ui/missions" && method === "GET")
    return send({
      items: missions.filter(
        (m) =>
          !u.searchParams.has("sessionId") ||
          m.sessionId === u.searchParams.get("sessionId"),
      ),
      nextAfter: null,
    });
  if (p === "/ui/missions" && method === "POST") {
    const input = req.postDataJSON();
    if (input.prompt === "Conflit de dossier")
      return send({ error: { code: "CONFLICT" } }, 409);
    posts.push(input);
    const key = req.headers()["idempotency-key"];
    let value = missions.find((m) => m.key === key);
    if (!value) {
      value = {
        ...input,
        key,
        id: randomUUID(),
        status: "succeeded",
        result: "Réponse liée au projet",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        cancelRequested: false,
      };
      missions.push(value);
      threads.get(input.sessionId).title = input.displayPrompt ?? input.prompt;
    }
    if (loseSend) {
      ((loseSend = false),
        (refuseAssociation = false),
        (loseAssociation = false));
      return send({ error: { code: "UNAVAILABLE" } }, 503);
    }
    return send(value, 201);
  }
  if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
  return send({ error: { code: "NOT_FOUND" } }, 404);
}
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
await mkdir(folder, { recursive: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.route("**/ui/**", backend);
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  const projectUrl = origin + "/projets/" + project.id;
  await page.goto(projectUrl);
  await expect(page.locator(".project-conversations")).toBeVisible();
  await page
    .getByRole("button", {
      name: "Nouvelle conversation dans ce projet",
      exact: true,
    })
    .click();
  await expect(page.locator(".account-error").first()).toBeVisible();
  expect(threads.size).toBe(1);
  await page
    .getByRole("button", {
      name: "Nouvelle conversation dans ce projet",
      exact: true,
    })
    .click();
  await expect(page).toHaveURL(/\/conversations\/[a-f0-9-]{36}$/);
  expect(puts[0].id).toBe(puts[1].id);
  expect(threads.size).toBe(1);
  const firstId = puts[0].id;
  await expect(page.locator(".app-header .context")).toContainText(
    project.name,
  );
  report.checks.verifiedProjectCreationAndUnknownRetrySameUuid = true;
  await page.locator("#prompt").fill("Brouillon projet");
  await page.reload();
  await expect(page.locator("#prompt")).toHaveValue("Brouillon projet");
  await expect(page.locator(".app-header .context")).toContainText(
    project.name,
  );
  expect(puts.length).toBe(2);
  await page
    .getByRole("button", { name: "Modèle de cette conversation", exact: true })
    .click();
  await expect(page.locator("#settings")).toBeVisible();
  await page.locator('[data-action="model-pick"][data-model="large"]').click();
  await page.locator("#conversation-model-form button.primary").click();
  await expect(page.locator(".engine-model-label")).toHaveText("large");
  await page.reload();
  await expect(page.locator(".engine-model-label")).toHaveText("large");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.locator(".bubble.nora")).toContainText(
    "Réponse liée au projet",
  );
  expect(posts.at(-1).workspace).toBe(workspace);
  expect(posts.at(-1).sessionId).toBe(firstId);
  report.checks.refreshDraftAndSendBoundToProject = true;
  expect(posts.at(-1).engine.model).toBe("large");
  await page.locator("#prompt").fill("Conflit de dossier");
  const conflictResponse = page.waitForResponse((r) => r.status() === 409);
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await conflictResponse;
  await expect(page.locator("#prompt")).toHaveValue("Conflit de dossier");
  await page.locator("#prompt").fill("Envoi incertain du projet");
  loseSend = true;
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect.poll(() => posts.length).toBe(2);
  await page.reload();
  await expect(page.locator("#prompt")).toHaveValue(
    "Envoi incertain du projet",
  );
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.locator("#prompt")).toHaveValue("");
  expect(posts.length).toBe(2);
  expect(missions.length).toBe(2);
  expect(posts[1].workspace).toBe(workspace);
  await expect(page.locator(".bubble.nora")).toHaveCount(2);
  report.checks.unknownSendReconciledSameProjectWithoutDuplicate = true;

  await page.goto(projectUrl);
  await expect(page.locator(".project-conversations a")).toHaveCount(1);
  await page.locator(".project-conversations a").click();
  await expect(page.locator(".bubble.nora").first()).toBeVisible();
  expect(puts.length).toBe(2);
  const clean = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await clean.route("**/ui/**", backend);
  const fresh = await clean.newPage();
  await fresh.goto(origin + "/conversations/" + firstId);
  await expect(fresh.locator(".bubble.nora").first()).toBeVisible();
  await expect(fresh.locator(".app-header .context")).toContainText(
    project.name,
  );
  expect(threads.size).toBe(1);
  await clean.close();
  report.checks.resumeFromProjectAndCleanBrowser = true;
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator("#prompt")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/conversation-" + width + ".png" });
  }
  report.checks.mobileDesktopAndLongProjectName = true;
  await page.goto(projectUrl);
  await expect(
    page.locator("#global-prompt,#composer,.assistant-shortcut"),
  ).toHaveCount(0);
  await page
    .getByRole("button", {
      name: "Nouvelle conversation dans ce projet",
      exact: true,
    })
    .click();
  await expect(page.locator("#prompt")).toBeVisible();
  await page.locator("#prompt").fill("Autre demande du projet");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.locator(".bubble.nora").first()).toBeVisible();
  expect(posts.at(-1).workspace).toBe(workspace);
  expect(threads.size).toBe(2);
  report.checks.projectComposerOnlyInConversation = true;
  const compactFolder = "qualification/ui/compact-project";
  await mkdir(compactFolder, { recursive: true });
  await page.goto(origin + "/conversations");
  const beforeChoice = threads.size;
  await page
    .getByRole("button", { name: "Nouvelle conversation", exact: true })
    .click();
  await expect(page.locator("#conversation-project-form")).toBeVisible();
  expect(threads.size).toBe(beforeChoice);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 768 ? 568 : 900 });
    await expect(
      page.getByRole("button", { name: "Créer la conversation", exact: true }),
    ).toBeVisible();
    expect(
      await page
        .locator("#settings .overlay-body")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    const choices = await page
      .locator(".thread-project-choice")
      .evaluateAll((nodes) =>
        nodes.map((n) => ({
          left: n.getBoundingClientRect().left,
          right: n.getBoundingClientRect().right,
        })),
      );
    for (const choice of choices) {
      expect(choice.left).toBeGreaterThanOrEqual(16);
      expect(choice.right).toBeLessThanOrEqual(width - 16);
    }
    await page.screenshot({ path: compactFolder + "/new-" + width + ".png" });
  }
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  expect(threads.size).toBe(beforeChoice);
  await page
    .getByRole("button", { name: "Nouvelle conversation", exact: true })
    .click();
  await page.locator('[data-action="thread-project-choose"]').click();
  await page
    .locator('#conversation-project-form input[value="' + project.id + '"]')
    .locator("..")
    .click();
  await page
    .getByRole("button", { name: "Créer la conversation", exact: true })
    .click();
  await expect(page.locator("#prompt")).toBeVisible();
  const chosenId = new URL(page.url()).pathname.split("/").at(-1);
  expect(threads.get(chosenId).project.id).toBe(project.id);
  report.checks.chooseProjectBeforeCreationAndCancelWithoutWrite = true;
  await page.goto(origin + "/");
  await page
    .getByRole("button", { name: "Nouvelle conversation", exact: true })
    .click();
  await expect(
    page.locator('#conversation-project-form input[name="projectId"]'),
  ).toHaveValue("");
  await page
    .getByRole("button", { name: "Créer la conversation", exact: true })
    .click();
  await expect(page.locator("#prompt")).toBeVisible();
  const personalId = new URL(page.url()).pathname.split("/").at(-1);
  expect(threads.get(personalId).project).toBeNull();
  await page.locator("#prompt").fill("Brouillon conservé après association");
  await page
    .getByRole("button", { name: "Réglages de la conversation", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Associer à un projet", exact: true })
    .click();
  await page
    .locator('#conversation-project-form input[value="' + project.id + '"]')
    .locator("..")
    .click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 768 ? 568 : 900 });
    await page.screenshot({
      path: compactFolder + "/associate-" + width + ".png",
    });
  }
  refuseAssociation = true;
  await page
    .getByRole("button", { name: "Associer au projet", exact: true })
    .click();
  await expect(page.locator('#settings [role="alert"]')).toContainText(
    "Association impossible",
  );
  expect(threads.get(personalId).project).toBeNull();
  refuseAssociation = false;
  loseAssociation = true;
  await page
    .getByRole("button", { name: "Associer au projet", exact: true })
    .click();
  await expect(page.locator("#settings")).not.toBeVisible();
  await expect(page.locator("#prompt")).toHaveValue(
    "Brouillon conservé après association",
  );
  await expect(page.locator(".context")).toContainText(project.name);
  await page.reload();
  await expect(page.locator(".context")).toContainText(project.name);
  expect(threads.get(personalId).workspace).toBe(workspace);
  report.checks.associateExistingThreadWithErrorAndUnknownResponseRecovery = true;
  await page.goto(origin + "/");
  const promptId = "70000000-0000-4000-8000-000000000077";
  await page.evaluate(
    (id) =>
      localStorage.setItem(
        "nora-station-v1:prompts",
        JSON.stringify([
          {
            id,
            name: "Résumer",
            body: "Prompt placé dans le futur fil",
            usage: "insert",
            scope: "personal",
            active: false,
            updatedAt: new Date().toISOString(),
          },
        ]),
      ),
    promptId,
  );
  await page.goto(origin + "/prompts");
  const beforePrompt = threads.size,
    beforeSends = posts.length;
  await page
    .locator('[data-action="insert-prompt"][data-prompt="' + promptId + '"]')
    .click();
  await expect(page.locator("#conversation-project-form")).toBeVisible();
  expect(threads.size).toBe(beforePrompt);
  expect(posts.length).toBe(beforeSends);
  await page.locator('[data-action="thread-project-choose"]').click();
  await page.locator("#thread-project-search").fill("aucune-correspondance");
  await expect(
    page.getByText("Aucun projet trouvé.", { exact: true }),
  ).toBeVisible();
  await page.locator("#thread-project-search").fill("Nora");
  await expect(
    page
      .locator('.thread-project-choice input[value="' + project.id + '"]')
      .locator(".."),
  ).toBeVisible();
  await page
    .locator('.thread-project-choice input[value="' + project.id + '"]')
    .locator("..")
    .click();
  await page
    .getByRole("button", { name: "Créer la conversation", exact: true })
    .click();
  await expect(page.locator("#prompt")).toHaveValue(
    "Prompt placé dans le futur fil",
  );
  expect(posts.length).toBe(beforeSends);
  report.checks.promptFromLibraryChoosesProjectBeforeCreatingAndNeverSends = true;
  const countBeforeDenied = threads.size;
  deny = true;
  await page.goto(projectUrl);
  await page
    .getByRole("button", {
      name: "Nouvelle conversation dans ce projet",
      exact: true,
    })
    .click();
  await expect(page.locator(".account-error").first()).toContainText(
    "inaccessible",
  );
  expect(threads.size).toBe(countBeforeDenied);
  report.checks.deniedProjectDoesNotCreatePersonalFallback = true;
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
