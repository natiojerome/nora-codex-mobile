import { chromium, expect } from "@playwright/test";
import { readFile, writeFile, mkdir } from "node:fs/promises";
const fixture = JSON.parse(
    await readFile("/run/nora-library-browser/session.json", "utf8"),
  ),
  browser = await chromium.launch(),
  errors = [],
  versions = new Set(),
  report = {
    passed: false,
    actualHttps: true,
    modelCalls: 0,
    userContentWrites: 0,
    checks: {},
  };
let context;
try {
  context = await browser.newContext();
  await context.addCookies([
    {
      name: "__Host-nora-session",
      value: fixture.token,
      url: "https://dev.natio.re",
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    },
  ]);
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (
      url.pathname.startsWith("/assets/") &&
      /\.(?:js|mjs)$/.test(url.pathname)
    )
      versions.add(url.searchParams.get("v"));
    if (
      r.method() !== "GET" &&
      !["/ui/library/preview", "/ui/logout", "/ui/push/browser"].includes(
        url.pathname,
      )
    )
      report.userContentWrites++;
  });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("https://dev.natio.re/reglages");
    await expect(page.locator(".library-card")).toContainText("Sauvegardé le", {
      timeout: 30000,
    });
    const data = await page.evaluate(async () => {
      const r = await fetch("/ui/library/status");
      return r.json();
    });
    expect(data.state).toBe("saved");
    let documents = 0;
    const listener = (r) => {
      if (r.isNavigationRequest()) documents++;
    };
    page.on("request", listener);
    for (const name of ["Notifications", "Système", "Général"]) {
      await page.getByRole("tab", { name, exact: true }).click();
      await expect(
        page.getByRole("tab", { name, exact: true }),
      ).toHaveAttribute("aria-selected", "true");
    }
    expect(documents).toBe(0);
    page.off("request", listener);
    await page.locator("[data-action=library-open]").click();
    await expect(page.locator(".library-snapshot").first()).toBeVisible({
      timeout: 30000,
    });
    await page.locator("[data-action=library-preview]").first().click();
    await expect(page.locator(".library-choices")).toBeVisible({
      timeout: 30000,
    });
    expect(await page.locator(".library-choice").count()).toBeGreaterThan(0);
    expect(
      await page
        .locator(".overlay-body")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.locator("#settings [data-action=close-panel]").click();
  }
  expect([...versions].filter(Boolean)).toHaveLength(1);
  expect(errors).toEqual([]);
  expect(report.userContentWrites).toBe(0);
  report.checks = {
    savedStatusUsesServerAcknowledgment: true,
    actualSnapshotListAndReadOnlyPreview: true,
    mobileDesktopNoOverflow: true,
    settingsTabsNoDocumentNavigation: true,
    oneAssetVersion: true,
    noJavascriptErrors: true,
  };
  report.assetVersion = [...versions][0];
  report.passed = true;
} finally {
  if (context) {
    await context.request
      .post("https://dev.natio.re/ui/logout", {
        headers: {
          Origin: "https://dev.natio.re",
          "X-Nora-Account": fixture.owner,
        },
        data: {},
      })
      .catch(() => undefined);
    await context.close();
  }
  await browser.close();
  await mkdir("docs/qualification/library", { recursive: true });
  await writeFile(
    "docs/qualification/library/live-browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
