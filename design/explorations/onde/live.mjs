import { chromium, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const url = "https://dev.natio.re/lab/onde/",
  out = "qualification/ui/onde",
  report = {
    at: new Date().toISOString(),
    passed: false,
    deployed: true,
    prototype: true,
    apiCalls: 0,
    assets: 0,
    errors: [],
  };
const browser = await chromium.launch({ headless: true });
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await ctx.route("**/ui/**", (r) => {
    report.apiCalls++;
    return r.abort();
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") report.errors.push(m.text());
  });
  const manifest = await (await ctx.request.get(url + "release.json")).json();
  for (const [asset, hash] of Object.entries(manifest.assets)) {
    const local = createHash("sha256")
      .update(await readFile("design/explorations/onde/site/" + asset))
      .digest("hex");
    const res = await ctx.request.get(url + asset);
    expect(res.ok()).toBe(true);
    expect(
      createHash("sha256")
        .update(await res.body())
        .digest("hex"),
    ).toBe(local);
    expect(hash).toBe(local);
    report.assets++;
  }
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() => document.fonts.check("600 18px Space")),
  ).toBe(true);
  await expect(page.locator("h1")).toHaveText("Prochaine version");
  const input = await page.locator(".input-zone").boundingBox(),
    mic = await page.locator(".voice").boundingBox();
  expect(input.height).toBe(48);
  expect(mic.height).toBe(44);
  expect(input.y + input.height).toBeLessThanOrEqual(mic.y);
  await page.screenshot({ path: out + "/live-conversation-390.png" });
  await page.getByRole("tab", { name: "Plan" }).click();
  await expect(page.locator(".plan-task")).toHaveCount(3);
  await page.screenshot({ path: out + "/live-plan-390.png" });
  await page.getByRole("tab", { name: "Conversation" }).click();
  const appAtlas = await ctx.request.get(
    "https://dev.natio.re/assets/avatars.png",
  );
  const canonical = await readFile("design/identite-v3/avatars.png");
  expect(
    createHash("sha256")
      .update(await appAtlas.body())
      .digest("hex"),
  ).toBe(createHash("sha256").update(canonical).digest("hex"));
  report.productAtlasMatchesTransparentCanonical = true;
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.locator("#panel")).toBeVisible();
  await page.screenshot({ path: out + "/live-menu-390.png" });
  await page.keyboard.press("Escape");
  for (const screen of [
    "today",
    "projects",
    "project",
    "conversations",
    "agents",
    "skills",
    "prompts",
    "personality",
    "providers",
    "mcps",
    "tasks",
    "flows",
    "queue",
    "memory",
    "files",
    "settings",
    "login",
    "signup",
    "onboarding",
  ]) {
    await page.goto(url + "?screen=" + screen, { waitUntil: "networkidle" });
    await page.screenshot({ path: out + "/live-" + screen + "-390.png" });
    expect(await page.locator("body").innerText()).not.toMatch(
      /démo|démonstration/i,
    );
  }
  expect(report.apiCalls).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(out + "/live.json", JSON.stringify(report, null, 2) + "\n");
}
console.log(JSON.stringify(report));
