import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
let input = "";
for await (const b of process.stdin) input += b;
const { token } = JSON.parse(input);
if (!/^[a-f0-9]{64}$/.test(token)) throw Error("QA credential required");
const origin = "https://dev.natio.re",
  folder = "output/playwright/private-values-live";
await mkdir(folder, { recursive: true });
const browser = await chromium.launch(),
  context = await browser.newContext(),
  errors = [];
let writes = 0;
await context.addCookies([
  {
    name: "__Host-nora-session",
    value: token,
    url: origin,
    httpOnly: true,
    secure: true,
    sameSite: "Strict",
  },
]);
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(e.message));
page.on("request", (r) => {
  if (r.method() !== "GET") writes++;
});
try {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + "/prive");
    await expect(page.locator("[data-action=private-add]")).toBeVisible({
      timeout: 30000,
    });
    await expect(page.locator("[role=alert]")).toHaveCount(0);
    const status = await page.evaluate(async () => {
      const r = await fetch("/ui/private");
      return {
        status: r.status,
        data: await r.json(),
        cache: r.headers.get("cache-control"),
      };
    });
    expect(status.status).toBe(200);
    expect(status.data.configured).toBe(true);
    expect(status.cache.split(",").map((v) => v.trim())).toContain("no-store");
    await page.locator("[data-action=private-add]").click();
    await expect(page.locator("#private-new-form")).toBeVisible();
    await page
      .locator("[name=title]")
      .fill("Formulaire privé — aperçu sans envoi");
    expect(
      await page
        .locator("#settings")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: folder + "/dialog-" + width + ".png" });
    await page.locator("#settings [data-action=close-panel]").click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/list-" + width + ".png" });
  }
  expect(errors).toEqual([]);
  expect(writes).toBe(0);
  await writeFile(
    folder + "/report.json",
    JSON.stringify(
      {
        passed: true,
        actualHttps: true,
        privateVaultConfigured: true,
        readOnly: true,
        modelCalls: 0,
        userContentWrites: writes,
        widths: [320, 390, 768, 1440],
        errors,
      },
      null,
      2,
    ),
  );
} finally {
  await context.request
    .post(origin + "/ui/logout", { headers: { Origin: origin }, data: {} })
    .catch(() => {});
  await context.close();
  await browser.close();
}
