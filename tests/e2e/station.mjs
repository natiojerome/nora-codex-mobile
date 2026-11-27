// Browser UI qualification against isolated HTTP fixtures. No real LLM or user data.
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
    const types = {
      ".js": "text/javascript",
      ".json": "application/json",
      ".css": "text/css",
      ".png": "image/png",
      ".html": "text/html",
    };
    res.setHeader(
      "Content-Type",
      types[path.extname(file)] ?? "application/octet-stream",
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
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  fixtureOnly: true,
  modelCalls: 0,
  passed: false,
  routes: [],
  errors: [],
  posts: 0,
};
const screens = JSON.parse(
  await readFile(path.join(dist, "assets/catalog.json"), "utf8"),
);
let authenticated = true,
  missions = [],
  postRecords = [],
  abortNext = true;
const keys = new Map();
try {
  await mkdir("qualification/ui/station", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 360, height: 780 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await context.route("**/ui/**", async (r) => {
    const req = r.request(),
      u = new URL(req.url()),
      name = u.pathname.slice(3);
    const fulfill = (body) =>
      r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    if (name === "/session") return fulfill({ authenticated });
    if (name === "/logout") {
      authenticated = false;
      return fulfill({ ok: true });
    }
    if (!authenticated)
      return r.fulfill({
        status: 401,
        contentType: "application/json",
        body: "{}",
      });
    if (name === "/capabilities")
      return fulfill({
        version: 1,
        engine: { name: "Fixture" },
        voice: false,
        remoteDataConnections: false,
        interactiveApprovals: false,
      });
    if (name === "/missions" && req.method() === "GET")
      return fulfill({ items: missions, nextAfter: null });
    if (name === "/missions" && req.method() === "POST") {
      const key = req.headers()["idempotency-key"],
        input = req.postDataJSON();
      if (!key || input.policy !== "read-only" || input.workspace !== "demo")
        throw Error("Invalid submission contract");
      postRecords.push({ key, prompt: input.prompt });
      report.posts++;
      if (!keys.has(key)) {
        const m = {
          ...input,
          id: crypto.randomUUID(),
          sessionId: input.sessionId ?? crypto.randomUUID(),
          status: "succeeded",
          result: "Réponse de qualification, sans appel modèle.",
          errorCode: null,
          cancelRequested: false,
          createdAt: "2026-11-27T13:00:00.000Z",
          updatedAt: "2026-11-27T13:00:01.000Z",
        };
        keys.set(key, m);
        missions.push(m);
      }
      if (abortNext) {
        abortNext = false;
        return r.abort("failed");
      }
      return fulfill(keys.get(key));
    }
    if (name.endsWith("/events"))
      return fulfill([
        {
          sequence: 1,
          kind: "succeeded",
          data: { fixture: true },
          createdAt: "2026-11-27T13:00:01Z",
        },
      ]);
    return r.fulfill({
      status: 404,
      contentType: "application/json",
      body: "{}",
    });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /Content Security Policy|Refused to/.test(m.text())
    )
      report.errors.push(m.text());
  });
  await page.goto(origin, { waitUntil: "networkidle" });
  await expect(page.locator('[data-screen="S003"]')).toBeVisible();
  for (const meta of screens) {
    await page.evaluate(
      (id) => (location.hash = "/" + id + "?design=1"),
      meta.id,
    );
    await expect(page.locator(`[data-screen="${meta.id}"]`)).toBeVisible();
    await expect(page.locator(".preview-label")).toBeVisible();
    await expect(page.locator(".masthead img[alt=Nora]")).toHaveCount(1);
    if (
      !(await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ))
    )
      throw Error("Overflow " + meta.id);
    if (await page.locator("[style]").count())
      throw Error("Inline styles under CSP " + meta.id);
    report.routes.push({ id: meta.id, design: true });
    if (report.routes.length % 24 === 0)
      console.log(`${report.routes.length}/128 design routes checked`);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  for (const meta of screens) {
    await page.evaluate((id) => (location.hash = "/" + id), meta.id);
    await expect(page.locator(`[data-screen="${meta.id}"]`)).toBeVisible();
    if (
      !(await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ))
    )
      throw Error("Actual route overflow " + meta.id);
    if (
      !(await page
        .locator(".content")
        .evaluateAll((els) =>
          els.every((el) => el.scrollWidth <= el.clientWidth + 1),
        ))
    )
      throw Error("Inner content overflow " + meta.id);
  }
  report.normalRoutes = 128;
  report.innerContentOverflowChecked = true;
  report.normalViewport = { width: 320, height: 568 };
  await page.setViewportSize({ width: 360, height: 780 });
  // Work through real controls with isolated API fixtures.
  await page.evaluate(() => (location.hash = "/S110"));
  await page.locator("[name=name]").fill("Prompt de qualification");
  const promptBody = "Réponds brièvement. <img src=x onerror=alert(1)>";
  await page.locator("[name=body]").fill(promptBody);
  await page
    .getByRole("button", { name: "Enregistrer le prompt", exact: true })
    .click();
  await expect(page.locator(".prompt-item")).toHaveCount(1);
  await expect(page.locator("img[onerror]")).toHaveCount(0);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator(".prompt-item")).toHaveCount(1);
  await page.getByRole("button", { name: "Insérer", exact: true }).click();
  await expect(page.locator("#prompt")).toHaveValue(promptBody);
  if (report.posts) throw Error("Prompt insertion auto-submitted");
  await page.evaluate(() => (location.hash = "/S110"));
  await page.locator("[name=name]").fill("Prompt actif de qualification");
  await page
    .locator("[name=body]")
    .fill("Consigne active choisie pour cette conversation.");
  await page.locator("[name=usage]").selectOption("active");
  await page.locator("[name=scope]").selectOption("conversation");
  await page
    .getByRole("button", { name: "Enregistrer le prompt", exact: true })
    .click();
  await page.evaluate(() => (location.hash = "/S021"));
  await page
    .locator("#prompt")
    .fill("Demande de qualification <script>alert(1)</script>");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Envoyer", exact: true }),
  ).toBeEnabled();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator("#prompt")).toHaveValue(
    "Demande de qualification <script>alert(1)</script>",
  );
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.locator(".bubble.nora")).toContainText(
    "Réponse de qualification",
  );
  if (
    postRecords.length !== 2 ||
    postRecords[0].key !== postRecords[1].key ||
    missions.length !== 1
  )
    throw Error("Ambiguous send duplicated mission");
  await expect(
    page.locator(
      '.bubble.user .message-head [aria-label="Relancer la demande"]',
    ),
  ).toHaveCount(1);
  await expect(
    page.locator(
      '.bubble.nora .message-head [aria-label="Relancer la demande"]',
    ),
  ).toHaveCount(0);
  await expect(page.locator(".bubble.nora .message-meta")).not.toContainText(
    "GPT-5",
  );
  await page.locator('.bubble.user [aria-label="Copier le message"]').click();
  if (
    (await page.evaluate(() => navigator.clipboard.readText())) !==
    missions[0].prompt
  )
    throw Error("Copy mismatch");
  await page.locator("#notice.visible").waitFor({ state: "hidden" });
  await page.evaluate(() => (location.hash = "/S128"));
  await page
    .getByRole("button", { name: "Archiver sur cet appareil", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Voir les archives", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Restaurer sur cet appareil",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Restaurer sur cet appareil", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Voir mes conversations", exact: true })
    .click();
  await expect(page.locator('.route-row[href*="session="]')).toHaveCount(1);
  await page.locator('.route-row[href*="session="]').click();
  report.archiveAndRestore = true;
  if (
    !postRecords[0].prompt.includes(
      "Consigne active choisie pour cette conversation.",
    )
  )
    throw Error("Active prompt not applied");
  report.activePromptScoped = true;
  report.copy = true;
  report.promptInsertAndPersistence = true;
  report.ambiguousSendIdempotentAfterReload = true;
  for (const [width, height] of [
    [320, 568],
    [360, 648],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    if (
      !(await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ))
    )
      throw Error("Conversation overflow " + width);
    const input = await page.locator("#prompt").boundingBox();
    if (input.y < 0 || input.y + input.height > height)
      throw Error("Composer out of viewport");
  }
  await page.setViewportSize({ width: 360, height: 780 });
  await page.screenshot({
    path: "qualification/ui/station/conversation-fixture.png",
  });
  await page.evaluate(() => (location.hash = "/S006"));
  await page.screenshot({ path: "qualification/ui/station/menu.png" });
  await page.evaluate(() => (location.hash = "/S003"));
  await page.screenshot({ path: "qualification/ui/station/home-fixture.png" });
  await page.evaluate(() => (location.hash = "/S021?design=1"));
  await page.screenshot({
    path: "qualification/ui/station/conversation-design.png",
  });
  await page.evaluate(() => (location.hash = "/S083"));
  await page
    .getByRole("button", {
      name: "Se déconnecter de ce navigateur",
      exact: true,
    })
    .click();
  await page.evaluate(() => (location.hash = "/S109"));
  await expect(page.locator(".prompt-item")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Ton espace est privé" }),
  ).toBeVisible();
  report.logoutHidesPrivateData = true;
  if (report.errors.length) throw Error("Browser/CSP errors");
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    "qualification/ui/station/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify({ ...report, routes: report.routes.length }));
