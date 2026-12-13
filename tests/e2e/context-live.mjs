import { chromium, expect } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
if (!process.argv.includes("--read-only"))
  throw Error("Read-only mode required");
let input = "";
for await (const chunk of process.stdin) input += chunk;
const auth = JSON.parse(input);
input = "";
const origin = "https://dev.natio.re",
  session = "77e00347-be6b-4e4b-92a5-7d882a80fc09",
  folder = "qualification/ui/portable-context";
const browser = await chromium.launch(),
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
  const tools = await (await ctx.request.get(origin + "/ui/tools")).json();
  for (const name of [
    "nora_history",
    "nora_history_read",
    "nora_context_read",
    "nora_context_save",
  ])
    expect(tools.items.some((t) => t.name === name)).toBe(true);
  expect(tools.nativeToolsEnumerated).toBe(false);
  const state = await (
    await ctx.request.get(origin + "/ui/sessions/" + session)
  ).json();
  expect(state.engine.model).toBe("meta/muse-ember-1.1:free");
  for (const name of [
    "assets/conversations.js",
    "assets/usage.js",
    "assets/mission-errors.js",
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
  await page.goto(origin + "/conversations/" + session);
  await expect(page.locator(".bubble.user").first()).toBeVisible();
  await expect(page.locator(".bubble.nora").last()).toBeVisible();
  await page.locator('[data-action="usage-open"]').click();
  await expect(page.getByRole("dialog")).toContainText("Cache lu :");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("dialog")
      .screenshot({ path: folder + "/live-" + width + ".png" });
  }
  expect(report.errors).toEqual([]);
  expect(report.blockedWrites).toBe(0);
  report.checks = {
    toolsAdvertised: 4,
    selectedModelPreserved: true,
    buildVerified: true,
    cacheResourceVisible: true,
    widths: 4,
    existingConversationVisible: true,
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
