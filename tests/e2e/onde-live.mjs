// Explicit read-only deployed qualification with a short-lived operator-issued QA session.
import { chromium, expect } from "@playwright/test";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
if (!process.argv.includes("--read-only"))
  throw Error("Explicit read-only mode required");
let input = "";
for await (const chunk of process.stdin) input += chunk;
const credentials = JSON.parse(input);
input = "";
const origin = "https://dev.natio.re",
  folder = "qualification/ui/onde-product";
const report = {
  at: new Date().toISOString(),
  passed: false,
  deployed: true,
  operatorIssuedQaSession: true,
  modelCalls: 0,
  blockedWrites: 0,
  checks: {},
  errors: [],
};
const browser = await chromium.launch({ headless: true });
let qaContext;
try {
  await mkdir(folder, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  qaContext = context;
  await context.addCookies([
    {
      name: "__Host-nora-session",
      value: credentials.token,
      domain: "dev.natio.re",
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    },
  ]);
  credentials.token = "";
  await context.route("**/ui/**", (r) => {
    if (
      r.request().method() !== "GET" &&
      !(
        r.request().method() === "POST" &&
        new URL(r.request().url()).pathname === "/ui/skills/packages/preview"
      )
    ) {
      report.blockedWrites++;
      return r.abort();
    }
    return r.continue();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  const proof = JSON.parse(
    await readFile("qualification/ui/continuity/live.json", "utf8"),
  );
  await page.goto(origin + "/#/S021?session=" + proof.sessionId);
  await expect(page.locator("#prompt")).toBeVisible();
  await expect(page.locator(".bubble.nora").first()).toBeVisible();
  const release = await (
    await context.request.get(origin + "/release.json")
  ).json();
  for (const [asset, hash] of Object.entries(release.assetsSha256)) {
    const local = createHash("sha256")
      .update(await readFile("apps/web/dist/" + asset))
      .digest("hex");
    const served = createHash("sha256")
      .update(await (await context.request.get(origin + "/" + asset)).body())
      .digest("hex");
    expect(local).toBe(hash);
    expect(served).toBe(hash);
  }
  expect(Object.keys(release.assetsSha256)).toContain("onde.css");
  expect(Object.keys(release.assetsSha256)).toContain("assets/avatars.png");
  report.checks.servedBuildAndAvatarsMatch = true;
  for (const [width, height] of [
    [320, 568],
    [360, 648],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      (expected) =>
        Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--app-height",
          ),
        ) === expected,
      height,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const dates = await page.locator(".message-head").evaluateAll((nodes) =>
      nodes.map((el) => {
        const n = el.querySelector("strong").getBoundingClientRect(),
          t = el.querySelector("time").getBoundingClientRect();
        return {
          text: el.querySelector("time").textContent,
          delta: Math.abs(n.y + n.height / 2 - t.y - t.height / 2),
          fits: el.scrollWidth <= el.clientWidth + 1,
        };
      }),
    );
    expect(dates.length).toBeGreaterThan(0);
    for (const date of dates) {
      expect(date.text).toMatch(/^\d{2}\/\d{2} \d{2}:\d{2}$/);
      expect(date.delta).toBeLessThan(1);
      expect(date.fits).toBe(true);
    }
    report.checks.numericDatesInlineWithAuthor = true;
    const compose = await page.locator("#prompt").boundingBox();
    expect(compose.y + compose.height).toBeLessThanOrEqual(height);
    expect(await page.locator(".compose-input button").count()).toBe(0);
    const field = await page.locator(".compose-input").boundingBox(),
      toolbar = await page.locator(".composer-toolbar").boundingBox();
    expect(toolbar.y).toBeGreaterThanOrEqual(field.y + field.height);
    await page.locator("#prompt").fill("Ligne\n".repeat(20));
    expect((await page.locator("#prompt").boundingBox()).height).toBe(160);
    await page.locator("#prompt").fill("Brouillon de vérification non envoyé");
    const url = page.url();
    if (width < 1100) {
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      await expect(page.locator("#navigation-menu")).toBeVisible();
      expect(
        (await page.locator("#navigation-menu").boundingBox()).height,
      ).toBeLessThanOrEqual(height - 24);
      await page.keyboard.press("Escape");
      expect(page.url()).toBe(url);
      await expect(page.locator("#prompt")).toHaveValue(
        "Brouillon de vérification non envoyé",
      );
      if (width === 390) {
        await page.locator(".content").evaluate((el) => (el.scrollTop = 0));
        await page.screenshot({ path: folder + "/live-conversation-390.png" });
      }
    } else {
      await expect(page.locator(".desktop-sidebar")).toBeVisible();
      await expect(page.locator(".desktop-context")).toBeVisible();
    }
  }
  report.checks.liveConversationAndMenuFiveViewports = true;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/#/S150");
  await expect(page.locator(".character-grid figure")).toHaveCount(8);
  await page.screenshot({ path: folder + "/live-characters-390.png" });
  await expect(page.locator('[data-agent="principal"]')).toContainText("Nora");
  report.checks.livePrincipalAndSevenSpecialists = true;
  for (const screen of ["S003", "S007", "S019", "S055", "S061", "S079"]) {
    await page.goto(origin + "/#/" + screen);
    await expect(page.locator(".app-head")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/live-" + screen + "-390.png" });
  }
  await page.goto(origin + "/#/S021?session=" + proof.sessionId);
  await expect(page.locator("#prompt")).toBeVisible();
  await page
    .getByRole("button", { name: "Prompts rapides", exact: true })
    .click();
  await expect(page.locator("#settings")).toContainText("Prompts rapides");
  await page.screenshot({ path: folder + "/live-quick-prompts-390.png" });
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Modèle de cette conversation", exact: true })
    .click();
  await expect(page.locator("#settings")).toContainText("Choisir le modèle");
  await expect(page.locator("#model-results")).toBeVisible();
  await page.screenshot({ path: folder + "/live-models-390.png" });
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(new RegExp("/conversations/" + proof.sessionId));
  await page.reload();
  await expect(page.locator(".bubble.nora").first()).toBeVisible();
  for (const [width, height] of [
    [1280, 900],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      (h) =>
        Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--app-height",
          ),
        ) === h,
      height,
    );
    await expect(page.locator(".desktop-sidebar")).toBeVisible();
    if (width >= 1440)
      await expect(page.locator(".desktop-context")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.locator(".content").evaluate((el) => (el.scrollTop = 0));
    await page.screenshot({
      path:
        "qualification/ui/desktop-routing/live-conversation-" + width + ".png",
    });
  }
  await page.goto(origin + "/projets");
  await expect(page.locator('[data-screen="S007"]')).toBeVisible();
  await page.screenshot({
    path: "qualification/ui/desktop-routing/live-projects-1920.png",
  });
  expect(
    (await context.request.get(origin + "/assets/not-a-real-file.js")).status(),
  ).toBe(404);
  expect(
    (await context.request.get(origin + "/not-a-product-route")).status(),
  ).toBe(404);
  const projectsResponse = await context.request.get(
    origin + "/ui/projects?limit=1",
  );
  expect(projectsResponse.status()).toBe(200);
  const connectedProjects = await projectsResponse.json();
  if (connectedProjects.items.length) {
    const project = connectedProjects.items[0];
    await page.goto(origin + "/projets/" + project.id);
    await expect(page.locator(".project-conversations")).toBeVisible();
    await expect(page.locator(".app-header h1")).toContainText(project.name);
    const linkedResponse = await context.request.get(
      origin + "/ui/sessions?projectId=" + project.id,
    );
    expect(linkedResponse.status()).toBe(200);
    const linked = await linkedResponse.json();
    expect(
      linked.items.every((thread) => thread.project?.id === project.id),
    ).toBe(true);
    await page.screenshot({
      path: "qualification/ui/project-workspaces/live-project-1440.png",
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: "qualification/ui/project-workspaces/live-project-390.png",
    });
    report.checks.liveProjectConversationEntryAndFilter = true;
  }
  report.checks.readableUrlsDirectRefreshAndDesktop = true;
  report.checks.liveConnectedRoutesAndOverlays = true;
  const discovered = await context.request.get(
    origin + "/ui/skills?workspace=demo",
  );
  expect(discovered.status()).toBe(200);
  const skills = await discovered.json();
  expect(skills.items.length).toBeGreaterThan(0);
  expect(JSON.stringify(skills)).not.toContain("/var/lib/nora");
  await page.goto(origin + "/skills");
  await expect(page.locator(".skill-row")).toHaveCount(skills.items.length);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      (h) =>
        Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--app-height",
          ),
        ) === h,
      height,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.locator(".content").evaluate((el) => (el.scrollTop = 0));
    await page.screenshot({
      path: "qualification/ui/skills/live-" + width + ".png",
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Ajouter un skill", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Créer un skill", exact: true })
    .click();
  await page.locator('[name="skill-name"]').fill("verifier-un-resultat");
  await page
    .locator('[name="skill-description"]')
    .fill("Vérifier un résultat à partir de preuves concrètes.");
  await page
    .locator('[name="skill-instructions"]')
    .fill(
      "Lire les éléments du projet. Vérifier le résultat observé et signaler les limites.",
    );
  await page.screenshot({
    path: "qualification/ui/skill-packages/live-create-390.png",
  });
  await page
    .getByRole("button", { name: "Voir l’aperçu", exact: true })
    .click();
  await expect(page.locator(".skill-preview")).toContainText(
    "verifier-un-resultat",
  );
  await expect(
    page.getByRole("button", { name: "Installer le skill", exact: true }),
  ).toBeVisible();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.screenshot({
      path: "qualification/ui/skill-packages/live-preview-" + width + ".png",
    });
  }
  await page.keyboard.press("Escape");
  report.checks.liveSkillPackagePreviewWithoutInstall = true;
  await page.goto(origin + "/reglages/personnalite");
  await page.getByRole("button", { name: "Modifier", exact: true }).click();
  await page.locator('[name="persona-mode"]').selectOption("custom");
  await page.locator('[name="persona-name"]').fill("Nora attentive");
  await page
    .locator('[name="persona-instructions"]')
    .fill(
      "Garder des réponses claires et vérifiables. Distinguer les faits des hypothèses.",
    );
  await page.locator('[name="persona-language"]').selectOption("fr");
  await page.locator('[name="persona-tone"]').selectOption("warm");
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(
      page.getByRole("button", { name: "Enregistrer", exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: "qualification/ui/personas/live-editor-" + width + ".png",
    });
  }
  await page.keyboard.press("Escape");
  report.checks.livePersonaEditorWithoutSave = true;
  await page.goto(origin + "/memoire", { waitUntil: "networkidle" });
  await expect(page.locator("#memory-search-form")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Nouveau souvenir", exact: true }),
  ).toBeVisible();
  expect(await page.locator('[role="alert"]').count()).toBe(0);
  await page
    .getByRole("button", { name: "Nouveau souvenir", exact: true })
    .click();
  await expect(page.locator("#memory-editor-form")).toBeVisible();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await mkdir("qualification/ui/memory", { recursive: true });
    await page.locator("#settings").screenshot({
      path: "qualification/ui/memory/live-editor-" + width + ".png",
    });
  }
  await page.keyboard.press("Escape");
  report.checks.liveMemoryReadAndEditorWithoutSave = true;
  await page.goto(origin + "/conversations/" + proof.sessionId + "/options", {
    waitUntil: "networkidle",
  });
  await page.getByRole("button", { name: "Sauvegarde", exact: true }).click();
  await expect(page.locator("#settings")).toHaveAttribute(
    "data-overlay",
    "shared-publication",
  );
  await expect(page.getByText(/messages sauvegardés/)).toBeVisible();
  await mkdir("qualification/ui/shared-publication", { recursive: true });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator("#settings").screenshot({
    path: "qualification/ui/shared-publication/live-overlay-320.png",
  });
  await page.keyboard.press("Escape");
  report.checks.liveSharedPublicationReadWithoutActivation = true;
  const guest = await browser.newContext();
  expect(
    (await guest.request.get(origin + "/ui/skills?workspace=demo")).status(),
  ).toBe(401);
  expect((await guest.request.get(origin + "/ui/memories")).status()).toBe(401);
  expect(
    (
      await guest.request.get(
        origin + "/ui/sessions/" + proof.sessionId + "/shared",
      )
    ).status(),
  ).toBe(401);
  await guest.close();
  report.checks.liveNativeSkillsOwnerOnly = true;
  if (process.argv.includes("--audit-all")) {
    const auditFolder = "qualification/ui/execution-navigation";
    await mkdir(auditFolder, { recursive: true });
    const { paths } = await import("../../apps/web/dist/assets/route-paths.js");
    const firstMission = (
      await (
        await context.request.get(
          origin + "/ui/missions?sessionId=" + proof.sessionId,
        )
      ).json()
    ).items[0];
    const project =
      connectedProjects.items.find((p) => p.status !== "archived") ??
      connectedProjects.items[0];
    const prompt = "70000000-0000-4000-8000-000000000001";
    await context.addInitScript(
      ({ prompt }) =>
        localStorage.setItem(
          "nora-station-v1:prompts",
          JSON.stringify([
            {
              id: prompt,
              name: "Prompt de vérification",
              body: "Faire le point sur ce projet.",
              usage: "insert",
              scope: "personal",
              active: false,
              updatedAt: "2026-11-30",
            },
          ]),
        ),
      { prompt },
    );
    report.routeAudit = [];
    report.routeAuditExcluded = [];
    for (const [id, template] of Object.entries(paths)) {
      const path = template
        .replace(":session", proof.sessionId)
        .replace(":project", project?.id ?? "selection")
        .replace(":mission", firstMission?.id ?? "selection")
        .replace(":prompt", prompt);
      await page.goto(origin + path);
      if (id === "S122")
        await expect(page.locator("#conversation-project-form")).toBeVisible();
      await expect(page.locator(".app-head")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const row = { id, formats: [] };
      for (const width of [320, 390, 768, 1440]) {
        const height = width < 768 ? 568 : 900;
        await page.setViewportSize({ width, height });
        await page.waitForFunction(
          (h) =>
            parseFloat(
              getComputedStyle(document.documentElement).getPropertyValue(
                "--app-height",
              ),
            ) === h,
          height,
        );
        const geometry = await page.evaluate(() => {
          const dialog = document.querySelector("dialog[open]");
          const region = dialog ?? document.querySelector(".app.actual");
          const bounds = region.getBoundingClientRect();
          const overflow = [
            ...region.querySelectorAll(
              "input,textarea,select,button,a.button,a.route-row",
            ),
          ]
            .filter((n) => {
              const r = n.getBoundingClientRect();
              return (
                r.width > 0 &&
                r.height > 0 &&
                (r.left < bounds.left - 2 || r.right > bounds.right + 2)
              );
            })
            .map(
              (n) =>
                n.getAttribute("aria-label") ??
                n.textContent.trim().slice(0, 70),
            );
          return {
            pageFits: document.documentElement.scrollWidth <= innerWidth,
            controlsOverflow: overflow,
          };
        });
        if (!["S021", "S115", "S116", "S121", "S128"].includes(id))
          await expect(
            page.locator("#composer,#global-composer,.assistant-shortcut"),
          ).toHaveCount(0);
        expect(geometry.pageFits).toBe(true);
        expect(geometry.controlsOverflow).toEqual([]);
        row.formats.push({ width, height, ...geometry });
        if (
          (width === 390 || width === 1440) &&
          ["S079", "S109", "S055", "S061", "S151", "S152", "S122"].includes(id)
        )
          await page.screenshot({
            path: auditFolder + "/live-" + id + "-" + width + ".png",
          });
      }
      if (await page.locator("dialog[open]").count())
        await page.keyboard.press("Escape");
      report.routeAudit.push(row);
    }
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(origin + "/agents?agent=principal");
    await page.locator('[data-action="agent-primary-execution"]').click();
    await expect(page.locator("#execution-form input[type=radio]")).toHaveCount(
      3,
    );
    await expect(page.locator('input[value="yolo"]')).toBeEnabled();
    await page.screenshot({ path: auditFolder + "/live-global-mode-320.png" });
    await page.keyboard.press("Escape");
    await page.goto(origin + "/conversations/" + proof.sessionId);
    await expect(page.locator(".execution-indicator")).toBeVisible();
    const controls = await page
      .locator(".conversation-controls .iconbutton")
      .evaluateAll((nodes) =>
        nodes.map((n) => {
          const b = n.getBoundingClientRect(),
            svg = n.querySelector("svg").getBoundingClientRect();
          return { w: b.width, h: b.height, sw: svg.width, sh: svg.height };
        }),
      );
    expect(controls).toHaveLength(3);
    for (const control of controls)
      expect(control).toEqual({ w: 40, h: 40, sw: 20, sh: 20 });
    const metadata = await page
      .locator(".message-meta")
      .first()
      .evaluate((el) => ({
        wrap: getComputedStyle(el).flexWrap,
        fits: el.scrollWidth <= el.clientWidth + 1,
      }));
    expect(metadata).toEqual({ wrap: "nowrap", fits: true });
    report.checks.compactConsistentHeaderAndSingleLineMetadata = true;
    await page.locator(".execution-indicator").click();
    await expect(page.locator("#execution-form input[type=radio]")).toHaveCount(
      4,
    );
    await page.screenshot({
      path: auditFolder + "/live-conversation-mode-320.png",
    });
    await page.keyboard.press("Escape");
    report.checks.readOnlyAllRouteGeometryAndExecutionOverlays = true;
    await writeFile(
      auditFolder + "/live-audit.json",
      JSON.stringify(
        {
          at: report.at,
          passed: true,
          modelCalls: 0,
          missionWrites: 0,
          preferenceWrites: 0,
          routes: report.routeAudit,
          excluded: report.routeAuditExcluded,
        },
        null,
        2,
      ) + "\n",
    );
  }
  expect(report.blockedWrites).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  if (qaContext) {
    const revoked = await qaContext.request.post(origin + "/ui/logout", {
      headers: { Origin: origin },
    });
    report.qaSessionRevoked = revoked.ok();
  }
  await browser.close();
  await writeFile(
    folder + "/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
