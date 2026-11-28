import { chromium, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const url = "https://dev.natio.re/lab/circuit/",
  out = "qualification/ui/circuit",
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
      .update(await readFile("design/explorations/circuit/site/" + asset))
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
    await page.evaluate(() => document.fonts.check("600 18px Oxanium")),
  ).toBe(true);
  await expect(page.locator("h1")).toHaveText("Prochaine version");
  const input = await page.locator(".input-zone").boundingBox(),
    mic = await page.locator(".voice").boundingBox();
  expect(input.height).toBe(48);
  expect(mic.height).toBe(48);
  expect(input.y).toBe(mic.y);
  await page.screenshot({ path: out + "/live-conversation-390.png" });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.locator("#panel")).toBeVisible();
  await page.screenshot({ path: out + "/live-menu-390.png" });
  expect(report.apiCalls).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(out + "/live.json", JSON.stringify(report, null, 2) + "\n");
}
console.log(JSON.stringify(report));
