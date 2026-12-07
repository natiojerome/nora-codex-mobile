import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
if (!process.argv.includes("--read-only")) throw Error("Read-only QA required");
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const credentials = JSON.parse(raw);
raw = "";
const origin = "https://dev.natio.re";
const browser = await chromium.launch();
const context = await browser.newContext();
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
  formats: [],
};
const page = await context.newPage();
page.on("pageerror", (e) => report.errors.push(e.message));
await context.route("**/ui/**", (r) => {
  if (r.request().method() === "GET") return r.continue();
  report.blockedWrites++;
  return r.abort();
});
try {
  const release = await (
    await context.request.get(origin + "/release.json")
  ).json();
  const asset = "assets/remote-mcp.js";
  expect(
    createHash("sha256")
      .update(await (await context.request.get(origin + "/" + asset)).body())
      .digest("hex"),
  ).toBe(release.assetsSha256[asset]);
  const response = await context.request.get(origin + "/ui/mcp/connections");
  expect(response.status()).toBe(200);
  const { items } = await response.json();
  expect(
    items
      .filter((i) => i.required)
      .map((i) => i.managedService)
      .sort(),
  ).toEqual(["conversations", "memory", "projects"]);
  expect(items.filter((i) => i.required).every((i) => i.enabled)).toBe(true);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    await page.goto(origin + "/connexions");
    await expect(page.locator(".connection-service")).toHaveCount(items.length);
    await expect(page.locator(".mcp-required")).toHaveCount(3);
    for (const service of ["projects", "memory", "conversations", "vault"]) {
      await page
        .locator(`[data-service=${service}] [data-action=mcp-open]`)
        .click();
      if (service === "vault")
        await expect(page.locator("input[name=enabled]")).toBeEnabled();
      else await expect(page.locator("input[name=enabled]")).toBeDisabled();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.keyboard.press("Escape");
    }
    report.formats.push(width);
  }
  expect(report.errors).toEqual([]);
  expect(report.blockedWrites).toBe(0);
  report.passed = true;
} finally {
  report.qaSessionRevoked = (
    await context.request.post(origin + "/ui/logout", {
      headers: { Origin: origin },
    })
  ).ok();
  await browser.close();
  await mkdir("output/playwright/mcp-core", { recursive: true });
  await writeFile(
    "output/playwright/mcp-core/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
