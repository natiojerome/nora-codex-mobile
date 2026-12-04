import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/dev-team";
const server = createServer(async (req, res) => {
  try {
    const file = path.resolve(
      dist,
      "." + fixturePath(new URL(req.url, "http://local").pathname),
    );
    if (!file.startsWith(dist + path.sep)) return res.writeHead(403).end();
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
const origin = "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true });
const owner = randomUUID(),
  profile = {
    provider: "chatgpt",
    model: "fixture",
    effort: "low",
    name: "Fixture",
    timezone: "UTC",
  };
const sessions = sessionFixture([], () => profile);
const agents = [
  ["atlas", "Atlas", "Architecture"],
  ["iris", "Iris", "Design"],
  ["lin", "Lin", "Frontend"],
  ["milo", "Milo", "Backend"],
  ["lea", "Léa", "Qualité"],
  ["oscar", "Oscar", "Revue"],
  ["sacha", "Sacha", "Exploitation"],
].map(([id, name, role]) => ({
  id,
  name,
  role,
  enabled: true,
  personality: "Profil de " + name,
  skills: [
    {
      name: "dev-" + id,
      description: "Skill " + role,
      instructions:
        "Vérifier <script>window.pwned=1</script> et retourner des preuves.",
    },
  ],
  selectedSkills: ["dev-" + id],
}));
let settings = { version: 1, agents },
  patches = 0,
  modelCalls = 0,
  conflict = false,
  lose = false,
  unavailable = false;
let quotaUnavailable = false,
  limitWrites = 0,
  loseLimit = true;
let caps = {
  version: 0,
  apiAttemptsPerDay: null,
  allowPaidRouting: false,
  reservedToday: 2,
  resetsAt: "2026-12-02T00:00:00Z",
  cooldowns: [],
};
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } }),
  page = await ctx.newPage();
