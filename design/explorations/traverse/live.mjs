import { chromium, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
if (!process.argv.includes("--prototype"))
  throw Error("Explicit prototype verification required");
const origin = "https://dev.natio.re",
  url = origin + "/lab/traverse/",
  folder = "qualification/ui/traverse";
const report = {
  at: new Date().toISOString(),
  passed: false,
  prototype: true,
  deployed: true,
  apiCalls: 0,
  errors: [],
  checks: {},
};
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  await context.route("**/ui/**", (r) => {
    report.apiCalls++;
    return r.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /Content Security Policy|Refused to/.test(m.text())
    )
      report.errors.push(m.text());
  });
  const response = await page.goto(url + "#conversation");
  expect(response.ok()).toBe(true);
  await page.locator("body.ready").waitFor();
  await expect(page.locator(".brand-bar .demo-mark")).toBeVisible();
  const meta = await (await context.request.get(url + "release.json")).json();
  expect(meta.productFilesUnchanged).toBeGreaterThan(20);
  for (const [asset, hash] of Object.entries(meta.assets)) {
    const served = await context.request.get(url + asset);
    expect(served.ok()).toBe(true);
    expect(
      createHash("sha256")
        .update(await served.body())
        .digest("hex"),
    ).toBe(hash);
  }
  const product = await (
    await context.request.get(origin + "/assets/main.js")
  ).body();
  expect(createHash("sha256").update(product).digest("hex")).toBe(
    createHash("sha256")
      .update(await readFile("apps/web/dist/assets/main.js"))
      .digest("hex"),
  );
  report.checks.productUnchangedAndAssetsVerified = true;
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await expect(page.locator("#sheet.traverse-menu")).toBeVisible();
  expect(
    await page
      .locator("#sheet .sheet-body")
      .evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
  ).toBe(true);
  await page.screenshot({ path: folder + "/live-menu-320.png" });
  await page.keyboard.press("Escape");
  await page.locator(".model-trigger").click();
  await expect(page.locator("#sheet.models")).toBeVisible();
  await page.screenshot({ path: folder + "/live-models-320.png" });
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Renommer la conversation", exact: true })
    .click();
  await page
    .getByLabel("Titre", { exact: true })
    .fill("Exploration sur téléphone");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page.reload();
  await page.locator("body.ready").waitFor();
  await expect(page.locator("h1")).toHaveText("Exploration sur téléphone");
  report.checks.localPrototypeInteractions = true;
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page
    .locator('[data-action="studio-menu-tab"][data-value="nora"]')
    .click();
  await page.locator('.traverse-menu-list a[href="#agents"]').click();
  await expect(page.locator(".agent-card")).toHaveCount(4);
  await page.locator('[data-action="studio-agent"][data-id="lin"]').click();
  await expect(page.locator("h1")).toHaveText("Lin");
  await expect(
    page.locator('[data-action="studio-agent-skills"]'),
  ).toBeVisible();
  await page.goto(url + "#skills");
  await page.locator('[data-action="studio-skill"][data-id="revue"]').click();
  await page.locator('[data-action="studio-skill-source"]').click();
  await expect(page.locator(".source-code")).toContainText("name: revue");
  await page.keyboard.press("Escape");
  await page.goto(url + "#personas");
  await expect(page.locator(".persona-presets>button")).toHaveCount(3);
  await page.getByRole("slider", { name: "Concision", exact: true }).focus();
  await page.keyboard.press("End");
  await page.reload();
  await expect(
    page.getByRole("slider", { name: "Concision", exact: true }),
  ).toHaveValue("5");
  report.checks.agentsSkillsAndPersonalities = true;

  await page.goto(url + "#welcome");
  await page.getByRole("button", { name: "Me connecter", exact: true }).click();
  await page.locator('[name="demo-pass"]').fill("LIVE_DEMO_ONLY");
  await page.getByRole("button", { name: "Me connecter", exact: true }).click();
  await expect(page).toHaveURL(/#providers$/);
  expect(
    await page.evaluate(() => JSON.stringify(Object.entries(localStorage))),
  ).not.toContain("LIVE_DEMO_ONLY");
  await page
    .locator('[data-action="entry-provider"][data-id="openrouter"]')
    .click();
  await expect(
    page.getByRole("heading", { name: "Connecter OpenRouter", exact: true }),
  ).toBeVisible();
  await page.locator('[data-action="entry-failure"]').click();
  await expect(page.locator(".entry-error")).toBeVisible();
  await page.locator('[data-action="entry-retry"]').click();
  await expect(page.locator(".entry-error")).toHaveCount(0);
  report.checks.connectionJourneyAndRecovery = true;

  await page.goto(url + "#home");
  await expect(page.locator(".mode-tabs a")).toHaveText([
    "Journal",
    "Dossiers",
    "Équipe",
  ]);
  await page.locator('[data-action="journal-validate"]').click();
  await page.reload();
  await expect(page.locator(".decision-count")).toHaveText("0");
  await page.locator('[data-action="journal-reset"]').click();
  await page.goto(url + "#agents");
  await expect(page.locator(".team-workbench")).toBeVisible();
  await page.locator('.team-roster [data-id="atlas"]').click();
  await expect(page.locator(".team-worksheet")).toContainText("Recherche");
  report.checks.traverseCompositionAndLocalJournal = true;
  expect(report.apiCalls).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(
    folder + "/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
