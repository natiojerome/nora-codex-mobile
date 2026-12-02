import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
// Inline account browser qualification: no portal tab, password persistence or model call.
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const dist = path.resolve("apps/web/dist");
const server = createServer(async (req, res) => {
  try {
    const p = new URL(req.url, "http://localhost").pathname;
    const file = path.resolve(dist, "." + fixturePath(p));
    if (!file.startsWith(dist + path.sep)) return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".js": "text/javascript",
        ".json": "application/json",
        ".css": "text/css",
        ".html": "text/html",
        ".png": "image/png",
      }[path.extname(file)] ?? "application/octet-stream",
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
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  fixtureOnly: true,
  modelCalls: 0,
  passed: false,
  states: [],
  screenshots: [],
  errors: [],
  externalRequests: 0,
};
let configured = false,
  authenticated = false,
  bootstrapReady = false,
  result = "auth_failed",
  privateCalls = 0,
  submissions = 0;
try {
  await mkdir("qualification/ui/onde-product/regression/onboarding", {
    recursive: true,
  });
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  await context.route("**/*", async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (u.origin !== origin) {
      report.externalRequests++;
      return route.abort();
    }
    if (!u.pathname.startsWith("/ui/")) return route.continue();
    const send = (v, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(v),
      });
    if (u.pathname === "/ui/notifications")
      return send({ items: [], unread: 0, next: null, through: "0" });
    if (u.pathname === "/ui/session")
      return send({
        authenticated,
        accountRequired: true,
        configured,
        bootstrapReady,
        server: "https://mcps.natio.re",
        ...(authenticated
          ? {
              account: {
                id: "00000000-0000-4000-8000-000000000001",
                email: "alice@example.test",
              },
              services: ["memory", "projects", "vault"],
            }
          : {}),
      });
    if (u.pathname === "/ui/engine")
      return send({
        required: true,
        ready: false,
        available: true,
        version: "0.167.0",
        profile: null,
        providers: [
          {
            id: "chatgpt",
            name: "ChatGPT",
            configured: false,
            connected: false,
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
            configured: false,
            connected: false,
          },
        ],
        login: null,
      });
    if (u.pathname === "/ui/account/connect") {
      const input = req.postDataJSON();
      submissions++;
      expect(input.consent).toBe(true);
      expect(input.email).toBe("alice@example.test");
      if (result === "connected") {
        authenticated = true;
        configured = true;
      }
      return send({
        status: result,
        ...(result === "weak_password" ? { passwordMin: 15 } : {}),
      });
    }
    if (u.pathname === "/ui/logout") {
      authenticated = false;
      return send({ ok: true });
    }
    if (!authenticated) {
      privateCalls++;
      return send({}, 401);
    }
    if (u.pathname === "/ui/missions")
      return send({ items: [], nextAfter: null });
    if (u.pathname === "/ui/capabilities")
      return send({
        version: 1,
        engine: { name: "Fixture" },
        voice: false,
        interactiveApprovals: false,
        remoteDataConnections: false,
      });
    throw Error("Unexpected API route");
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") report.errors.push(m.text());
  });
  await page.goto(origin);
  await expect(
    page.getByText("Cette installation attend son propriétaire.", {
      exact: false,
    }),
  ).toBeVisible();
  expect(
    await page.getByRole("button", { name: "Créer un compte" }).count(),
  ).toBe(0);
  bootstrapReady = true;
  await page.reload();
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await expect(
    page.getByRole("heading", { name: "Créer ton compte." }),
  ).toBeVisible();
  async function shot(name) {
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 648 });
      expect(
        await page.evaluate(() =>
          [...document.querySelectorAll("body,.content,.onboarding-wrap")].some(
            (e) => e.scrollWidth > e.clientWidth + 1,
          ),
        ),
      ).toBe(false);
      const file =
        "qualification/ui/onde-product/regression/onboarding/" +
        name +
        "-" +
        width +
        ".png";
      await page.screenshot({ path: file, fullPage: true });
      report.screenshots.push(file);
    }
  }
  await shot("register-inline");
  await page.locator('[name="email"]').fill("alice@example.test");
  await page.locator('[name="password"]').fill("synthetic secret phrase");
  await page.getByRole("button", { name: "Afficher le mot de passe" }).click();
  await expect(page.locator('[name="password"]')).toHaveAttribute(
    "type",
    "text",
  );
  await expect(page.locator('[name="password"]')).toHaveValue(
    "synthetic secret phrase",
  );
  await page.getByRole("button", { name: "Masquer le mot de passe" }).click();
  result = "registration_denied";
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByRole("alert")).toContainText("adresse est autorisée");
  await expect(page.locator('[name="password"]')).toHaveValue("");
  report.states.push(
    "inline registration, password visibility and invitation policy",
  );
  result = "weak_password";
  await page.locator('[name="password"]').fill("short");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByRole("alert")).toContainText("15 caractères");
  await page.getByRole("button", { name: "Retour", exact: true }).click();
  await page.getByRole("button", { name: "J’ai déjà un compte" }).click();
  await expect(page.locator('[name="name"]')).toHaveCount(0);
  await shot("login-inline");
  result = "auth_failed";
  await page.locator('[name="password"]').fill("synthetic wrong");
  await page.getByRole("button", { name: "Me connecter à Nora" }).click();
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await expect(page.locator('[name="email"]')).toHaveValue(
    "alice@example.test",
  );
  await expect(page.locator('[name="password"]')).toHaveValue("");
  await shot("login-error");
  report.states.push("incorrect password clears only the password");
  result = "wrong_account";
  await page.locator('[name="password"]').fill("synthetic other owner");
  await page.getByRole("button", { name: "Me connecter à Nora" }).click();
  await expect(page.getByRole("alert")).toContainText("propriétaire");
  result = "connected";
  await page.locator('[name="password"]').fill("synthetic successful");
  await page.getByRole("button", { name: "Me connecter à Nora" }).click();
  await expect(
    page.getByRole("heading", { name: "Choisis ton fournisseur." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Commencer avec Nora" }),
  ).toHaveCount(0);
  report.states.push(
    "MCP connection continues to provider setup; onboarding remains incomplete",
  );
  expect(context.pages().length).toBe(1);
  expect(report.externalRequests).toBe(0);
  expect(privateCalls).toBe(0);
  expect(submissions).toBe(5);
  const storage = await page.evaluate(() =>
    JSON.stringify({
      local: { ...localStorage },
      session: { ...sessionStorage },
    }),
  );
  expect(storage).not.toContain("synthetic");
  expect(storage).not.toContain("password");
  expect(storage).not.toContain("nora-account-flow");
  authenticated = false;
  await page.reload();
  await expect(
    page.getByRole("button", { name: "J’ai déjà un compte" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Créer un compte" }),
  ).toHaveCount(0);
  report.states.push(
    "same-page MCP login continues setup, no popup or credential in storage",
    "owner-bound installation",
  );
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    "qualification/ui/onde-product/regression/onboarding/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
