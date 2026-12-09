import { devTeam } from "../../dist/server/core/dev-team.js";
import { fixturePath } from "./routing-fixture.mjs";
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
  ],
});
const first = "10000000-0000-4000-8000-000000000001";
const missions = [
  {
    id: crypto.randomUUID(),
    sessionId: first,
    prompt: "Un titre de conversation volontairement long",
    engine: { provider: "chatgpt", model: "small", effort: "low" },
    status: "succeeded",
    result: "Réponse visible pour les contrôles.",
    createdAt: "2026-11-20T10:00:00Z",
    updatedAt: "2026-11-20T10:00:01Z",
    cancelRequested: false,
  },
];
let defaultWrites = 0,
  posts = [],
  projectReads = [],
  createBodies = [],
  projectError = false,
  releaseCatalog,
  holdCatalog = false;
const projects = Array.from({ length: 220 }, (_, i) => ({
  id: "20000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
  name:
    "Projet " +
    String(i).padStart(3, "0") +
    " · Un intitulé suffisamment long pour vérifier les alignements",
  status: "active",
}));
const report = {
  at: new Date().toISOString(),
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  errors: [],
  checks: {},
};
try {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  const sessions = sessionFixture(missions, () => ({
    provider: "chatgpt",
    model: "small",
    effort: "low",
  }));
  await context.route("**/ui/**", async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      p = u.pathname;
    const send = (json, status = 200) => route.fulfill({ status, json });
    if (p === "/ui/telemetry")
      return send(
        u.searchParams.get("provider") === "chatgpt"
          ? {
              available: true,
              limits: [
                {
                  id: "codex",
                  name: "Codex",
                  windows: [
                    {
                      minutes: 10080,
                      remainingPercent: 81,
                      resetsAt: "2026-12-05T14:30:00Z",
                    },
                  ],
                },
              ],
            }
          : { available: false, limits: [] },
      );
    if (p === "/ui/projects") {
      projectReads.push(u.search);
      if (projectError) return send({ error: { code: "UNAVAILABLE" } }, 503);
      const filtered = projects.filter((p) =>
        p.name
          .toLowerCase()
          .includes((u.searchParams.get("query") ?? "").toLowerCase()),
      );
      const start = Number(u.searchParams.get("cursor") ?? 0),
        limit = Number(u.searchParams.get("limit"));
      return send({
        items: filtered.slice(start, start + limit),
        nextCursor:
          start + limit < filtered.length ? String(start + limit) : null,
      });
    }
    if (req.method() === "PUT" && p.startsWith("/ui/sessions/"))
      createBodies.push(req.postDataJSON());
    if (await sessions(route)) return;
    if (p === "/ui/session")
      return send({
        authenticated: true,
        accountRequired: true,
        configured: true,
        account: { id: first, email: "fixture@example.test" },
      });
    if (p === "/ui/engine")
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
    if (p === "/ui/engine/save") {
      defaultWrites++;
      return send({});
    }
    if (p === "/ui/engine/models") {
      if (u.searchParams.get("provider") === "chatgpt")
        return send([
          {
            id: "small",
            name: "Petit modèle",
            efforts: ["low", "high"],
            defaultEffort: "low",
            isDefault: true,
          },
        ]);
      if (holdCatalog)
        await new Promise((resolve) => (releaseCatalog = resolve));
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
    }
    if (p === "/ui/team")
      return send({
        version: 0,
        agents: devTeam.map((a) => ({
          ...a,
          enabled: true,
          selectedSkills: a.skills.map((s) => s.name),
        })),
      });
    if (p === "/ui/capabilities")
      return send({ version: 1, engine: { name: "codex" }, voice: false });
    if (p === "/ui/missions") {
      if (req.method() !== "GET") {
        posts.push(req.postDataJSON());
        return send({ error: { code: "UNEXPECTED_WRITE" } }, 500);
      }
      return send({
        items: missions.filter(
          (m) =>
            !u.searchParams.has("sessionId") ||
            m.sessionId === u.searchParams.get("sessionId"),
        ),
        nextAfter: null,
      });
    }
    if (p.endsWith("/events"))
      return send({
        items:
          Number(u.searchParams.get("after") ?? 0) > 0
            ? []
            : [
                {
                  sequence: 1,
                  kind: "engine.usage",
                  data: {
                    inputTokens: 16000,
                    contextWindow: 64000,
                    totalTokens: 16000,
                  },
                },
              ],
        nextAfter: null,
      });
    if (p === "/ui/data/status") return send({ services: [] });
    if (p === "/ui/mcp/policy") return send({ projectTools: false });
    if (p === "/ui/voice/native/status") return send({ available: false });
    return send({ error: { code: "NOT_FOUND" } }, 404);
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const folder = "qualification/ui/controls-integration";
  await mkdir(folder, { recursive: true });
  page.on("pageerror", (e) => report.errors.push(e.message));
  async function capture(name) {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 568 : 900 });
      if (name === "catalog-footer")
        await page
          .locator('[data-action="model-more"]')
          .scrollIntoViewIfNeeded();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const visible = page.locator("dialog[open]").last();
      if (await visible.count()) {
        const rect = await visible.boundingBox();
        expect(rect.x).toBeGreaterThanOrEqual(-1);
        expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1);
        expect(rect.y).toBeGreaterThanOrEqual(-1);
        expect(rect.y + rect.height).toBeLessThanOrEqual(
          (width < 700 ? 568 : 900) + 1,
        );
        expect(
          await visible.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        ).toBe(true);
      }
      await page.screenshot({
        path: folder + "/" + name + "-" + width + ".png",
      });
    }
    await page.setViewportSize({ width: 390, height: 700 });
  }
  await page.goto(origin + "/conversations/" + first);
  await expect(page.locator("#prompt")).toBeVisible();
  await expect(page.locator(".usage-badge")).toContainText("81%");
  await expect(page.locator(".usage-badge")).toContainText("25%");
  await capture("conversation");
  await page.locator('[data-action="usage-open"]').click();
  await expect(page.locator("#settings")).toContainText("7 j");
  await expect(page.locator("#settings")).not.toContainText("5 h");
  await expect(page.locator("#usage-api-budget")).toHaveCount(0);
  await capture("resources");
  await page.locator('[data-action="usage-limits"]').click();
  await page.locator("#usage-api-budget").fill("12");
  await page.locator('[data-action="usage-back"]').click();
  await page.locator('[data-action="usage-limits"]').click();
  await expect(page.locator("#usage-api-budget")).toHaveValue("12");
  await page.locator('#settings [data-action="close-panel"]').click();
  report.checks.resourcesAndLimitsSeparateWithPreservedDraft = true;
  await page.locator("#prompt").fill("Brouillon intact");
  await expect(page.locator("#prompt")).toHaveCSS(
    "box-shadow",
    "rgb(96, 113, 134) 0px 2px 0px 0px",
  );
  await page.locator('[data-action="model-open"]').first().click();
  await expect(page.locator("#model-provider")).toHaveValue("chatgpt");
  await page
    .locator("#model-provider")
    .locator("..")
    .locator(".select-trigger")
    .click();
  await capture("provider");
  await page.keyboard.press("Escape");
  await expect(page.locator("#select-sheet")).not.toBeVisible();
  await expect(page.locator("#model-provider")).toHaveValue("chatgpt");
  await expect(
    page.locator("#model-provider").locator("..").locator(".select-trigger"),
  ).toBeFocused();
  // Resolve a provider request after opening another dialog.
  holdCatalog = true;
  await page
    .locator("#model-provider")
    .locator("..")
    .locator(".select-trigger")
    .click();
  await page
    .locator("#select-sheet")
    .getByText("OpenRouter · connecté", { exact: true })
    .click();
  await expect.poll(() => typeof releaseCatalog).toBe("function");
  await page.locator('#settings [data-action="close-panel"]').click();
  await page.locator('[data-action="usage-open"]').click();
  releaseCatalog();
  holdCatalog = false;
  await expect(page.locator("#settings")).toHaveAttribute(
    "data-overlay",
    "usage",
  );
  await expect(page.locator("#settings h2")).toHaveText("Contexte et quotas");
  await page.locator('#settings [data-action="close-panel"]').click();
  report.checks.lateCatalogDoesNotReplaceNewDialog = true;
  await page.locator('[data-action="model-open"]').first().click();
  await page
    .locator("#model-provider")
    .locator("..")
    .locator(".select-trigger")
    .click();
  await page.locator("#settings").evaluate((el) => el.close());
  await expect(page.locator("#select-sheet")).not.toBeVisible();
  report.checks.selectClosesWhenParentDialogCloses = true;
  await page.locator('[data-action="model-open"]').first().click();
  await page
    .locator("#model-provider")
    .locator("..")
    .locator(".select-trigger")
    .click();
  await page
    .locator("#select-sheet")
    .getByText("OpenRouter · connecté", { exact: true })
    .click();
  await expect(page.locator(".model-card")).toHaveCount(60);
  await expect(page.locator(".catalog-pager-info")).toContainText("60 sur 300");
  await page.locator('[data-action="model-more"]').click();
  await expect(page.locator(".model-card")).toHaveCount(120);
  await expect(page.locator(".catalog-pager-info")).toContainText(
    "120 sur 300",
  );
  await page.locator(".catalog-pager").scrollIntoViewIfNeeded();
  await capture("catalog-footer");
  await page
    .locator("#model-cost")
    .locator("..")
    .locator(".select-trigger")
    .click();
  await page
    .locator("#select-sheet")
    .getByText("Gratuits", { exact: true })
    .click();
  await expect(page.locator("#model-cost")).toHaveValue("free");
  await expect(page.locator(".model-card")).toHaveCount(60);
  await page
    .locator("#model-sort")
    .locator("..")
    .locator(".select-trigger")
    .click();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#select-sheet")).not.toBeVisible();
  await expect(page.locator("#model-sort")).toHaveValue("asc");
  await capture("models");
  await page.locator('[data-action="model-pick"]').first().click();
  await page.locator("#conversation-model-form button.primary").click();
  await expect(page.locator("#settings")).not.toBeVisible();
  await expect(page.locator("#prompt")).toHaveValue("Brouillon intact");
  await expect(page.locator(".usage-badge")).not.toContainText("81%");
  expect(defaultWrites).toBe(0);
  expect(posts).toHaveLength(0);
  report.checks.customSelectCancelKeyboardFiltersPaginationAndConversationOnlyModel = true;

  // The shared pager must target the specialist catalogue, not the conversation picker.
  await page.evaluate(async () => {
    const { openTeamModel } = await import(
      document.scripts[0].src.replace("/main.js", "/team-model.js")
    );
    await openTeamModel({ mode: "inherit" }, () => {});
  });
  await expect(page.locator(".model-card")).toHaveCount(60);
  await page.locator('[data-action="team-model-more"]').click();
  await expect(page.locator(".model-card")).toHaveCount(120);
  await page.locator('[data-action="team-model-back"]').click();
  report.checks.specialistCataloguePagerUsesItsOwnController = true;

  // Long lists, disabled choices, native FormData and change propagation.
  await page.evaluate(() => {
    const form = document.createElement("form");
    form.id = "control-contract-test";
    form.innerHTML =
      '<label>Choix de test<select name="contract" required><optgroup label="Groupe A">' +
      Array.from(
        { length: 12 },
        (_, i) =>
          '<option value="v' +
          i +
          '" ' +
          (i === 11 ? "disabled" : "") +
          ">Option " +
          i +
          "</option>",
      ).join("") +
      "</optgroup></select></label>";
    document.querySelector("#app").append(form);
    form.addEventListener(
      "change",
      () =>
        (form.dataset.changes = String(Number(form.dataset.changes ?? 0) + 1)),
    );
  });
  await page.locator("#control-contract-test .select-trigger").click();
  await page
    .getByRole("searchbox", { name: "Rechercher une option" })
    .fill("Option 10");
  await page
    .locator("#select-sheet")
    .getByText("Option 10", { exact: true })
    .click();
  expect(
    await page
      .locator("#control-contract-test")
      .evaluate((f) => Object.fromEntries(new FormData(f))),
  ).toEqual({ contract: "v10" });
  await expect(page.locator("#control-contract-test")).toHaveAttribute(
    "data-changes",
    "1",
  );
  await page.locator("#control-contract-test .select-trigger").click();
  await page
    .getByRole("searchbox", { name: "Rechercher une option" })
    .fill("Option 11");
  await expect(
    page.locator('#select-sheet input[name="select-option"]'),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.locator("#control-contract-test .select-trigger").click();
  await page.evaluate(
    () =>
      (document.querySelector("#control-contract-test select").disabled = true),
  );
  await expect(page.locator("#select-sheet")).not.toBeVisible();
  await page.locator("#control-contract-test").evaluate((el) => el.remove());
  report.checks.searchDisabledGroupsFormContractAndClosedOnSourceChange = true;

  // A real scrolling viewport is required: fieldset overflow alone is not scrollable.
  const scrollFolder = "output/playwright/select-scroll";
  await mkdir(scrollFolder, { recursive: true });
  const scrollProof = [];
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 1,
  });
  for (const [width, height, count] of [
    [320, 568, 80],
    [390, 700, 80],
    [768, 900, 80],
    [1440, 900, 80],
    [320, 400, 7],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      async ({ count }) => {
        const { showOverlay } = await import(
          document.scripts[0].src.replace("/main.js", "/overlays.js")
        );
        const options = Array.from(
          { length: count },
          (_, i) => '<option value="v' + i + '">Option ' + i + "</option>",
        ).join("");
        showOverlay(
          "select-scroll-probe",
          "Contrôle des choix",
          '<form id="select-scroll-form"><label>Liste de test<select name="probe"><optgroup label="Groupe A">' +
            options +
            '</optgroup><optgroup label="Groupe indisponible" disabled><option value="blocked">Option indisponible</option></optgroup></select></label><label class="field"><span>Brouillon</span><input name="draft" value="Brouillon conservé"></label></form><p>' +
            "Contenu de la fenêtre parente. ".repeat(80) +
            "</p>",
        );
        const f = document.querySelector("#select-scroll-form");
        f.addEventListener(
          "change",
          () =>
            (f.dataset.changes = String(Number(f.dataset.changes ?? 0) + 1)),
        );
      },
      { count },
    );
    const trigger = page.locator("#select-scroll-form .select-trigger");
    await trigger.click();
    const viewport = page.locator("#select-sheet .select-scroll");
    const parentTop = await page
      .locator("#settings .overlay-body")
      .evaluate((el) => el.scrollTop);
    const head = await page.locator("#select-sheet .panel-head").boundingBox();
    const toolbarNode = page.locator("#select-sheet .select-toolbar");
    const toolbar = (await toolbarNode.count())
      ? await toolbarNode.boundingBox()
      : null;
    const rect = await viewport.boundingBox();
    expect(rect.width).toBeLessThanOrEqual(width);
    expect(
      await viewport.evaluate((el) => el.scrollHeight > el.clientHeight),
    ).toBe(true);
    expect(
      await page
        .locator("#select-sheet")
        .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
    ).toBe(true);
    await page.mouse.move(
      rect.x + rect.width / 2,
      rect.y + Math.min(rect.height / 2, 100),
    );
    await page.mouse.wheel(0, 600);
    await expect
      .poll(() => viewport.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    expect(
      await page.locator("#select-sheet .panel-head").boundingBox(),
    ).toEqual(head);
    expect(
      (await toolbarNode.count()) ? await toolbarNode.boundingBox() : null,
    ).toEqual(toolbar);
    expect(
      await page
        .locator("#settings .overlay-body")
        .evaluate((el) => el.scrollTop),
    ).toBe(parentTop);
    await expect(page.locator("#select-scroll-form select")).toHaveValue("v0");
    await page.mouse.wheel(0, 100000);
    await expect
      .poll(() =>
        viewport.evaluate((el) =>
          Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop),
        ),
      )
      .toBeLessThan(2);
    const last = page
      .locator('#select-sheet input[value="' + (count - 1) + '"]')
      .locator("..");
    const lastRect = await last.boundingBox(),
      viewRect = await viewport.boundingBox();
    expect(lastRect.y).toBeGreaterThanOrEqual(viewRect.y - 1);
    expect(lastRect.y + lastRect.height).toBeLessThanOrEqual(
      viewRect.y + viewRect.height + 1,
    );
    await page.screenshot({
      path: scrollFolder + "/last-" + width + "-" + height + ".png",
    });
    await last.click();
    await expect(page.locator("#select-sheet")).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(page.locator("#select-scroll-form select")).toHaveValue(
      "v" + (count - 1),
    );
    await expect(page.locator("#select-scroll-form")).toHaveAttribute(
      "data-changes",
      "1",
    );
    await expect(
      page.locator('#select-scroll-form [name="draft"]'),
    ).toHaveValue("Brouillon conservé");
    await expect(page.locator("#settings")).toBeVisible();

    await trigger.click();
    const search = page.locator('#select-sheet input[type="search"]');
    if (count > 8) {
      await search.fill("Aucune correspondance");
      await expect(page.locator("#select-sheet")).toContainText(
        "Aucun résultat.",
      );
      await search.fill("Option " + (count - 1));
    } else await page.mouse.wheel(0, 100000);
    await page
      .locator('#select-sheet input[value="' + (count - 1) + '"]')
      .locator("..")
      .click();
    await expect(page.locator("#select-sheet")).not.toBeVisible();
    await expect(page.locator("#select-scroll-form")).toHaveAttribute(
      "data-changes",
      "1",
    );
    await expect(trigger).toBeFocused();
    // Keyboard scroll must move the viewport without selecting a radio.
    await trigger.click();
    await page
      .locator('#select-sheet input[name="select-option"]')
      .first()
      .focus();
    await page.keyboard.press("PageDown");
    await expect
      .poll(() => viewport.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    await expect(page.locator("#select-sheet")).not.toBeVisible();
    await expect(trigger).toBeFocused();

    await trigger.click();
    const touchRect = await viewport.boundingBox();
    await page.mouse.move(
      touchRect.x + touchRect.width / 2,
      touchRect.y + touchRect.height / 2,
    );
    await page.mouse.wheel(0, -100000);
    await expect.poll(() => viewport.evaluate((el) => el.scrollTop)).toBe(0);
    const x = Math.round(touchRect.x + touchRect.width / 2);
    const start = Math.round(touchRect.y + touchRect.height - 20);
    const end = Math.round(touchRect.y + 20);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y: start }],
    });
    for (let step = 1; step <= 8; step++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: Math.round(start + ((end - start) * step) / 8) }],
      });
      await page.waitForTimeout(20);
    }
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expect
      .poll(() => viewport.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    await expect(page.locator("#select-scroll-form select")).toHaveValue(
      "v" + (count - 1),
    );
    await expect(page.locator("#select-scroll-form")).toHaveAttribute(
      "data-changes",
      "1",
    );
    expect(
      await page
        .locator("#settings .overlay-body")
        .evaluate((el) => el.scrollTop),
    ).toBe(parentTop);
    await page.keyboard.press("Escape");
    await page.locator('#settings [data-action="close-panel"]').click();
    scrollProof.push({
      width,
      height,
      count,
      wheel: true,
      touch: true,
      keyboard: true,
      lastOption: true,
      currentChoiceNoWrite: true,
      parentPreserved: true,
    });
  }
  await cdp.detach();
  await writeFile(
    scrollFolder + "/browser.json",
    JSON.stringify(
      { passed: true, fixtureOnly: true, modelCalls: 0, checks: scrollProof },
      null,
      2,
    ) + "\n",
  );
  report.checks.scrollWheelTouchKeyboardLastChoiceAndFixedHeader = true;

  await page.goto(origin + "/conversations");
  const readsBefore = projectReads.length;
  await page.locator('[data-action="new-chat"]').first().click();
  await expect(page.locator(".thread-project-picker")).toContainText(
    "Espace personnel",
  );
  await expect(page.locator("#thread-project-search")).toHaveCount(0);
  expect(projectReads).toHaveLength(readsBefore);
  await capture("create");
  await page.locator('[data-action="thread-project-choose"]').click();
  await expect(page.locator(".thread-project-choice")).toHaveCount(6);
  await page.locator('[data-action="thread-project-more"]').click();
  await expect(page.locator(".thread-project-choice")).toHaveCount(36);
  await page.locator("#thread-project-search").fill("Projet 219");
  await expect(page.locator(".thread-project-choice")).toHaveCount(2);
  await capture("project-search");
  await page
    .locator('.thread-project-choice input[value="' + projects[219].id + '"]')
    .locator("..")
    .click();
  await expect(page.locator(".thread-project-picker")).toContainText(
    "Projet 219",
  );
  await page.locator('[data-action="thread-project-choose"]').click();
  await page.locator("#thread-project-search").fill("aucune-correspondance");
  await expect(page.locator("#settings")).toContainText("Aucun projet trouvé.");
  await page.locator('[data-action="thread-project-back"]').click();
  await expect(page.locator(".thread-project-picker")).toContainText(
    "Projet 219",
  );
  expect(createBodies).toHaveLength(0);
  await page
    .getByRole("button", { name: "Créer la conversation", exact: true })
    .click();
  await expect(page.locator("#prompt")).toBeVisible();
  expect(createBodies).toEqual([{ projectId: projects[219].id }]);
  await page.goto(origin + "/conversations");
  await page.locator('[data-action="new-chat"]').first().click();
  projectError = true;
  await page.locator('[data-action="thread-project-choose"]').click();
  await expect(page.locator("#settings")).toContainText(
    "Projets indisponibles",
  );
  await page.locator('[data-action="thread-project-back"]').click();
  await expect(page.locator(".thread-project-picker")).toContainText(
    "Espace personnel",
  );
  await page.locator('#settings [data-action="close-panel"]').click();
  expect(createBodies).toHaveLength(1);
  report.checks.projectOptionalLazySearchPaginationSelectionPreservedAndFailure = true;
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await mkdir("qualification/ui/controls-integration", { recursive: true });
  await writeFile(
    "qualification/ui/controls-integration/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  await browser.close();
  server.close();
}
console.log(JSON.stringify(report));
