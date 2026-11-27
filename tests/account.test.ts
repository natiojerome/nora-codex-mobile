import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { DeviceAccount } from "../server/modules/accounts/device-account.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";

test("MCP account: first bind, private persistence, reconnect without rotating keys, account and browser isolation", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-account-"));
  let now = 1000,
    owner = { id: randomUUID(), email: "alice@example.test" },
    boots = 0,
    polls = 0;
  let mode = "approved",
    invalidUrl = false,
    mismatch = false;
  const secrets = {
    device: "d".repeat(43),
    access: "a".repeat(43),
    key: "nmc_" + "k".repeat(43),
  };
  const transport: typeof fetch = async (input, init) => {
    const endpoint = new URL(String(input)).pathname;
    const b = new URLSearchParams(String(init?.body));
    let value: unknown,
      status = 200;
    if (endpoint === "/oauth/device_authorization") {
      assert.equal(b.get("client_id"), "nora");
      assert.equal(b.get("scope"), "memory projects vault");
      value = {
        device_code: secrets.device,
        user_code: "ABCDEF0123",
        verification_uri_complete:
          (invalidUrl ? "https://evil.test" : "https://mcps.natio.re") +
          "/connect?user_code=ABCDEF0123",
        expires_in: 600,
        interval: 5,
      };
    } else if (endpoint === "/oauth/token") {
      polls++;
      assert.equal(b.get("device_code"), secrets.device);
      if (mode !== "approved") {
        value = { error: mode };
        status = 400;
      } else value = { access_token: secrets.access, account: owner };
    } else {
      assert.equal(endpoint, "/api/heart/bootstrap");
      boots++;
      assert.equal(
        (init?.headers as Record<string, string>).Authorization,
        "Bearer " + secrets.access,
      );
      value = {
        account: mismatch ? { ...owner, id: randomUUID() } : owner,
        services: Object.fromEntries(
          ["memory", "projects", "vault"].map((s) => [
            s,
            { url: "https://mcps.natio.re/" + s, token: secrets.key },
          ]),
        ),
      };
    }
    return new Response(JSON.stringify(value), { status });
  };
  const accounts = new DeviceAccount(
    dir,
    "https://mcps.natio.re",
    transport,
    () => now,
  );
  try {
    await accounts.init();
    assert.equal(accounts.state().configured, false);
    const installationId = JSON.parse(
      await readFile(path.join(dir, "installation.json"), "utf8"),
    ).installationId;
    invalidUrl = true;
    await assert.rejects(() => accounts.start("login", "browser-a"));
    invalidUrl = false;
    const flow = await accounts.start("register", "browser-a");
    assert.match(flow.url, /screen_hint=signup/);
    assert(!JSON.stringify(flow).includes(secrets.device));
    assert.equal(
      (await accounts.poll(flow.flowId, "browser-b")).status,
      "expired",
    );
    assert.equal(
      (await accounts.poll(flow.flowId, "browser-a")).status,
      "pending",
    );
    assert.equal(polls, 0);
    mode = "slow_down";
    now += 5000;
    assert.deepEqual(await accounts.poll(flow.flowId, "browser-a"), {
      status: "pending",
      interval: 10,
    });
    now += 5000;
    await accounts.poll(flow.flowId, "browser-a");
    assert.equal(polls, 1);
    now += 5000;
    mode = "approved";
    const concurrent = await Promise.all([
      accounts.poll(flow.flowId, "browser-a"),
      accounts.poll(flow.flowId, "browser-a"),
    ]);
    assert(concurrent.some((r) => r.status === "connected"));
    assert.equal(boots, 1);
    assert.equal(accounts.state().account?.id, owner.id);
    assert(!JSON.stringify(accounts.state()).includes(secrets.key));
    assert.equal(
      (await stat(path.join(dir, "installation.json"))).mode & 0o777,
      0o600,
    );
    const restart = new DeviceAccount(
      dir,
      "https://mcps.natio.re",
      transport,
      () => now,
    );
    await restart.init();
    assert.equal(
      JSON.parse(await readFile(path.join(dir, "installation.json"), "utf8"))
        .installationId,
      installationId,
    );
    assert.equal(restart.state().account?.id, owner.id);
    await assert.rejects(() => restart.start("register", "a"));
    const login = await restart.start("login", "a");
    now += 5000;
    assert.equal((await restart.poll(login.flowId, "a")).status, "connected");
    assert.equal(boots, 1);
    owner = { id: randomUUID(), email: "bob@example.test" };
    const wrong = await restart.start("login", "b");
    now += 5000;
    assert.equal(
      (await restart.poll(wrong.flowId, "b")).status,
      "wrong_account",
    );
    assert.equal(boots, 1);
    const denied = await restart.start("login", "b");
    now += 5000;
    mode = "access_denied";
    assert.equal((await restart.poll(denied.flowId, "b")).status, "denied");
    const cancelled = await restart.start("login", "cancel");
    restart.cancel("cancel");
    now += 5000;
    assert.equal(
      (await restart.poll(cancelled.flowId, "cancel")).status,
      "expired",
    );
    const expired = await restart.start("login", "b");
    now += 600001;
    assert.equal((await restart.poll(expired.flowId, "b")).status, "expired");
    const second = new DeviceAccount(
      path.join(dir, "other"),
      "https://mcps.natio.re",
      transport,
      () => now,
    );
    await second.init();
    const bad = await second.start("login", "a");
    now += 5000;
    mode = "approved";
    mismatch = true;
    assert.equal((await second.poll(bad.flowId, "a")).status, "unavailable");
    assert.equal(second.state().configured, false);
    await second.poll(bad.flowId, "a");
    assert.equal(boots, 2);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("Account gateway: operator first bind, CSRF, browser binding, account sessions, cancellation and logout", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-account-http-"));
  const auth = new BrowserAuth(dir);
  await auth.init();
  const owner = { id: randomUUID(), email: "alice@example.test" };
  let configured = false,
    browser = "",
    starts = 0;
  const accounts = {
    connect: async () => ({ status: "connected" as const, account: owner }),
    state: () => ({
      required: true as const,
      configured,
      server: "https://mcps.natio.re",
      ...(configured
        ? { account: owner, services: ["memory", "projects", "vault"] }
        : {}),
    }),
    cancel: (nonce: string) => {
      if (nonce === browser) browser = "";
    },
    start: async (_intent: "login" | "register", nonce: string) => {
      starts++;
      browser = nonce;
      return {
        flowId: "f".repeat(64),
        userCode: "ABCDEF0123",
        url: "https://mcps.natio.re/connect?user_code=ABCDEF0123",
        interval: 5,
        expiresIn: 600,
      };
    },
    poll: async (_flow: string, nonce: string) => {
      if (nonce !== browser) return { status: "expired" as const };
      configured = true;
      return { status: "connected" as const, account: owner };
    },
  };
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    accounts,
    apiToken: "test",
    apiOrigin: "http://127.0.0.1:1",
  });
  const post = (
    url: string,
    payload: unknown,
    cookie?: string,
    origin = "https://nora.test",
  ) =>
    app.inject({
      method: "POST",
      url,
      headers: { origin, ...(cookie ? { cookie } : {}) },
      payload: payload as object,
    });
  try {
    assert.equal(
      (await post("/ui/account/start", { intent: "login" })).statusCode,
      403,
    );
    const ticket = randomBytes(32).toString("hex");
    await writeFile(
      path.join(
        dir,
        "tickets",
        createHash("sha256").update(ticket).digest("hex"),
      ),
      JSON.stringify({ expiresAt: Date.now() + 60000 }),
      { mode: 0o600 },
    );
    const claim = await post("/ui/session", { ticket });
    assert.equal(claim.json().authenticated, false);
    const operator = String(claim.headers["set-cookie"]).split(";")[0]!;
    assert.equal(
      (await app.inject({ url: "/ui/missions", headers: { cookie: operator } }))
        .statusCode,
      401,
    );
    assert.equal(
      (
        await app.inject({ url: "/ui/session", headers: { cookie: operator } })
      ).json().bootstrapReady,
      true,
    );
    assert.equal(
      (
        await post(
          "/ui/account/start",
          { intent: "login" },
          operator,
          "https://evil.test",
        )
      ).statusCode,
      403,
    );
    const start = await post(
      "/ui/account/start",
      { intent: "login" },
      operator,
    );
    const login = String(start.headers["set-cookie"]).split(";")[0]!;
    assert.equal(
      (await post("/ui/account/poll", { flowId: "f".repeat(64) }, operator))
        .statusCode,
      401,
    );
    assert.equal(
      (
        await post(
          "/ui/account/poll",
          { flowId: "f".repeat(64) },
          operator + "; __Host-nora-login=" + "b".repeat(64),
        )
      ).json().status,
      "expired",
    );
    const poll = await post(
      "/ui/account/poll",
      { flowId: "f".repeat(64) },
      operator + "; " + login,
    );
    const cookie = String(poll.headers["set-cookie"]).split(";")[0]!;
    assert.equal(poll.json().status, "connected");
    assert.equal(await auth.account(auth.token(cookie)), owner.id);
    const session = (
      await app.inject({ url: "/ui/session", headers: { cookie } })
    ).json();
    assert.equal(session.authenticated, true);
    assert.equal(session.account.email, owner.email);
    assert.equal(
      (
        await app.inject({ url: "/ui/session", headers: { cookie: operator } })
      ).json().authenticated,
      false,
    );
    assert.equal(
      (await app.inject({ url: "/ui/session" })).json().account,
      undefined,
    );
    assert.equal(
      (await post("/ui/account/start", { intent: "register" })).statusCode,
      409,
    );
    const nextStart = await post("/ui/account/start", { intent: "login" });
    assert.equal(nextStart.statusCode, 200);
    assert.equal(starts, 2);
    const nextLogin = String(nextStart.headers["set-cookie"]).split(";")[0]!;
    assert.equal(
      (await post("/ui/account/cancel", {}, nextLogin, "https://evil.test"))
        .statusCode,
      403,
    );
    const cancelled = await post("/ui/account/cancel", {}, nextLogin);
    assert.equal(cancelled.statusCode, 200);
    assert.equal(browser, "");
    assert.equal(
      (
        await post("/ui/account/poll", { flowId: "f".repeat(64) }, nextLogin)
      ).json().status,
      "expired",
    );
    await post("/ui/logout", {}, cookie);
    assert.equal(
      (await app.inject({ url: "/ui/session", headers: { cookie } })).json()
        .authenticated,
      false,
    );
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  }
});
