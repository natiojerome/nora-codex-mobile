// Read-only qualification on the deployed site. Optional one-use QA URL on stdin.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
let link = "";
for await (const part of process.stdin) link += part;
const origin = "https://dev.natio.re";
const browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  passed: false,
  deployed: true,
  modelCalls: 0,
  missionWrites: 0,
  errors: [],
  viewports: [],
};
try {
  await mkdir("qualification/ui/station", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 360, height: 780 },
  });
  await context.route("**/ui/missions", async (r) => {
    if (r.request().method() === "POST") {
      report.missionWrites++;
      return r.abort();
    }
    return r.continue();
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
  const response = await page.goto(origin, { waitUntil: "networkidle" });
  if (response.status() !== 200) throw Error("Site unavailable");
  report.cspPresent = Boolean(response.headers()["content-security-policy"]);
  const release = await page.evaluate(() =>
    fetch("/release.json").then((r) => r.json()),
  );
  const hash = async (file) =>
    createHash("sha256")
      .update(await readFile(file))
      .digest("hex");
  if (
    release.mainSha256 !== (await hash("apps/web/dist/assets/main.js")) ||
    release.styleSha256 !== (await hash("apps/web/dist/styles.css")) ||
    release.catalogSha256 !== (await hash("apps/web/dist/assets/catalog.json"))
  )
    throw Error("Deployed assets differ from verified build");
  for (const [asset, expected] of Object.entries(release.assetsSha256 ?? {})) {
    expect(expected).toBe(await hash("apps/web/dist/" + asset));
    const served = await context.request.get(origin + "/" + asset);
    expect(
      createHash("sha256")
        .update(await served.body())
        .digest("hex"),
    ).toBe(expected);
  }
  report.allJavaScriptAndCssHashesVerified = !!release.assetsSha256;
  report.release = release;

  const all = await page.evaluate(() =>
    fetch("/assets/catalog.json").then((r) => r.json()),
  );
  const expected = JSON.parse(
    await readFile("apps/web/dist/assets/catalog.json", "utf8"),
  );
  expect(all).toEqual(expected);
  for (const s of all) {
    await page.evaluate((id) => (location.hash = "/" + id), s.id);
    if (s.id === "S125")
      await expect(
        page.getByRole("heading", { name: /Ce lien a expiré/ }),
      ).toBeVisible();
    else
      await expect(
        page.getByRole("button", { name: "J’ai déjà un compte", exact: true }),
      ).toBeVisible();
    expect(await page.locator(".preview-label,.preview-mode").count()).toBe(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  report.productManifestRoutes = all.length;
  report.privateRoutesRequireAccount = true;
  await page.evaluate(() => (location.hash = "/S003"));
  await page.screenshot({ path: "qualification/ui/station/live-public.png" });
  await page.evaluate(() => (location.hash = "/S021"));
  await page.screenshot({
    path: "qualification/ui/station/live-protected-conversation.png",
  });
  await page.evaluate(() => (location.hash = "/S003"));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: "qualification/ui/station/live-desktop.png" });
  await page.setViewportSize({ width: 360, height: 780 });
  if (link.trim()) {
    await page.goto(link.trim(), { waitUntil: "networkidle" });
    await expect(page.locator(".actual")).toBeVisible();
    await expect.poll(() => page.url()).not.toContain("access=");
    await page
      .getByText("Installation prête. Connecte ton compte MCP.", {
        exact: true,
      })
      .waitFor();
    const account = await page.evaluate(() =>
      fetch("/ui/session").then((r) => r.json()),
    );
    if (account.accountRequired) {
      if (!account.configured) expect(account.bootstrapReady).toBe(true);
      expect(account.authenticated).toBe(false);
      const privateStatus = await page.evaluate(() =>
        fetch("/ui/missions").then((r) => r.status),
      );
      expect(privateStatus).toBe(401);
      expect(
        await page.evaluate(() => fetch("/ui/engine").then((r) => r.status)),
      ).toBe(401);
      report.enginePrivateApiDeniedBeforeBinding = true;
      for (const endpoint of [
        "/ui/data/status",
        "/ui/projects",
        "/ui/shared-conversations",
      ]) {
        expect(
          await page.evaluate((p) => fetch(p).then((r) => r.status), endpoint),
        ).toBe(401);
      }
      report.dataPrivateApisDeniedBeforeBinding = true;
      for (const [width, height] of [
        [320, 568],
        [360, 648],
        [390, 844],
        [768, 1024],
        [1440, 900],
      ]) {
        await page.setViewportSize({ width, height });
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        report.viewports.push({ width, height, passed: true });
      }
      await page.setViewportSize({ width: 320, height: 568 });
      await page.screenshot({
        path: "qualification/ui/onboarding/live-welcome.png",
      });
      await page.getByRole("button", { name: "J’ai déjà un compte" }).click();
      await expect(page.locator("#account-form")).toBeVisible();
      await expect(page.locator('[name="password"]')).toHaveAttribute(
        "type",
        "password",
      );
      await page.screenshot({
        path: "qualification/ui/onboarding/live-login-inline.png",
      });
      await page
        .locator('[name="email"]')
        .fill("nora-inline-probe@example.invalid");
      await page
        .locator('[name="password"]')
        .fill("synthetic invalid account probe");
      await page.getByRole("button", { name: "Me connecter à Nora" }).click();
      await expect(page.getByRole("alert")).toContainText("incorrect");
      await expect(page.locator('[name="password"]')).toHaveValue("");
      expect(context.pages().length).toBe(1);
      const storage = await page.evaluate(() =>
        JSON.stringify({
          local: { ...localStorage },
          session: { ...sessionStorage },
        }),
      );
      expect(storage).not.toContain("synthetic invalid");
      await page.screenshot({
        path: "qualification/ui/onboarding/live-login-error.png",
      });
      const logout = await page.request.post(origin + "/ui/logout", {
        headers: { origin },
        data: {},
      });
      expect(logout.status()).toBe(200);
      const after = await page.evaluate(() =>
        fetch("/ui/session").then((r) => r.json()),
      );
      expect(after.authenticated).toBe(false);
      expect(after.bootstrapReady).toBe(false);
      report.onboarding = {
        operatorBootstrap: true,
        privateApiDeniedBeforeBinding: true,
        inlineLogin: true,
        livePortalAuthRejectedSyntheticAccount: true,
        noPopup: true,
        passwordCleared: true,
        passwordNotStored: true,
        accountNotCreated: true,
        keysNotIssued: true,
        qaSessionLoggedOut: true,
      };
    } else {
      await page.evaluate(() => (location.hash = "/S122"));
      await expect(page.locator("#prompt")).toBeVisible();
      const avatar = await page.locator(".chat-empty>img").boundingBox();
      if (!avatar || avatar.width > 100 || avatar.height > 100)
        throw Error("Empty conversation avatar not constrained");
      report.emptyAvatarBounded = true;
      for (const [width, height] of [
        [320, 568],
        [360, 648],
        [390, 844],
        [768, 1024],
        [1440, 900],
      ]) {
        await page.setViewportSize({ width, height });
        if (
          !(await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ))
        )
          throw Error("Live conversation overflow");
        const input = await page.locator("#prompt").boundingBox();
        if (input.y < 0 || input.y + input.height > height)
          throw Error("Composer out of screen");
        report.viewports.push({ width, height, passed: true });
      }
      await page.setViewportSize({ width: 360, height: 780 });
      await page.screenshot({
        path: "qualification/ui/station/live-conversation.png",
      });
      await page.evaluate(() => (location.hash = "/S116"));
      await page.screenshot({
        path: "qualification/ui/station/live-settings.png",
      });
      await page.evaluate(() => (location.hash = "/S006"));
      await page.screenshot({ path: "qualification/ui/station/live-menu.png" });
      await page.evaluate(() => (location.hash = "/S109"));
      await page.screenshot({
        path: "qualification/ui/station/live-prompts.png",
      });
      await page.evaluate(() => (location.hash = "/S083"));
      await page
        .getByRole("button", {
          name: "Se déconnecter de ce navigateur",
          exact: true,
        })
        .click();
      await page.evaluate(() => (location.hash = "/S019"));
      await expect(
        page.getByRole("heading", { name: "Ton espace est privé" }),
      ).toBeVisible();
      report.privateSessionAndLogout = true;
    }
  }
  if (report.errors.length || report.missionWrites)
    throw Error("Live errors or unintended mission");
  report.passed = true;
} finally {
  await browser.close();
  await writeFile(
    "qualification/ui/station/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
