import { chromium, expect } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
const live = process.argv.includes("--https");
let secret;
if (live) {
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  secret = JSON.parse(input);
  input = "";
}
const folder = "output/playwright/wallets" + (live ? "-live" : ""),
  report = {
    passed: false,
    deployed: live,
    fixtureOnly: !live,
    modelCalls: 0,
    checks: {},
    errors: [],
    blockedWrites: 0,
  };
await mkdir(folder, { recursive: true });
const root = path.resolve("apps/web/dist");
const server = live
  ? null
  : createServer(async (req, res) => {
      try {
        const file = path.resolve(
          root,
          "." + fixturePath(new URL(req.url, "http://localhost").pathname),
        );
        if (!file.startsWith(root + path.sep)) throw Error();
        res.setHeader(
          "Content-Type",
          {
            ".js": "text/javascript",
            ".css": "text/css",
            ".json": "application/json",
            ".html": "text/html",
            ".ttf": "font/ttf",
            ".webp": "image/webp",
            ".png": "image/png",
          }[path.extname(file)] ?? "application/octet-stream",
        );
        res.end(await readFile(file));
      } catch {
        res.writeHead(404).end();
      }
    });
if (server) await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = live
  ? "https://dev.natio.re"
  : "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ headless: true }),
  context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const owner = randomUUID(),
  id = randomUUID(),
  bid = randomUUID(),
  date = "2026-12-09T10:00:00Z";
const wallet = {
  id,
  label:
    "Portefeuille principal avec un nom très long <script>window.pwned=1</script>",
  family: "evm",
  addresses: [{ networkId: "eip155:8453", address: "0x" + "a".repeat(40) }],
  signing: ["message"],
  backupId: bid,
  verifiedAt: date,
  sourceLabel: "Installation principale",
};
const backup = {
  id: bid,
  revision: bid,
  sourceLabel: "Installation principale avec un nom long",
  createdAt: date,
  verifiedAt: date,
  status: "verified",
  walletCount: 1,
  networkCount: 1,
  archived: false,
  version: 2,
  catalogue: { wallets: [wallet], networks: [] },
};
let unavailable = false,
  detailMissing = false,
  hold = false,
  release,
  queries = [];
