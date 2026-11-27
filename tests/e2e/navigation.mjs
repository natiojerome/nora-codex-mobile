// Opt-in browser qualification. Optional one-use QA access link on stdin.
// No model request is submitted. Only the test session is logged out.
import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
let link = "";
for await (const chunk of process.stdin) link += chunk;
const browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  passed: false,
  viewports: [],
  errors: [],
  modelCalls: 0,
};
try {
  await mkdir("qualification/ui", { recursive: true });
  const page = await browser.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.goto("https://dev.natio.re", { waitUntil: "networkidle" });
  for (const [width, height] of [
    [320, 568],
    [360, 648],
    [360, 560],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (const title of ["QG", "Conversation", "Projets", "Activité"]) {
      await page
        .getByRole("navigation", { name: "Navigation principale" })
        .getByRole("button", { name: title, exact: true })
        .click();
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("nav button[aria-current=page]")).toHaveText(
        title,
      );
      if (
        !(await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ))
      )
        throw Error("Horizontal overflow");
      await expect(page.locator(".dock")).toHaveCount(0);
      if (title !== "Projets") {
        await expect(
          page.getByRole("heading", { name: "Tu consultes l’aperçu public" }),
        ).toBeVisible();
        await page
          .getByRole("button", { name: "Comment me connecter ?" })
          .click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await expect(
          page.getByRole("heading", { name: "Connexion", exact: true }),
        ).toBeVisible();
        await page.getByRole("button", { name: "Fermer", exact: true }).click();
      } else {
        await page
          .getByRole("button", { name: "Ouvrir la conversation", exact: true })
          .click();
        await expect(page.locator(".page-chip")).toHaveText("Conversation");
      }
    }
    report.viewports.push({ width, height, pages: 4, passed: true });
  }
  await page.setViewportSize({ width: 360, height: 648 });
  await page.getByRole("link", { name: "Nora, accueil" }).click();
  await page.screenshot({ path: "qualification/ui/home-clarity.png" });
  await page.getByRole("button", { name: "Projets", exact: true }).click();
  await page.screenshot({ path: "qualification/ui/projects-clarity.png" });
  report.guestNavigation = true;
  if (link.trim()) {
    await page.goto(link.trim(), { waitUntil: "networkidle" });
    await page
      .getByText("Bienvenue dans ton espace.", { exact: true })
      .waitFor();
    await page.getByRole("link", { name: "Nora, accueil" }).click();
    await expect(
      page.getByRole("button", { name: "Écrire à Nora", exact: true }),
    ).toBeVisible();
    if (page.url().includes("access=")) throw Error("Access fragment retained");
    await page.locator("#notice.visible").waitFor({ state: "hidden" });
    await page
      .getByRole("button", { name: "Écrire à Nora", exact: true })
      .click();
    await page
      .locator("#prompt")
      .fill("Brouillon de vérification, sans envoi.");
    await page.getByRole("button", { name: "Projets", exact: true }).click();
    await page
      .getByRole("button", { name: "Ouvrir la conversation", exact: true })
      .click();
    await expect(page.locator("#prompt")).toHaveValue(
      "Brouillon de vérification, sans envoi.",
    );
    await page.locator("#prompt").fill("");
    for (const [width, height] of [
      [320, 568],
      [360, 648],
      [390, 844],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      if (
        !(await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ))
      )
        throw Error("Composer overflow");
      for (const selector of [
        "#menu",
        "nav button",
        "#new-chat",
        "#prompt",
        ".send",
      ]) {
        for (const el of await page.locator(selector).all()) {
          const box = await el.boundingBox();
          if (box.width < 44 || box.height < 44)
            throw Error("Touch target too small");
        }
      }
    }
    await page.setViewportSize({ width: 360, height: 648 });
    await page.screenshot({
      path: "qualification/ui/conversation-clarity.png",
    });
    await page
      .getByRole("button", { name: "Nouvelle discussion", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Je t’écoute." }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Réglages et connexion" }).click();
    await page
      .getByRole("button", { name: "Se déconnecter", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Tu consultes l’aperçu public" }),
    ).toBeVisible();
    report.authenticatedNavigationAndLogout = true;
    report.draftSurvivedNavigation = true;
  }
  if (report.errors.length) throw Error("Browser errors");
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(
    "qualification/ui/navigation.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
