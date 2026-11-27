// Browser onboarding fixtures. Real portal SQL and gateway security have separate suites.
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const dist = path.resolve("apps/web/dist");
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const file = path.resolve(
      dist,
      "." + (pathname === "/" ? "/index.html" : pathname),
    );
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
};
let configured = false,
  authenticated = false,
  bootstrapReady = false,
  pollStatus = "pending",
  privateCalls = 0,
  starts = [];
try {
  await mkdir("qualification/ui/onboarding", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  await context.route("**/ui/**", async (route) => {
    const req = route.request(),
      p = new URL(req.url()).pathname;
    const send = (v, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(v),
      });
    if (p === "/ui/session")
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
    if (p === "/ui/account/cancel") return send({ ok: true });
    if (p === "/ui/account/start") {
      const intent = req.postDataJSON().intent;
      starts.push(intent);
      return send({
        flowId: "f".repeat(64),
        userCode: "ABCDEF0123",
        url:
          "https://mcps.natio.re/connect?user_code=ABCDEF0123" +
          (intent === "register" ? "&screen_hint=signup" : ""),
        interval: 5,
        expiresIn: 600,
      });
    }
    if (p === "/ui/account/poll") {
      if (pollStatus === "connected") {
        authenticated = true;
        configured = true;
      }
      return send({ status: pollStatus, interval: 5 });
    }
    if (p === "/ui/logout") {
      authenticated = false;
      return send({ ok: true });
    }
    if (!authenticated) {
      privateCalls++;
      return send({}, 401);
    }
    if (p === "/ui/missions") return send({ items: [], nextAfter: null });
    if (p === "/ui/capabilities")
      return send({
        version: 1,
        engine: { name: "Fixture" },
        voice: false,
        interactiveApprovals: false,
        remoteDataConnections: false,
      });
    throw Error("Unexpected route " + p);
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") report.errors.push(m.text());
  });
  await page.clock.install();
  await page.goto(origin);
  await expect(
    page.getByText("Cette installation attend son propriétaire.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Créer un compte" }),
  ).toHaveCount(0);
  report.states.push("unclaimed installation cannot be taken over publicly");
  bootstrapReady = true;
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Créer un compte" }),
  ).toBeVisible();
  async function shot(name) {
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 648 });
      const overflow = await page.evaluate(() =>
        [...document.querySelectorAll("body,.content,.onboarding-wrap")].some(
          (e) => e.scrollWidth > e.clientWidth + 1,
        ),
      );
      expect(overflow).toBe(false);
      const file = "qualification/ui/onboarding/" + name + "-" + width + ".png";
      await page.screenshot({ path: file, fullPage: true });
      report.screenshots.push(file);
    }
  }
  await shot("welcome");
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await expect(
    page.getByRole("link", { name: "Continuer sur mcps.natio.re" }),
  ).toHaveAttribute("href", /screen_hint=signup/);
  expect(starts).toEqual(["register"]);
  await shot("authorize");
  await page.reload();
  await expect(page.getByText("ABCDEF0123", { exact: true })).toBeVisible();
  report.states.push(
    "registration handoff and pending authorization survive reload",
  );
  pollStatus = "denied";
  await page.clock.fastForward(6000);
  await expect(page.getByRole("alert")).toContainText("Connexion refusée");
  report.states.push("refusal");
  await shot("refused");
  pollStatus = "pending";
  await page.getByRole("button", { name: "J’ai déjà un compte" }).click();
  await expect(
    page.getByRole("link", { name: "Continuer sur mcps.natio.re" }),
  ).not.toHaveAttribute("href", /signup/);
  pollStatus = "wrong_account";
  await page.clock.fastForward(6000);
  await expect(page.getByRole("alert")).toContainText("compte propriétaire");
  report.states.push("existing account and wrong owner");
  await page.getByRole("button", { name: "J’ai déjà un compte" }).click();
  await expect(page.getByText("ABCDEF0123", { exact: true })).toBeVisible();
  pollStatus = "pending";
  await page.clock.fastForward(601000);
  await expect(page.getByRole("alert")).toContainText("expiré");
  report.states.push("expiration");
  await page.getByRole("button", { name: "J’ai déjà un compte" }).click();
  await expect(page.getByText("ABCDEF0123", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Annuler et recommencer" }).click();
  await expect(
    page.getByRole("button", { name: "J’ai déjà un compte" }),
  ).toBeVisible();
  report.states.push("cancel pending authorization");
  await page.getByRole("button", { name: "J’ai déjà un compte" }).click();
  await expect(page.getByText("ABCDEF0123", { exact: true })).toBeVisible();
  pollStatus = "connected";
  await page.clock.fastForward(6000);
  await expect(
    page.getByRole("heading", { name: "Bienvenue à bord." }),
  ).toBeVisible();
  await expect(
    page.getByText("alice@example.test", { exact: true }),
  ).toBeVisible();
  await shot("connected");
  await page.getByRole("button", { name: "Ouvrir mon QG" }).click();
  await expect(page.locator('[data-screen="S003"]')).toBeVisible();
  report.states.push("connected summary and QG");
  expect(privateCalls).toBe(0);
  authenticated = false;
  await page.reload();
  await expect(
    page.getByRole("button", { name: "J’ai déjà un compte" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Créer un compte" }),
  ).toHaveCount(0);
  report.states.push("bound installation offers account login only");
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    "qualification/ui/onboarding/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
