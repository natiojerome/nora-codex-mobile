import { chromium, expect } from "@playwright/test";
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
if (!process.argv.includes("--read-only"))
  throw Error("Read-only verification required");
let input = "";
for await (const chunk of process.stdin) input += chunk;
const credentials = JSON.parse(input);
input = "";
const origin = "https://dev.natio.re";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 700 },
});
await context.addCookies([
  {
    name: "__Host-nora-session",
    value: credentials.token,
    domain: "dev.natio.re",
    path: "/",
    secure: true,
    httpOnly: true,
    sameSite: "Strict",
  },
]);
credentials.token = "";
const report = {
  passed: false,
  deployed: true,
  readOnly: true,
  modelCalls: 0,
  blockedWrites: 0,
  errors: [],
  checks: {},
};
await context.route("**/ui/**", (r) => {
  if (r.request().method() === "GET") return r.continue();
  report.blockedWrites++;
  return r.abort();
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
page.on("pageerror", (e) => report.errors.push(e.message));
try {
  const release = await (
    await context.request.get(origin + "/release.json")
  ).json();
  for (const [asset, hash] of Object.entries(release.assetsSha256)) {
    expect(
      createHash("sha256")
        .update(await readFile("apps/web/dist/" + asset))
        .digest("hex"),
    ).toBe(hash);
    expect(
      createHash("sha256")
        .update(await (await context.request.get(origin + "/" + asset)).body())
        .digest("hex"),
    ).toBe(hash);
  }
  report.checks.assetsMatchBuild = Object.keys(release.assetsSha256).length;

  const toolsResponse = await context.request.get(origin + "/ui/tools");
  expect(toolsResponse.status()).toBe(200);
  const toolCatalogue = await toolsResponse.json();
  expect(toolCatalogue.items).toHaveLength(12);
  const mcpResponse = await context.request.get(origin + "/ui/data/status");
  expect(mcpResponse.status()).toBe(200);
  const mcp = await mcpResponse.json();
  report.inventory = {
    localTools: toolCatalogue.items.filter((t) => t.origin === "local").length,
    mcpReadWrappers: toolCatalogue.items.filter((t) => t.origin === "mcp")
      .length,
    connections: mcp.services.map((s) => ({
      service: s.id,
      connected: s.connected,
      tools: s.tools,
      truncated: !!s.truncated,
    })),
  };
  const skillsResponse = await context.request.get(
    origin + "/ui/skills?workspace=demo",
  );
  expect(skillsResponse.status()).toBe(200);
  const skills = await skillsResponse.json();
  const teamResponse = await context.request.get(origin + "/ui/team");
  expect(teamResponse.status()).toBe(200);
  const team = await teamResponse.json();
  report.inventory.nativeSkills = skills.items.length;
  report.inventory.teamSkills = team.agents.reduce(
    (n, a) => n + a.skills.length,
    0,
  );
  report.inventory.specialists = team.agents.length;
  report.checks.formats = [];
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    for (const [pathname, id] of [
      ["/outils", "S156"],
      ["/skills", "S151"],
      ["/connexions", "S061"],
    ]) {
      await page.goto(origin + pathname);
      await expect(
        page.locator('.actual[data-screen="' + id + '"]'),
      ).toBeVisible();
      await expect(page.locator(".capability-navigation")).toBeVisible();
      if (id === "S156") {
        await expect(page.locator(".capability-row")).toHaveCount(
          report.inventory.localTools +
            mcp.services
              .filter((s) => s.connected)
              .reduce((n, s) => n + (s.toolDetails?.length ?? 0), 0),
        );
        await page.locator(".capability-row").first().click();
        await expect(page.locator("#settings")).toBeVisible();
        await page.keyboard.press("Escape");
      }
      if (id === "S061")
        await expect(page.locator(".connection-service")).toHaveCount(
          mcp.services.length,
        );
      if (id === "S151")
        await expect(page.locator(".skill-row")).toHaveCount(
          skills.items.length,
        );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    report.checks.formats.push(width);
  }
  expect(report.errors).toEqual([]);
  expect(report.blockedWrites).toBe(0);
  report.passed = true;
} finally {
  const loggedOut = await context.request.post(origin + "/ui/logout", {
    headers: { Origin: origin },
  });
  report.qaSessionRevoked = loggedOut.ok();
  await browser.close();
  await mkdir("output/playwright/capabilities", { recursive: true });
  await writeFile(
    "output/playwright/capabilities/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
