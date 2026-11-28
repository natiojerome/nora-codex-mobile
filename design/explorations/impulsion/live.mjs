import { chromium, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const origin = "https://dev.natio.re/lab/impulsion/";
const report = {
  at: new Date().toISOString(),
  passed: false,
  prototype: true,
  deployed: true,
  apiCalls: 0,
  errors: [],
  assets: 0,
};
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.route("**/ui/**", (r) => {
    report.apiCalls++;
    return r.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") report.errors.push(m.text());
  });
  const manifest = await (
    await context.request.get(origin + "release.json")
  ).json();
  for (const [asset, hash] of Object.entries(manifest.assets)) {
    const folder =
      asset === "board.png" || asset === "board-commandes.png"
        ? "qualification/ui/impulsion/"
        : "design/explorations/impulsion/site/";
    const local = createHash("sha256")
      .update(await readFile(folder + asset))
      .digest("hex");
    const res = await context.request.get(origin + asset);
    expect(res.ok()).toBe(true);
    expect(
      createHash("sha256")
        .update(await res.body())
        .digest("hex"),
    ).toBe(local);
    expect(hash).toBe(local);
    report.assets++;
  }
  await page.goto(origin + "?screen=conversation", {
    waitUntil: "networkidle",
  });
  await expect(page.locator("h1")).toHaveText("La prochaine version");
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check("14px Space"))).toBe(
    true,
  );
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.locator("#panel")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.screenshot({
    path: "qualification/ui/impulsion/live-conversation-390.png",
  });
  await page.goto(origin + "?screen=projects");
  await page.locator("#project-search").fill("Natio");
  await expect(page.locator(".project-row")).toHaveCount(1);
  expect(report.apiCalls).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(
    "qualification/ui/impulsion/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
