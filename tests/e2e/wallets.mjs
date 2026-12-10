import { chromium, expect } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
const live = process.argv.includes("--https");
const liveCount = Number(process.env.WALLETS_LIVE_COUNT ?? 5);
const archivedCount = Number(process.env.WALLETS_ARCHIVED_COUNT ?? 0);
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
  networks: [
    { id: "eip155:8453", label: "Base" },
    { id: "eip155:1", label: "Ethereum" },
  ],
  backupId: bid,
  verifiedAt: date,
  sourceLabel: "Installation principale",
};
wallet.addresses.push({ ...wallet.addresses[0], networkId: "eip155:1" });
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
let pricingUnavailable = false;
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
    if (p === "/ui/wallets/" + id + "/assets")
      return send({
        walletId: id,
        networks: [
          {
            networkId: "eip155:8453",
            networkLabel: "Base",
            status: "available",
            observedAt: date,
            coverage: "Actifs détectés",
            assets: [
              {
                id: "usd",
                symbol: "USDC",
                raw: "9007199254740993",
                decimals: 6,
                amount: "9007199254.740993",
                usd: pricingUnavailable
                  ? null
                  : {
                      price: "0.999",
                      value: "8998192055.486252007",
                      source: "DefiLlama",
                      asOf: date,
                    },
              },
            ],
          },
          {
            networkId: "eip155:1",
            networkLabel: "Ethereum",
            status: "available",
            observedAt: date,
            coverage: "Actifs suivis",
            assets: [
              {
                id: "native",
                symbol: "ETH",
                raw: "0",
                decimals: 18,
                amount: "0",
              },
            ],
          },
        ],
      });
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
  await expect(page.locator(".wallet-visual-row")).toHaveCount(
    live ? liveCount : 1,
  );
  expect(
    await page.locator(".wallet-visual-row").first().innerText(),
  ).not.toContain("Signature locale");
  if (!live) {
    expect(
      await page.locator(".wallet-visual-row .wallet-address").count(),
    ).toBe(1);
    await expect(page.locator(".wallet-visual-row")).toContainText(
      /Base.*Ethereum/,
    );
    await page.locator('[data-action="wallets-copy"]').first().click();
    expect(await page.evaluate(() => window.__copied)).toBe(
      wallet.addresses[0].address,
    );
  }
  if (live) {
    await expect(
      page
        .locator(".wallet-visual-row")
        .filter({ hasText: "XRPL Batch" })
        .locator(".wallet-value"),
    ).toContainText("$US", { timeout: 35000 });
    report.checks.realListUsdVisible = true;
  }
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1440, 1000],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width + 1);
    await page.screenshot({ path: folder + "/compact-" + width + ".png" });
  }
  report.checks.compactNameAddressAndNamedNetworks = true;
  report.checks.groupedAddressAndCopy = !live;
  const link = live
    ? page
        .locator(".wallet-visual-row")
        .filter({ hasText: "Anciens keepers" })
        .getByRole("link", { name: /Voir détails/ })
    : page.getByRole("link", { name: /Voir détails/ }).first();
  const detailUrl = await link.getAttribute("href");
  await link.click();
  await expect(page.locator("#wallets-assets-filter")).toBeVisible();
  await expect(page.getByText("Actualisation…", { exact: true })).toHaveCount(
    0,
    { timeout: 35000 },
  );
  if (!live) {
    await expect(page.locator(".wallet-amount")).toContainText(
      "9 007 199 254,740993",
    );
    await page
      .locator('select[name="network"]')
      .selectOption("eip155:1", { force: true });
    await page
      .getByRole("button", { name: "Filtrer les actifs", exact: true })
      .click();
    await expect(
      page.getByText("Aucun actif dans ce filtre", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Filtrer les actifs", exact: true })
      .click();
    await page
      .locator('select[name="network"]')
      .selectOption("", { force: true });
    await page
      .getByRole("button", { name: "Filtrer les actifs", exact: true })
      .click();
  } else {
    await page
      .getByRole("button", { name: "Filtrer les actifs", exact: true })
      .click();
    await expect
      .poll(() => page.locator(".wallet-asset-row").count(), {
        timeout: 35000,
      })
      .toBeGreaterThan(0);
    report.checks.realAssetsVisible = true;
    expect(await page.locator('[name="zero"]').count()).toBe(0);
  }
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1440, 1000],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width + 1);
    await page.screenshot({ path: folder + "/assets-" + width + ".png" });
  }
  await page.reload();
  await expect(page.locator("#wallets-assets-filter")).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(detailUrl);
  report.checks.assetAmountsNetworkFilterAndColdDetail = true;
  expect(await page.locator(".wallet-amount").allTextContents()).not.toContain(
    "0",
  );
  report.checks.nonzeroAssetsOnly = true;
  await expect(page.locator(".wallet-overview-value")).toBeVisible();
  report.checks.usdVisualHierarchy = true;
  if (live) {
    await expect(page.locator(".wallet-overview-value")).toContainText("$US", {
      timeout: 35000,
    });
    report.checks.realUsdVisible = true;
  }

  if (!live) {
    pricingUnavailable = true;
    await page.locator('[data-action="wallets-assets-refresh"]').click();
    await expect(page.locator(".wallet-usd").first()).toHaveText("—");
    await expect(page.locator(".wallet-overview-value")).toHaveText("—");
    await expect(page.locator(".wallet-overview")).toContainText("partielle");
    await expect(page.locator(".wallet-amount").first()).toHaveText(
      "9 007 199 254,740993",
    );
    report.checks.unpricedAssetsStayUnknown = true;
    pricingUnavailable = false;
  }

  await page.goto(origin + "/wallets");
  await expect(page.locator(".wallet-visual-row")).toHaveCount(
    live ? liveCount : 1,
  );
  await page.locator('[data-action="wallets-tab"]').click();
  await expect(
    page.locator('[data-action="wallets-backup"]').first(),
  ).toBeVisible();
  await page.locator('[data-action="wallets-backup"]').first().click();
  await expect(page.locator("#settings .wallet-detail").first()).toBeVisible();
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  report.checks.backupsStillAccessible = true;
  await page.locator('[data-action="wallets-tab"]').click();
  await page.locator('[name="walletArchived"]').selectOption("true");
  await expect(page.locator(".wallet-visual-row")).toHaveCount(
    live ? archivedCount : 1,
  );
  if (!live) expect(queries.at(-1).archived).toBe("true");
  report.checks.archivedWalletsAccessible = true;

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
