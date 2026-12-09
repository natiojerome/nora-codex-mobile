import { chromium, expect } from "@playwright/test";
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
if (!process.argv.includes("--read-only"))
  throw Error("Read-only verification required");
let input = "";
for await (const chunk of process.stdin) input += chunk;
const credentials = JSON.parse(input);
input = "";
const origin = "https://dev.natio.re";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 700 },
});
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
  checks: {},
};
await context.route("**/ui/**", (r) => {
  if (r.request().method() === "GET") return r.continue();
  report.blockedWrites++;
  return r.abort();
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
page.on("pageerror", (e) => report.errors.push(e.message));
try {
  const release = await (
    await context.request.get(origin + "/release.json")
  ).json();
  for (const [asset, hash] of Object.entries(release.assetsSha256)) {
    expect(
      createHash("sha256")
        .update(await readFile("apps/web/dist/" + asset))
        .digest("hex"),
    ).toBe(hash);
    expect(
      createHash("sha256")
        .update(await (await context.request.get(origin + "/" + asset)).body())
        .digest("hex"),
    ).toBe(hash);
  }
  report.checks.assetsMatchBuild = Object.keys(release.assetsSha256).length;

  const id = "40000000-0000-4000-8000-000000000001";
  const engine = { provider: "chatgpt", model: "fixture", effort: "low" };
  const messages = Array.from({ length: 3 }, (_, i) => ({
    id: "50000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"),
    sessionId: id,
    prompt: "Question de contrôle " + i,
    result: "Réponse de contrôle " + i,
    engine,
    status: "succeeded",
    createdAt: "2026-12-01T10:0" + i + ":00Z",
    updatedAt: "2026-12-01T10:0" + i + ":01Z",
    cancelRequested: false,
    version: 1,
  }));
  let fail = false;
  await context.route("**/ui/missions**", async (r) => {
    if (r.request().method() !== "GET") {
      report.blockedWrites++;
      return r.abort();
    }
    const u = new URL(r.request().url());
    if (u.pathname.endsWith("/events"))
      return r.fulfill({ json: { items: [], nextAfter: null } });
    if (u.searchParams.get("sessionId") === id)
      return r.fulfill({
        status: fail ? 503 : 200,
        json: fail
          ? { error: { code: "UNAVAILABLE" } }
          : {
              items: u.searchParams.has("after")
                ? messages.slice(0, 2)
                : messages.slice(2),
              nextAfter: u.searchParams.has("after") ? null : "older",
            },
      });
    return r.fulfill({ json: { items: [], nextAfter: null } });
  });
  await context.route("**/ui/sessions/" + id, (r) =>
    r.fulfill({
      json: {
        id,
        title: "Conversation synthétique de contrôle",
        engine,
        workspace: "demo",
        createdAt: messages[0].createdAt,
        updatedAt: messages[0].updatedAt,
      },
    }),
  );
  report.syntheticConversation = true;
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    await page.goto(origin + "/conversations/" + id);
    await expect(page.locator("#prompt")).toBeVisible();
    await expect(page.locator(".bubble")).toHaveCount(2);
    await page.locator("#prompt").fill("Brouillon synthétique conservé");
    await page.locator('[data-action="conversation-more"]').click();
    await expect(page.locator(".bubble")).toHaveCount(6);
    await page.evaluate(async () => {
      await (
        await import(document.scripts[0].src.replace("/main.js", "/actions.js"))
      ).refresh();
      (await import(document.scripts[0].src)).render();
    });
    await expect(page.locator(".bubble")).toHaveCount(6);
    fail = true;
    await page.evaluate(async () => {
      await (
        await import(document.scripts[0].src.replace("/main.js", "/actions.js"))
      ).refresh();
      (await import(document.scripts[0].src)).render();
    });
    await expect(page.locator(".conversation-read-status")).toBeVisible();
    await expect(page.locator(".bubble")).toHaveCount(6);
    await expect(page.locator("#prompt")).toHaveValue(
      "Brouillon synthétique conservé",
    );
    fail = false;
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(page.locator(".conversation-read-status")).toHaveCount(0);
    await expect(page.locator(".bubble")).toHaveCount(6);
    await expect(page.locator("#prompt")).toHaveValue(
      "Brouillon synthétique conservé",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    report.checks["pagingAndRecovery" + width] = true;
  }
  expect(report.errors).toEqual([]);
  expect(report.blockedWrites).toBe(0);
  report.passed = true;
} catch (e) {
  report.failure = e.message;
  throw e;
} finally {
  const revoked = await context.request.post(origin + "/ui/logout", {
    headers: { Origin: origin },
  });
  report.qaRevoked = revoked.ok();
  await browser.close();
  await mkdir("output/playwright/conversation-recovery", { recursive: true });
  await writeFile(
    "output/playwright/conversation-recovery/live.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
}
