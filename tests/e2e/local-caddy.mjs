import { fixturePath } from "./routing-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { paths } from "../../apps/web/dist/assets/route-paths.js";
import { noraTools } from "../../dist/server/contracts/nora-tools.js";
const catalog = JSON.parse(
    await readFile("dist/server/assets/local-mcps.json", "utf8"),
  ),
  dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/local-caddy";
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
  browser = await chromium.launch(),
  ctx = await browser.newContext({ viewport: { width: 390, height: 900 } }),
  page = await ctx.newPage(),
  owner = randomUUID();
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  writes: 0,
  errors: [],
  checks: {},
};
let remoteFail = false,
  localFail = false;
page.on("pageerror", (e) => report.errors.push(e.message));
await ctx.route("**/ui/**", async (r) => {
  const req = r.request(),
    p = new URL(req.url()).pathname,
    send = (json, status = 200) => r.fulfill({ json, status });
  if (req.method() !== "GET") {
    report.writes++;
    return r.abort();
  }
  if (p === "/ui/session")
    return send({
      authenticated: true,
      accountRequired: true,
      configured: true,
      mcpConnections: true,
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
        name: "Nora",
        timezone: "UTC",
      },
      providers: [],
      login: null,
    });
  if (p === "/ui/capabilities")
    return send({ version: 1, engine: { name: "codex" } });
  if (p === "/ui/mcp/local")
    return send(
      localFail ? { error: { code: "LOCAL_MCP_UNAVAILABLE" } } : catalog,
      localFail ? 503 : 200,
    );
  if (p === "/ui/mcp/connections")
    return send(
      remoteFail
        ? { error: { code: "MCP_UNAVAILABLE" } }
        : { items: [], truncated: false },
      remoteFail ? 503 : 200,
    );
  if (p === "/ui/tools") return send({ items: noraTools });
  if (p === "/ui/data/status") return send({ services: [] });
  if (p === "/ui/mcp/policy")
    return send({ projectTools: false, memoryTools: false });
  if (p === "/ui/missions" || p === "/ui/sessions")
    return send({ items: [], nextAfter: null });
  if (p === "/ui/projects") return send({ items: [], nextCursor: null });
  return send({ error: { code: "NOT_FOUND" } }, 404);
});
try {
  await mkdir(folder, { recursive: true });
  await page.goto(origin + paths.S061);
  const card = page.locator('[data-local-mcp="local:caddy"]');
  await expect(card).toBeVisible();
  await expect(card).toContainText("Non raccordé");
  await card.locator("summary").click();
  await expect(card.locator(".local-mcp-detail")).toBeVisible();
  await expect(card).toContainText("proxy_status");
  await expect(card).toContainText("proxy_plan");
  await expect(card.locator("button")).toHaveCount(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/mcps-" + width + ".png" });
  }
  await page
    .getByRole("searchbox", { name: "Rechercher un serveur MCP" })
    .fill("proxy_status");
  await expect(card).toBeVisible();
  await page
    .getByRole("searchbox", { name: "Rechercher un serveur MCP" })
    .fill("no-such-module");
  await expect(card).toHaveCount(0);
  await page.goto(origin + paths.S156);
  await page.locator("#tool-search").fill("Caddy");
  await expect(page.locator("#tools-results .capability-row")).toHaveCount(2);
  await expect(page.locator("#tools-results")).toContainText("Non raccordé");
  await page
    .locator('#tools-results [data-action="tools-detail"]')
    .first()
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "non transmis au modèle",
  );
  await expect(page.getByRole("dialog")).not.toContainText(
    "Nom transmis au modèle",
  );
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/tools-" + width + ".png" });
  }
  remoteFail = true;
  await page.goto(origin + paths.S061);
  await expect(card).toBeVisible();
  await expect(page.getByRole("alert")).toBeVisible();
  localFail = true;
  remoteFail = false;
  await page.goto(origin + paths.S156);
  await expect(page.getByRole("alert")).toContainText("modules MCP locaux");
  await page.locator("#tool-search").fill("nora_history");
  await expect(page.locator("#tools-results .capability-row")).toHaveCount(2);
  await expect(page.locator("#tools-results")).not.toContainText(
    "proxy_status",
  );
  expect(report.writes).toBe(0);
  expect(report.errors).toEqual([]);
  report.checks = {
    actualBuildCatalog: true,
    views: 2,
    widths: 4,
    search: true,
    disconnectedExplicit: true,
    noExecutionControl: true,
    independentFailures: true,
    localToolsRetained: true,
  };
  report.passed = true;
} finally {
  await writeFile(folder + "/report.json", JSON.stringify(report, null, 2));
  await browser.close();
  await new Promise((r) => server.close(r));
}
console.log(JSON.stringify(report));
