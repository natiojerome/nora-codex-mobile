import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
let link = "";
for await (const chunk of process.stdin) link += chunk;
const browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  passed: false,
  viewports: [],
  consoleErrors: [],
};
try {
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await phone.newPage();
  page.on("pageerror", (e) => report.consoleErrors.push(e.message));
  await page.goto(link.trim(), { waitUntil: "networkidle" });
  await page.getByText("Bienvenue dans ton espace.", { exact: true }).waitFor();
  if (page.url().includes("access="))
    throw Error("Access ticket left in address bar");
  await mkdir("qualification/ui", { recursive: true });
  await page.locator("#notice.visible").waitFor({ state: "hidden" });
  await page.screenshot({
    path: "qualification/ui/mobile.png",
    fullPage: false,
  });
  for (const [w, h] of [
    [390, 844],
    [360, 780],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    if (!fits) throw Error("Horizontal overflow " + w);
    report.viewports.push({ width: w, height: h, noHorizontalOverflow: fits });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Écrire à Nora", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Ta demande à Nora" })
    .fill("Réponds exactement : Bonjour depuis Neo Nora");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await page
    .getByText("Bonjour depuis Neo Nora", { exact: true })
    .waitFor({ timeout: 180000 });
  report.realBrowserMissionSucceeded = true;
  await page.screenshot({
    path: "qualification/ui/conversation.png",
    fullPage: false,
  });
  await page.getByRole("button", { name: "Activité", exact: true }).click();
  await page
    .getByRole("heading", { name: "L’activité", exact: true })
    .waitFor();
  report.activityNavigation = true;
  await page.reload({ waitUntil: "networkidle" });
  const session = await page.evaluate(() =>
    fetch("/ui/session").then((r) => r.json()),
  );
  if (!session.authenticated) throw Error("Session did not survive reload");
  report.sessionSurvivedReload = true;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({
    path: "qualification/ui/desktop.png",
    fullPage: false,
  });
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.goto("https://dev.natio.re", { waitUntil: "networkidle" });
  const denied = await guestPage.evaluate(() =>
    fetch("/ui/missions").then((r) => r.status),
  );
  if (denied !== 401) throw Error("Private missions exposed");
  report.privateMissionAccessDenied = true;
  await guestPage.goto(link.trim(), { waitUntil: "networkidle" });
  await guestPage
    .getByText("Ouvre ton lien personnel pour accéder à Nora.", { exact: true })
    .waitFor();
  report.magicLinkOneUse = true;
  if (report.consoleErrors.length) throw Error("Browser JS errors");
  report.passed = true;
} finally {
  await browser.close();
  await mkdir("qualification/ui", { recursive: true });
  await writeFile(
    "qualification/ui/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
