import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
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
const origin = "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  missionWrites: 0,
  errors: [],
  screens: [],
};
let chatgpt = false,
  login = null,
  ready = false,
  profile = null,
  saved = null,
  invalidKey = true;
try {
  await mkdir("qualification/ui/onde-product/regression/engine-setup", {
    recursive: true,
  });
  const ctx = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  const state = () => ({
    required: !ready,
    ready,
    available: true,
    version: "0.167.0",
    profile,
    providers: [
      {
        id: "chatgpt",
        name: "ChatGPT",
        configured: chatgpt,
        connected: chatgpt,
        ...(chatgpt ? { email: "alice@example.test", plan: "plus" } : {}),
      },
      {
        id: "openai-api",
        name: "OpenAI API",
        configured: false,
        connected: false,
      },
      {
        id: "openrouter",
        name: "OpenRouter",
        configured: true,
        connected: false,
      },
    ],
    login,
  });
  const models = [
    {
      id: "fixture-small",
      name: "Small",
      efforts: ["low", "high"],
      defaultEffort: "low",
      isDefault: true,
      source: "codex",
    },
    {
      id: "fixture-large",
      name: "Large",
      efforts: ["low", "high"],
      defaultEffort: "low",
      isDefault: false,
      source: "codex",
    },
  ];
  const sessions = sessionFixture([], () =>
    profile
      ? {
          provider: profile.provider,
          model: profile.model,
          effort: profile.effort,
        }
      : null,
  );
  await ctx.route("**/ui/**", async (r) => {
    if (await sessions(r)) return;
    const p = new URL(r.request().url()).pathname;
    const send = (body, status = 200) =>
      r.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    if (p === "/ui/session")
      return send({
        authenticated: true,
        accountRequired: true,
        configured: true,
        bootstrapReady: false,
        account: {
          id: "00000000-0000-4000-8000-000000000001",
          email: "alice@example.test",
        },
        services: ["memory", "projects", "vault"],
      });
    if (p === "/ui/team")
      return send({
        management: true,
        version: 0,
        agents: [],
        archived: [],
        skills: [],
      });
    if (p === "/ui/personas")
      return send({
        layers: [],
        effective: {
          name: "Socle Nora",
          preferences: {
            language: "auto",
            tone: "neutral",
            verbosity: "balanced",
          },
        },
      });
    if (p === "/ui/engine") return send(state());
    if (p === "/ui/engine/login") {
      login = {
        status: "pending",
        url: "https://auth.openai.com/codex/device",
        code: "ABCD-1234",
      };
      return send(login);
    }
    if (p === "/ui/engine/cancel") {
      login = { status: "cancelled" };
      return send({ ok: true });
    }
    if (p === "/ui/engine/models") return send(models);
    if (p === "/ui/engine/key")
      return invalidKey
        ? send({ error: { code: "INVALID_KEY" } }, 503)
        : send({ ok: true });
    if (p === "/ui/engine/save") {
      saved = r.request().postDataJSON();
      profile = { ...saved, version: 1, completedAt: new Date().toISOString() };
      ready = true;
      return send(state());
    }
    if (p === "/ui/capabilities")
      return send({
        version: 1,
        engine: { name: "codex" },
        voice: false,
        interactiveApprovals: false,
        remoteDataConnections: false,
      });
    if (p === "/ui/missions") {
      if (r.request().method() === "POST") report.missionWrites++;
      return send({ items: [], nextAfter: null });
    }
    throw Error("Unexpected fixture path");
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.clock.install();
  await page.goto(origin);
  await expect(
    page.getByRole("heading", { name: "Choisis ton fournisseur." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Commencer avec Nora" }),
  ).toHaveCount(0);
  for (const name of ["ChatGPT", "OpenAI API", "OpenRouter"])
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  async function shots(name) {
    for (const [width, height] of [
      [320, 568],
      [360, 648],
    ]) {
      await page.setViewportSize({ width, height });
      expect(
        await page.evaluate(() =>
          [...document.querySelectorAll("body,.content")].every(
            (e) => e.scrollWidth <= e.clientWidth + 1,
          ),
        ),
      ).toBe(true);
      const file =
        "qualification/ui/onde-product/regression/engine-setup/" +
        name +
        "-" +
        width +
        ".png";
      await page.screenshot({ path: file, fullPage: true });
      report.screens.push(file);
    }
  }
  await shots("providers");
  await page.locator('[data-provider="chatgpt"]').click();
  await page
    .getByRole("button", { name: "Connecter mon compte ChatGPT" })
    .click();
  await expect(page.getByText("ABCD-1234", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Autoriser sur OpenAI" }),
  ).toHaveAttribute("href", "https://auth.openai.com/codex/device");
  await shots("chatgpt-authorization");
  chatgpt = true;
  login = { status: "connected" };
  await page.clock.fastForward(2500);
  await expect(
    page.getByRole("heading", { name: "Choisis ton modèle." }),
  ).toBeVisible();
  await page
    .locator('[data-action="engine-pick"][data-model="fixture-large"]')
    .click();
  await page.locator('select[name="effort"]').selectOption("high");
  await shots("models");
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Tes préférences." }),
  ).toBeVisible();
  await page.locator('input[name="name"]').fill("Alice");
  await page.locator('input[name="timezone"]').fill("Indian/Reunion");
  await shots("preferences");
  await page.getByRole("button", { name: "Valider et terminer" }).click();
  await expect(
    page.getByRole("heading", { name: "Tout est prêt." }),
  ).toBeVisible();
  expect(saved).toEqual({
    provider: "chatgpt",
    model: "fixture-large",
    effort: "high",
    name: "Alice",
    timezone: "Indian/Reunion",
  });
  await shots("ready");
  await page.getByRole("button", { name: "Commencer avec Nora" }).click();
  await expect(page.locator('[data-screen="S003"]')).toBeVisible();
  await page.evaluate(() => (location.hash = "/S055"));
  await page.goto(origin + "/agents?agent=principal");
  await page.locator('[data-action="agent-primary-model"]').click();
  await expect(page.locator("#settings")).toContainText(
    "Défaut des nouvelles conversations",
  );
  await expect(page.locator('select[name="effort"]')).toHaveValue("high");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.goto(origin + "/reglages/fournisseurs");
  await page
    .locator('[data-action="engine-connect"][data-provider="openai-api"]')
    .click();
  await page
    .locator('input[name="key"]')
    .fill("sk-synthetic-key-only-for-fixture");
  await page.getByRole("button", { name: "Enregistrer la connexion" }).click();
  await expect(page.getByRole("alert")).toContainText("clé API est refusée");
  await expect(page.locator('input[name="key"]')).toHaveValue("");
  const stored = await page.evaluate(() =>
    JSON.stringify({
      local: { ...localStorage },
      session: { ...sessionStorage },
    }),
  );
  expect(stored).not.toContain("sk-synthetic");
  expect(report.missionWrites).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
  report.providerVisible = true;
  report.noEarlyCompletion = true;
  report.savedSettingsReachBackend = true;
  report.keyNotStored = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    "qualification/ui/onde-product/regression/engine-setup/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
