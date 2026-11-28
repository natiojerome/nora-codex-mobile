import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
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
  checks: {},
  errors: [],
};
const owner = randomUUID();
const id = randomUUID(),
  second = randomUUID();
const base = {
  id,
  title:
    "Préférence de rendez-vous pour une équipe au nom particulièrement long",
  content: "Le matin <script>window.pwned=true</script>",
  excerpt: "Le matin <script>window.pwned=true</script>",
  kind: "preference",
  scope: "project",
  tags: ["agenda"],
  context: { namespace: "nora-projects", id: randomUUID() },
  source: { namespace: "conversation", reference: randomUUID() },
  confidence: 0.9,
  version: 2,
  createdAt: "2026-11-28T10:00:00Z",
  updatedAt: "2026-11-28T12:00:00Z",
};
let records = [structuredClone(base)],
  createCalls = [],
  patches = [],
  forgotten = 0,
  loseCreate = true,
  conflict = true,
  searches = [],
  policy = { projectTools: true, memoryTools: false };
let holdPatch = false,
  releasePatch;
const receipts = new Map();
const ctx = await browser.newContext({ viewport: { width: 320, height: 568 } }),
  page = await ctx.newPage();
await ctx.route("**/ui/**", async (r) => {
  const req = r.request(),
    u = new URL(req.url()),
    p = u.pathname,
    method = req.method();
  const body = method === "GET" ? null : req.postDataJSON();
  const send = (json, status = 200) => r.fulfill({ json, status });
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
      profile: {
        provider: "chatgpt",
        model: "fixture",
        effort: "low",
        name: "Fixture",
        timezone: "UTC",
      },
      providers: [
        { id: "chatgpt", name: "ChatGPT", connected: true, configured: true },
      ],
      login: null,
    });
  if (p === "/ui/capabilities")
    return send({ version: 1, engine: { name: "codex" } });
  if (p === "/ui/missions" || p === "/ui/sessions")
    return send({ items: [], nextAfter: null });
  if (p === "/ui/data/status")
    return send({
      services: [{ id: "memory", connected: true, configured: true, tools: 8 }],
    });
  if (p === "/ui/mcp/policy") {
    if (method === "POST") policy = { ...policy, ...body };
    return send(policy);
  }
  if (p === "/ui/memories" && method === "GET") {
    searches.push(Object.fromEntries(u.searchParams));
    const filtered = records.filter(
      (m) =>
        (!u.searchParams.get("query") ||
          m.title.includes(u.searchParams.get("query"))) &&
        (!u.searchParams.get("scope") ||
          m.scope === u.searchParams.get("scope")) &&
        (!u.searchParams.get("kind") || m.kind === u.searchParams.get("kind")),
    );
    if (u.searchParams.has("cursor"))
      return send({
        items: [{ ...base, id: second, title: "Seconde page" }],
        nextCursor: null,
      });
    return send({
      items: filtered.map((m) => ({ ...m, excerpt: m.content.slice(0, 240) })),
      nextCursor: !u.searchParams.get("query") ? "opaque" : null,
    });
  }
  if (p === "/ui/memories" && method === "POST") {
    createCalls.push(body);
    if (receipts.has(body.operationId))
      return send(receipts.get(body.operationId));
    const m = {
      ...base,
      ...body,
      id: randomUUID(),
      version: 1,
      context: body.context ?? null,
      source: { namespace: "nora-ui", reference: body.operationId },
    };
    records.push(m);
    receipts.set(body.operationId, m);
    if (loseCreate) {
      loseCreate = false;
      return r.abort("failed");
    }
    return send(m);
  }
  const match =
    /^\/ui\/memories\/([a-f0-9-]{36})(?:\/(revisions|forget))?$/.exec(p);
  if (match) {
    const m = records.find((m) => m.id === match[1]);
    if (!m) return send({ error: { code: "DATA_NOT_FOUND" } }, 404);
    if (match[2] === "revisions")
      return send({
        items: [{ ...m, version: 1, content: "Ancienne préférence" }],
        nextCursor: null,
      });
    if (match[2] === "forget") {
      expect(body).toEqual({ expectedVersion: m.version, confirm: true });
      forgotten++;
      records = records.filter((x) => x.id !== m.id);
      return send({ id: m.id, forgotten: true });
    }
    if (method === "PATCH") {
      patches.push(body);
      if (holdPatch)
        await new Promise((resolve) => {
          releasePatch = resolve;
        });
      if (conflict) {
        conflict = false;
        m.version++;
        m.content = "Modification depuis un autre harness";
        return send({ error: { code: "DATA_CONFLICT" } }, 409);
      }
      if (body.expectedVersion !== m.version)
        return send({ error: { code: "DATA_CONFLICT" } }, 409);
      Object.assign(m, body, { version: m.version + 1 });
      return send(m);
    }
    return send(m);
  }
  return send({ error: { code: "UNEXPECTED_FIXTURE_ROUTE" } }, 404);
});
page.on("pageerror", (e) => report.errors.push(e.message));
const folder = "qualification/ui/onde-product/regression/memory";
async function geometry() {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  if (await page.locator("#settings[open]").count())
    expect(
      await page
        .locator("#settings")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
}
try {
  await mkdir(folder, { recursive: true });
  await page.goto(origin + "/memoire", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("heading", { name: "Mémoire", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".memory-card")).toHaveCount(1);
  await geometry();
  expect(
    await page
      .locator(".memory-card p")
      .first()
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBe(true);
  await page.screenshot({ path: folder + "/list-initial-320.png" });
  await page
    .getByRole("button", { name: "Charger la suite", exact: true })
    .click();
  await expect(page.locator(".memory-card")).toHaveCount(2);
  report.checks.pagination = true;
  await page
    .locator('#memory-search-form [name="scope"]')
    .selectOption("project");
  await page
    .locator('#memory-search-form [name="kind"]')
    .selectOption("preference");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  expect(searches.at(-1).scope).toBe("project");
  expect(searches.at(-1).kind).toBe("preference");
  await page.locator(".memory-card").first().click();
  await expect(page.locator("#settings")).toHaveAttribute(
    "aria-label",
    "Souvenir",
  );
  await expect(
    page.getByText(base.source.reference, { exact: false }),
  ).toBeVisible();
  expect(await page.evaluate(() => !!window.pwned)).toBe(false);
  await geometry();
  await page.screenshot({ path: folder + "/detail-top-320.png" });
  await page.getByRole("button", { name: "Historique", exact: true }).click();
  await page.locator(".memory-history summary").click();
  await expect(
    page.getByText("Ancienne préférence", { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: folder + "/detail-320.png" });
  report.checks.provenanceHistoryAndEscaping = true;
  await page.getByRole("button", { name: "Modifier", exact: true }).click();
  await page
    .locator('#memory-editor-form [name="content"]')
    .fill("Correction locale conservée après conflit");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Enregistrer", exact: true }),
  ).toBeDisabled();
  await expect(
    page.locator('#memory-editor-form [name="content"]'),
  ).toHaveValue("Correction locale conservée après conflit");
  await page
    .getByRole("button", { name: "Relire la version actuelle", exact: true })
    .click();
  await expect(
    page.getByText("Modification depuis un autre harness", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Continuer avec la version relue",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(
    page
      .locator("#settings")
      .getByText("Correction locale conservée après conflit", {
        exact: true,
      }),
  ).toBeVisible();
  expect(patches.at(-1).expectedVersion).toBe(3);
  expect(patches.at(-1).source).toBeUndefined();
  expect(records[0].source).toEqual(base.source);
  report.checks.conflictRereadAndMetadataPreserved = true;
  await page.getByRole("button", { name: "Oublier", exact: true }).click();
  expect(forgotten).toBe(0);
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  expect(forgotten).toBe(0);
  await page.getByRole("button", { name: "Oublier", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirmer l’oubli", exact: true })
    .click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(forgotten).toBe(1);
  report.checks.explicitForget = true;
  await page.locator('#memory-search-form [name="scope"]').selectOption("");
  await page.locator('#memory-search-form [name="kind"]').selectOption("");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await page
    .getByRole("button", { name: "Nouveau souvenir", exact: true })
    .click();
  await page
    .locator('#memory-editor-form [name="title"]')
    .fill("Souvenir synthétique après coupure");
  await page
    .locator('#memory-editor-form [name="content"]')
    .fill("Ne doit pas être dupliqué");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(
    page.getByRole("button", {
      name: "Vérifier la même création",
      exact: true,
    }),
  ).toBeVisible();
  expect(createCalls).toHaveLength(1);
  await page
    .getByRole("button", { name: "Vérifier la même création", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Modifier", exact: true }),
  ).toBeVisible();
  expect(createCalls).toHaveLength(2);
  expect(createCalls[1]).toEqual(createCalls[0]);
  expect(receipts.size).toBe(1);
  expect(
    await page.evaluate(
      () =>
        Object.values(sessionStorage).join("") +
        Object.values(localStorage).join(""),
    ),
  ).not.toContain("Souvenir synthétique après coupure");
  report.checks.creationRetryWithoutDuplicateOrBrowserStorage = true;
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator(".memory-card").first()).toBeVisible();
  await page.evaluate(
    (owner) =>
      sessionStorage.setItem(
        "nora-memory-unverified:" + owner,
        crypto.randomUUID(),
      ),
    owner,
  );
  await page.reload({ waitUntil: "networkidle" });
  await expect(
    page.getByRole("button", { name: "Nouveau souvenir", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Recherche vérifiée", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Nouveau souvenir", exact: true }),
  ).toBeEnabled();
  report.checks.reloadRequiresSearchAfterUncertainCreation = true;
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await geometry();
    await page.screenshot({ path: folder + "/list-" + width + ".png" });
  }
  report.cardGeometry = await page
    .locator(".memory-card p")
    .first()
    .evaluate((el) => ({
      width: el.clientWidth,
      scroll: el.scrollWidth,
      wrap: getComputedStyle(el).overflowWrap,
      whiteSpace: getComputedStyle(el).whiteSpace,
    }));
  expect(report.cardGeometry.scroll).toBeLessThanOrEqual(
    report.cardGeometry.width + 1,
  );
  report.checks.mobileTabletDesktop = true;
  await page.locator(".memory-card").first().click();
  await page.getByRole("button", { name: "Modifier", exact: true }).click();
  holdPatch = true;
  await page
    .locator('#memory-editor-form [name="content"]')
    .fill("Modification lente");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect.poll(() => typeof releasePatch).toBe("function");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Nouveau souvenir", exact: true }),
  ).toBeDisabled();
  holdPatch = false;
  releasePatch();
  await expect(
    page.getByRole("button", { name: "Nouveau souvenir", exact: true }),
  ).toBeEnabled();
  await expect(page.locator("#settings")).not.toBeVisible();
  report.checks.closeDuringWriteCannotStartAnotherMutation = true;

  await page.goto(origin + "/connexions", { waitUntil: "networkidle" });
  await page
    .getByRole("switch", { name: "Lecture mémoire pour Nora", exact: true })
    .click();
  await expect(
    page.getByRole("switch", {
      name: "Lecture mémoire pour Nora",
      exact: true,
    }),
  ).toHaveAttribute("aria-checked", "true");
  expect(policy).toEqual({ projectTools: true, memoryTools: true });
  report.checks.independentPermission = true;
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await ctx.close();
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
