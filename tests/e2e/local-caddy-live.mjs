import { chromium, expect } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { paths } from "../../apps/web/dist/assets/route-paths.js";
if (!process.argv.includes("--read-only"))
  throw Error("Read-only mode required");
let input = "";
for await (const chunk of process.stdin) input += chunk;
const auth = JSON.parse(input);
input = "";
const origin = "https://dev.natio.re",
  folder = "qualification/ui/local-admin",
  browser = await chromium.launch(),
  ctx = await browser.newContext({ viewport: { width: 390, height: 900 } }),
  report = {
    passed: false,
    deployed: true,
    modelCalls: 0,
    blockedWrites: 0,
    errors: [],
    checks: {},
  };
try {
  await mkdir(folder, { recursive: true });
  await ctx.addCookies([
    {
      name: "__Host-nora-session",
      value: auth.token,
      domain: "dev.natio.re",
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    },
  ]);
  auth.token = "";
  await ctx.route("**/ui/**", (r) => {
    if (r.request().method() === "GET") return r.continue();
    report.blockedWrites++;
    return r.abort();
  });
  const cat = await (await ctx.request.get(origin + "/ui/mcp/local")).json(),
    module = cat.items.find((i) => i.id === "local:caddy");
  expect(module.status).toBe("connected");
  expect(module.exposed).toBe(true);
  expect(module.toolDetails.map((t) => t.name)).toEqual([
    "admin_read",
    "admin_plan",
    "admin_apply",
    "admin_operation_get",
    "admin_rollback",
  ]);
  expect(cat.items.length).toBe(3);
  expect(
    cat.items.every(
      (i) =>
        i.status === "connected" && i.exposed && i.toolDetails.length === 5,
    ),
  ).toBe(true);
  const connections = async () => {
    const r = await (
      await ctx.request.get(origin + "/ui/mcp/connections")
    ).json();
    return r.items
      .map((i) => ({
        id: i.id,
        enabled: i.enabled,
        auth: i.auth,
        version: i.version,
        allowedTools: i.allowedTools,
        projectIds: i.projectIds,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
  };
  const before = await connections();
  for (const name of [
    "assets/remote-mcp.js",
    "assets/local-mcps.js",
    "assets/tools.js",
  ])
    expect(
      createHash("sha256")
        .update(await (await ctx.request.get(origin + "/" + name)).body())
        .digest("hex"),
    ).toBe(
      createHash("sha256")
        .update(await readFile("apps/web/dist/" + name))
        .digest("hex"),
    );
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.goto(origin + paths.S061);
  await page.locator("#mcp-server-search").fill("Caddy");
  const card = page.locator('[data-local-mcp="local:caddy"]');
  await expect(card).toBeVisible();
  await expect(
    page.getByText("Chargement des données MCP…", { exact: true }),
  ).toHaveCount(0, { timeout: 30000 });
  await card.locator("summary").click();
  await expect(card).toContainText("Connecté");
  await expect(card).toContainText("admin_read");
  await expect(card).toContainText("admin_plan");
  await expect(card.locator("button")).toHaveCount(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/live-mcps-" + width + ".png" });
  }
  await page.goto(origin + paths.S156);
  await page.locator("#tool-search").fill("Caddy");
  await expect(page.locator("#tools-results .capability-row")).toHaveCount(5);
  await expect(page.locator("#tools-results")).toContainText("Nora · lecture");
  await page
    .locator("#tools-results .capability-row")
    .filter({ hasText: "admin_apply" })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "Nom transmis au modèle",
  );
  await expect(page.getByRole("dialog")).toContainText("Nora · action");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("dialog")
      .screenshot({ path: folder + "/live-tools-" + width + ".png" });
  }
  expect(await connections()).toEqual(before);
  expect(report.errors).toEqual([]);
  expect(report.blockedWrites).toBe(0);
  report.checks = {
    actualLocalCatalog: true,
    views: 2,
    widths: 4,
    connected: true,
    threeModules: cat.items.length === 3,
    connectionsPreserved: before.length,
    buildVerified: true,
  };
  report.passed = true;
} finally {
  report.qaSessionRevoked = (
    await ctx.request.post(origin + "/ui/logout", {
      headers: { Origin: origin },
    })
  ).ok();
  await writeFile(folder + "/live.json", JSON.stringify(report, null, 2));
  await browser.close();
}
console.log(JSON.stringify(report));