if (live) {
  await context.addCookies([
    {
      name: "__Host-nora-session",
      value: secret.token,
      domain: "dev.natio.re",
      path: "/",
      httpOnly: true,
      secure: true,
      sameSite: "Strict",
    },
  ]);
  secret.token = "";
  await context.route("**/ui/**", (r) => {
    if (r.request().method() !== "GET") {
      report.blockedWrites++;
      return r.abort();
    }
    return r.continue();
  });
} else {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (t) => {
          window.__copied = t;
        },
      },
    });
  });
  const sessions = sessionFixture([]);
  await context.route("**/ui/**", async (r) => {
    const req = r.request(),
      u = new URL(req.url()),
      p = u.pathname,
      send = (body, status = 200) => r.fulfill({ status, json: body });
    if (await sessions(r)) return;
    if (p === "/ui/session")
      return send({
        authenticated: true,
        accountRequired: true,
        configured: true,
        account: { id: owner, email: "fixture@example.test" },
        services: ["wallets"],
      });
    if (p === "/ui/engine")
      return send({
        ready: true,
        required: false,
        available: true,
        profile: {
          provider: "chatgpt",
          model: "fixture",
          effort: "low",
          name: "Fixture",
          timezone: "UTC",
        },
        providers: [
          { id: "chatgpt", name: "ChatGPT", connected: true, configured: true },
        ],
        login: null,
      });
    if (p === "/ui/capabilities")
      return send({ version: 1, engine: { name: "codex" } });
    if (p === "/ui/data/status")
      return send({
        services: [
          { id: "wallets", connected: true, configured: true, tools: 6 },
        ],
      });
    if (p === "/ui/missions") return send({ items: [], nextAfter: null });
    if (p === "/ui/wallets") {
      queries.push(Object.fromEntries(u.searchParams));
      if (hold)
        await new Promise((resolve) => {
          release = resolve;
        });
      if (unavailable)
        return send({ error: { code: "DATA_UNAVAILABLE" } }, 503);
      return send({
        items: u.searchParams.has("cursor")
          ? [{ ...wallet, id: randomUUID(), label: "Deuxième page" }]
          : u.searchParams.get("query") === "absent"
            ? []
            : [wallet],
        nextCursor:
          u.searchParams.has("cursor") || u.searchParams.get("query")
            ? null
            : "next",
      });
    }
    if (p === "/ui/wallets/backups")
      return send({
        items: u.searchParams.get("archived") === "true" ? [] : [backup],
        nextCursor: null,
      });
    if (p === "/ui/wallets/backups/" + bid) return send(backup);
    if (p === "/ui/wallets/" + id)
      return detailMissing
        ? send({ error: { code: "DATA_NOT_FOUND" } }, 404)
        : send(wallet);
    if (req.method() !== "GET") {
      report.blockedWrites++;
      return r.abort();
    }
    return send({});
  });
}
const page = await context.newPage();
page.on("pageerror", (e) => report.errors.push(e.message));
try {
  await page.goto(origin + "/wallets");
  await expect(
    page.getByRole("heading", { name: "Wallets", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".wallet-card")).toHaveCount(live ? 13 : 1);
  report.checks.catalogueVisible = true;
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1440, 1000],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator(".wallet-card").first()).toBeVisible();
    const geometry = await page.evaluate(() => ({
      width: innerWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    expect(geometry.scroll).toBeLessThanOrEqual(geometry.width + 1);
    await page.screenshot({
      path: folder + "/wallets-" + width + ".png",
      fullPage: false,
    });
  }
  report.checks.fourViewportsWithoutOverflow = true;
  await page.locator('[data-action="wallets-wallet"]').first().click();
  await expect(page.locator("#settings .wallet-detail")).toBeVisible();
  expect(await page.locator("#settings").innerText()).not.toContain(
    "recoveryKey",
  );
  await page.locator('[data-action="wallets-backup"]').last().click();
  await expect(page.locator("#settings")).toContainText("Vérifiée localement");
  await page.screenshot({ path: folder + "/backup.png" });
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  report.checks.walletAndBackupDetails = true;
  if (!live) {
    await page.locator('[data-action="wallets-copy"]').first().click();
    expect(await page.evaluate(() => window.__copied)).toBe(
      wallet.addresses[0].address,
    );
    expect(await page.evaluate(() => window.pwned)).toBeUndefined();
    report.checks.copyAndEscaping = true;
    await page
      .getByRole("button", { name: "Charger la suite", exact: true })
      .click();
    await expect(page.locator(".wallet-card")).toHaveCount(2);
    await page.locator('#wallets-search-form [name="query"]').fill("absent");
    await page.getByRole("button", { name: "Appliquer les filtres" }).click();
    await expect(
      page.getByRole("heading", { name: "Aucun wallet dans cette vue" }),
    ).toBeVisible();
    await page.locator('#wallets-search-form [name="query"]').fill("");
    await page.getByRole("button", { name: "Appliquer les filtres" }).click();
    await expect(page.locator(".wallet-card")).toHaveCount(1);
    await page
      .locator('[data-action="wallets-tab"][data-tab="backups"]')
      .click();
    await expect(page.locator(".wallet-card")).toHaveCount(1);
    await page.locator('[name="archived"]').check();
    await page.getByRole("button", { name: "Appliquer les filtres" }).click();
    await expect(
      page.getByRole("heading", { name: "Aucune sauvegarde dans cette vue" }),
    ).toBeVisible();
    await page
      .locator('[data-action="wallets-tab"][data-tab="wallets"]')
      .click();
    await expect(page.locator(".wallet-card")).toHaveCount(1);
    detailMissing = true;
    await page.locator('[data-action="wallets-wallet"]').click();
    await expect(page.locator('#settings [role="alert"]')).toBeVisible();
    await page.getByRole("button", { name: "Fermer", exact: true }).click();
    detailMissing = false;
    unavailable = true;
    await page.getByRole("button", { name: "Actualiser les wallets" }).click();
    await expect(page.locator('.account-error[role="alert"]')).toBeVisible();
    expect(
      await page
        .getByRole("heading", { name: "Aucun wallet dans cette vue" })
        .count(),
    ).toBe(0);
    unavailable = false;
    await page.getByRole("button", { name: "Actualiser les wallets" }).click();
    await expect(page.locator('.account-error[role="alert"]')).toHaveCount(0);
    hold = true;
    await page.getByRole("button", { name: "Actualiser les wallets" }).click();
    await expect.poll(() => typeof release).toBe("function");
    await page.evaluate(() => {
      history.pushState(null, "", "/prompts");
      dispatchEvent(new PopStateEvent("popstate"));
    });
    hold = false;
    release();
    await expect(
      page.getByRole("heading", { name: "Wallets", exact: true }),
    ).toHaveCount(0);
    report.checks.lateResponseAfterNavigationIgnored = true;
    report.checks.paginationFiltersEmptyAndErrors = true;
  }
  await page.goto(origin + "/wallets");
  await expect(page.locator(".wallet-card")).toHaveCount(live ? 13 : 1);
  await page.reload();
  await expect(page.locator(".wallet-card")).toHaveCount(live ? 13 : 1);
  report.checks.coldOpenAndReload = true;
  expect(report.errors).toEqual([]);
  expect(report.blockedWrites).toBe(0);
  report.passed = true;
} finally {
  if (live) {
    await context.unroute("**/ui/**");
    const result = await context.request.post(origin + "/ui/logout", {
      headers: { Origin: origin },
    });
    report.qaSessionRevoked = result.ok();
  }
  await context.close();
  await browser.close();
  if (server) await new Promise((r) => server.close(r));
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
