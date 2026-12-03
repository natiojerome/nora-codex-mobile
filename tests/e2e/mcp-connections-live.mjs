import { chromium, expect } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
if (!process.argv.includes("--fixture-only"))
  throw Error("Fixture-only qualification required");
let input = "";
for await (const part of process.stdin) input += part;
const credentials = JSON.parse(input);
input = "";
const base = process.argv[process.argv.indexOf("--fixture-base") + 1],
  nonce = base?.split("/").at(-1),
  origin = "https://dev.natio.re";
if (!/^https:\/\/dev\.natio\.re\/_qa\/mcp\/[a-f0-9]{24}$/.test(base ?? ""))
  throw Error("Fixed fixture base required");
const browser = await chromium.launch(),
  context = await browser.newContext({ viewport: { width: 390, height: 700 } });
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
const page = await context.newPage();
page.setDefaultTimeout(25000);
const report = {
  passed: false,
  deployed: true,
  syntheticOnly: true,
  modelCalls: 0,
  blockedWrites: 0,
  errors: [],
  checks: {},
};
const ids = new Set(),
  states = new Set();
await context.route("**/ui/**", (r) => {
  const req = r.request(),
    u = new URL(req.url()),
    p = u.pathname;
  if (req.method() === "GET") return r.continue();
  const body = req.postDataJSON();
  if (
    p === "/ui/mcp/connections" &&
    req.method() === "POST" &&
    body.name.startsWith("QA MCP " + nonce + " ") &&
    body.url.startsWith(base + "/")
  ) {
    ids.add(body.operationId);
    return r.continue();
  }
  const id = /^\/ui\/mcp\/connections\/([^/]+)/.exec(p)?.[1];
  if (id && ids.has(id)) return r.continue();
  if (p === "/ui/mcp/oauth/complete" && states.has(body.state))
    return r.continue();
  report.blockedWrites++;
  return r.abort();
});
let callbackWithoutCookie = false;
page.on("request", async (req) => {
  if (new URL(req.url()).pathname === "/ui/mcp/oauth/callback") {
    const h = await req.allHeaders();
    callbackWithoutCookie = !(h.cookie ?? "").includes("__Host-nora-session=");
  }
});
page.on("pageerror", (e) => report.errors.push(e.message));
await page.route(
  "https://example.com/nora-mcp-qa-authorize**",
  async (route) => {
    const params = new URL(route.request().url()).searchParams,
      state = params.get("state");
    states.add(state);
    await fetch(base + "/remember", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state, challenge: params.get("code_challenge") }),
    });
    const callback =
      origin +
      "/ui/mcp/oauth/callback?state=" +
      encodeURIComponent(state) +
      "&code=" +
      encodeURIComponent("qa-" + state) +
      "&iss=" +
      encodeURIComponent(base + "/auth");
    await route.fulfill({
      contentType: "text/html",
      body:
        '<!doctype html><html><button id="accept">Autoriser le test</button><script>document.querySelector("#accept").onclick=()=>location.assign(' +
        JSON.stringify(callback) +
        ");</script></html>",
    });
  },
);
try {
  const session = await (
    await context.request.get(origin + "/ui/session")
  ).json();
  expect(session.authenticated).toBe(true);
  expect(session.mcpConnections).toBe(true);
  const headers = { Origin: origin, "X-Nora-Account": session.account.id };
  const initial = await (
    await context.request.get(origin + "/ui/mcp/connections")
  ).json();
  report.checks.baselineConnections = initial.items.length;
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
  report.checks.assets = Object.keys(release.assetsSha256).length;
  for (const auth of ["none", "bearer"]) {
    const operationId = randomUUID();
    ids.add(operationId);
    let response = await context.request.post(origin + "/ui/mcp/connections", {
      headers,
      data: {
        operationId,
        name: "QA MCP " + nonce + " " + auth,
        url: base + "/" + (auth === "none" ? "public" : "bearer"),
        auth,
        ...(auth === "bearer" ? { token: "fixture-key-" + nonce } : {}),
      },
    });
    expect(response.status()).toBe(200);
    let d = await response.json();
    response = await context.request.post(
      origin + "/ui/mcp/connections/" + d.id + "/refresh",
      { headers, data: { expectedVersion: d.version } },
    );
    expect(response.status()).toBe(200);
    d = await response.json();
    expect(d.status).toBe("connected");
    expect(d.tools).toBe(2);
    expect(d.allowedTools).toBe(0);
  }
  report.checks.publicAndBearerDiscovered = true;
  await page.goto(origin + "/connexions");
  await page
    .getByRole("button", { name: "Ajouter un serveur MCP", exact: true })
    .click();
  await page
    .locator("#remote-mcp-form input[name=name]")
    .fill("QA MCP " + nonce + " oauth");
  await page.locator("#remote-mcp-form input[name=url]").fill(base + "/oauth");
  await page
    .locator("#remote-mcp-form select[name=auth]")
    .selectOption("oauth");
  await page.locator("button[form=remote-mcp-form]").click();
  await page
    .getByRole("button", { name: "Autoriser le test", exact: true })
    .click();
  await expect(page.locator("#mcp-tool-search")).toBeVisible();
  await expect(page.locator(".mcp-tool-choice")).toHaveCount(2);
  await page.locator(".mcp-tool-choice input[value=fixture_echo]").check();
  await page.locator("button[form=remote-mcp-form]").click();
  await expect
    .poll(async () => {
      const v = await (
        await context.request.get(origin + "/ui/mcp/connections")
      ).json();
      return v.items.find((i) => i.name === "QA MCP " + nonce + " oauth")
        ?.allowedTools;
    })
    .toBe(1);
  expect(callbackWithoutCookie).toBe(true);
  report.checks.crossSiteStrictCookieCallbackAndOAuthPkce = true;
  await page.keyboard.press("Escape");
  report.checks.formats = [];
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 668 : 900 });
    await page.goto(origin + "/connexions");
    await expect(
      page.locator(".remote-mcp-section [data-action=mcp-open]"),
    ).toHaveCount(
      initial.items.filter((item) => !item.managedService).length + 3,
    );
    await page
      .locator(".capability-navigation")
      .getByRole("link", { name: "Outils", exact: true })
      .click();
    await page.locator("#tool-search").fill("fixture_echo");
    await expect(page.locator(".capability-row")).toHaveCount(3);
    await expect(
      page.locator(".capability-row").filter({ hasText: "Nora · lecture" }),
    ).toHaveCount(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    report.checks.formats.push(width);
  }
  expect(report.blockedWrites).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await mkdir("output/playwright/mcp-connections", { recursive: true });
  await writeFile(
    "output/playwright/mcp-connections/live-browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