page.on("pageerror", (e) => report.errors.push(e.message));
await ctx.route("**/ui/**", async (r) => {
  const req = r.request(),
    url = new URL(req.url()),
    p = url.pathname,
    send = (json, status = 200) => r.fulfill({ json, status });
  if (p === "/ui/engine/models")
    return send([
      {
        id: "fixture-free",
        name: "Fixture libre",
        efforts: ["low", "high"],
        defaultEffort: "low",
        isDefault: true,
        source: "provider",
        isFree: true,
        tools: true,
        pricing: { input: 0, output: 0 },
        contextWindow: 128000,
      },
    ]);
  if (p === "/ui/telemetry")
    return send(
      quotaUnavailable
        ? { available: false, limits: [] }
        : {
            available: true,
            fetchedAt: "2026-12-01T12:00:00Z",
            limits: [
              {
                id: "codex",
                name: "Codex",
                windows: [
                  {
                    minutes: 10080,
                    remainingPercent: 67,
                    resetsAt: "2026-12-04T12:30:07Z",
                  },
                ],
              },
            ],
          },
    );
  if (p === "/ui/routing-limits") {
    if (req.method() === "PATCH") {
      limitWrites++;
      const b = req.postDataJSON();
      expect(b.expectedVersion).toBe(caps.version);
      caps = {
        ...caps,
        version: caps.version + 1,
        apiAttemptsPerDay: b.apiAttemptsPerDay,
        allowPaidRouting: b.allowPaidRouting,
        readOnlyMaxAttempts: b.readOnlyMaxAttempts,
      };
      if (loseLimit) {
        loseLimit = false;
        return send({ error: { code: "UNAVAILABLE" } }, 503);
      }
    }
    return send(caps);
  }
  if (await sessions(r)) return;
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
        {
          id: "openrouter",
          name: "OpenRouter",
          connected: true,
          configured: true,
        },
      ],
      login: null,
    });
  if (p === "/ui/capabilities")
    return send({ version: 1, engine: { name: "codex" } });
  if (p === "/ui/data/status") return send({ services: [] });
  if (p === "/ui/projects") return send({ items: [], nextCursor: null });
  if (p === "/ui/missions") {
    if (req.method() !== "GET") {
      modelCalls++;
      return send({ error: { code: "DENIED" } }, 503);
    }
    return send({ items: [], nextAfter: null });
  }
  if (p === "/ui/team")
    return unavailable
      ? send({ error: { code: "UNAVAILABLE" } }, 503)
      : send(settings);
  if (p.startsWith("/ui/team/") && req.method() === "PATCH") {
    patches++;
    const b = req.postDataJSON(),
      id = p.split("/").at(-1);
    if (conflict) {
      conflict = false;
      settings.version++;
      settings.agents.find((m) => m.id === id).personality =
        "Édition d’un autre onglet";
      return send({ error: { code: "CONFLICT" } }, 409);
    }
    expect(b.expectedVersion).toBe(settings.version);
    const m = settings.agents.find((m) => m.id === id);
    Object.assign(m, {
      enabled: b.enabled,
      personality: b.personality,
      selectedSkills: b.skills,
      routing: b.routing,
    });
    settings.version++;
    if (lose) {
      lose = false;
      return send({ error: { code: "UNAVAILABLE" } }, 503);
    }
    return send(settings);
  }
  return send({ error: { code: "NOT_FOUND" } }, 404);
});
try {
  await mkdir(folder, { recursive: true });
  await page.goto(origin + "/agents");
  await expect(
    page.getByRole("button", { name: "Profil de Iris", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".character-grid figure")).toHaveCount(8);
  await page
    .getByRole("button", { name: "Profil de Iris", exact: true })
    .click();
  await expect(page.locator("#settings")).toBeVisible();
  await expect(page.locator('[name="personality"]')).toHaveValue(
    "Profil de Iris",
  );
  await page.getByText("Lire le skill", { exact: true }).click();
  await expect(page.locator(".team-skill-content")).toContainText(
    "<script>window.pwned=1</script>",
  );
  expect(await page.evaluate(() => window.pwned)).toBeUndefined();
  await page
    .locator('[name="personality"]')
    .fill("Design compact et réalisable, preuves de géométrie.");
  await page.locator('[name="enabled"]').uncheck();
  await page.locator('[name="team-skill"]').uncheck();
  await page.locator('[data-action="team-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(settings.agents.find((m) => m.id === "iris").enabled).toBe(false);
  expect(settings.agents.find((m) => m.id === "iris").selectedSkills).toEqual(
    [],
  );
  await page.reload();
  await page
    .getByRole("button", { name: "Profil de Iris", exact: true })
    .click();
  await expect(page.locator('[name="personality"]')).toHaveValue(
    "Design compact et réalisable, preuves de géométrie.",
  );
  await expect(page.locator('[name="enabled"]')).not.toBeChecked();
  report.checks.realProfilesAndSkillsPersist = true;
  conflict = true;
  await page.locator('[name="personality"]').fill("Mon édition conservée");
  await page.locator('[data-action="team-save"]').click();
  await expect(page.locator('#settings [role="alert"]')).toContainText(
    "Ton édition est conservée",
  );
  await expect(page.locator('[name="personality"]')).toHaveValue(
    "Mon édition conservée",
  );
  await page.locator('[data-action="team-reread"]').click();
  await expect(page.locator(".team-latest")).toContainText(
    "Édition d’un autre onglet",
  );
  await page.locator('[data-action="team-confirm-draft"]').click();
  await page.locator('[data-action="team-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(settings.agents.find((m) => m.id === "iris").personality).toBe(
    "Mon édition conservée",
  );
  report.checks.conflictPreservesDraftAndRequiresReread = true;
  lose = true;
  await page
    .getByRole("button", { name: "Profil de Iris", exact: true })
    .click();
  await page
    .locator('[name="personality"]')
    .fill("Édition malgré réponse perdue");
  const count = patches;
  await page.locator('[data-action="team-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(patches - count).toBe(1);
  report.checks.unknownResponseReconciledWithoutRepeatedPatch = true;
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 568 : 900 });
    await page.screenshot({
      path: folder + "/gallery-" + width + ".png",
      fullPage: true,
    });
    await page
      .getByRole("button", { name: "Profil de Iris", exact: true })
      .click();
    const geometry = await page.locator("#settings").evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
        viewWidth: innerWidth,
        viewHeight: innerHeight,
        pageFits: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    expect(geometry.pageFits).toBe(true);
    expect(geometry.left).toBeGreaterThanOrEqual(0);
    expect(geometry.right).toBeLessThanOrEqual(geometry.viewWidth);
    expect(geometry.top).toBeGreaterThanOrEqual(0);
    expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewHeight);
    await page.screenshot({
      path: folder + "/profile-" + width + ".png",
      fullPage: true,
    });
    await page.getByRole("button", { name: "Fermer", exact: true }).click();
  }
  report.checks.principalAndSevenSpecialistsFourFormats = true;
  unavailable = true;
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Réessayer", exact: true }),
  ).toBeVisible();
  unavailable = false;
  await page.getByRole("button", { name: "Réessayer", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Profil de Iris", exact: true }),
  ).toBeVisible();
  report.checks.unavailableDistinctFromNoProfiles = true;
  await page
    .getByRole("button", { name: "Profil de Iris", exact: true })
    .click();
  await page.locator('[data-action="team-route"]').click();
  await page.locator("#team-model-provider").selectOption("openrouter");
  await expect(page.locator('[data-action="team-model-pick"]')).toBeVisible();
  await page.locator("#model-search").fill("libre");
  await page.locator('[data-action="team-model-pick"]').click();
  await page.locator("#team-model-effort").selectOption("high");
  await page.locator('[data-action="team-model-confirm"]').click();
  await page.locator('[data-action="team-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(
    settings.agents.find((a) => a.id === "iris").routing.engine.provider,
  ).toBe("openrouter");
  expect(profile.model).toBe("fixture");
  await page.reload();
  await page
    .getByRole("button", { name: "Profil de Iris", exact: true })
    .click();
  await expect(page.locator("#settings")).toContainText("fixture-free");
  await page.locator('[data-action="team-route"]').click();
  await expect(page.locator("#team-model-effort")).toHaveValue("high");
  await page.locator('[data-action="team-model-free"]').click();
  await page.locator('[data-action="team-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(settings.agents.find((a) => a.id === "iris").routing.mode).toBe(
    "free",
  );
  report.checks.specialistModelAndFreeRoutePersistWithoutChangingDefaults = true;
  await page.locator('[data-action="usage-open"]').click();
  await expect(page.locator("#settings")).toContainText("7 j");
  await expect(page.locator("#settings")).toContainText("67%");
  await expect(page.locator("#settings")).not.toContainText("5 h");
  await page.locator('[data-action="usage-limits"]').click();
  await page.locator("#usage-api-budget").fill("8");
  await page.waitForTimeout(6500);
  await expect(page.locator("#usage-api-budget")).toHaveValue("8");
  await page.locator("#usage-paid-routing").check();
  await page.locator("#usage-retries").fill("3");
  await page.locator('[data-action="usage-save"]').click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(limitWrites).toBe(1);
  expect(caps.apiAttemptsPerDay).toBe(8);
  expect(caps.allowPaidRouting).toBe(true);
  quotaUnavailable = true;
  await page.locator('[data-action="usage-open"]').click();
  await expect(page.locator("#settings")).toContainText(
    "Quotas non communiqués",
  );
  await page.locator('[data-action="usage-limits"]').click();
  await expect(page.locator("#usage-api-budget")).toHaveValue("8");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await mkdir("qualification/ui/routing", { recursive: true });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 568 : 900 });
    await page.locator('[data-action="usage-open"]').click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: "qualification/ui/routing/limits-" + width + ".png",
    });
    await page.getByRole("button", { name: "Fermer", exact: true }).click();
    await page
      .getByRole("button", { name: "Profil de Iris", exact: true })
      .click();
    await page.screenshot({
      path: "qualification/ui/routing/agent-" + width + ".png",
    });
    await page.getByRole("button", { name: "Fermer", exact: true }).click();
  }
  report.checks.sourceQuotasAndUnavailableState = true;
  report.checks.apiBudgetPreservesDraftAndReconcilesLostResponse = true;
  report.checks.routingFourFormats = true;

  expect(modelCalls).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await ctx.close();
  await browser.close();
  await new Promise((r) => server.close(r));
}
