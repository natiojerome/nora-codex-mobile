import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { DeviceAccount } from "../server/modules/accounts/device-account.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
test("Direct MCP login: ephemeral portal session, inline signup, same owner, no secret persisted or returned", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-direct-"));
  let owner: { id: string; email: string } = {
      id: randomUUID(),
      email: "alice@example.test",
    },
    authStatus = 200,
    dropToken = false;
  const password = "synthetic passphrase never saved",
    cookie = "__Host-nora_session=" + "s".repeat(43);
  let bootstraps = 0,
    approvals = 0,
    logouts = 0,
    registrations = 0,
    conversationKeys = 0;
  const conversationService = randomUUID();
  const endpoints: string[] = [];
  const transport: typeof fetch = async (url, init) => {
    const p = new URL(String(url)).pathname;
    endpoints.push(p);
    const h = init?.headers as Record<string, string>;
    if (p.startsWith("/api/") && p !== "/api/heart/bootstrap") {
      assert.equal(h.Origin, "https://mcps.natio.re");
      assert.equal(h["X-Nora-Request"], "1");
      if (
        !p.startsWith("/api/auth/login") &&
        !p.startsWith("/api/auth/register")
      )
        assert.equal(h.Cookie, cookie);
    }
    let value: unknown = { ok: true },
      status = 200,
      headers: Record<string, string> = {};
    if (p === "/api/auth/login" || p === "/api/auth/register") {
      assert.equal(JSON.parse(String(init?.body)).password, password);
      if (p.endsWith("register")) registrations++;
      status = authStatus;
      value = status === 200 ? { ok: true } : { error: "synthetic rejection" };
      if (status === 200)
        headers["set-cookie"] =
          cookie + "; Path=/; Secure; HttpOnly; SameSite=Strict";
    } else if (p === "/api/me")
      value = { user_id: owner.id, email: owner.email };
    else if (p === "/oauth/device_authorization")
      value = {
        device_code: "d".repeat(43),
        user_code: "ABCDEF0123",
        verification_uri_complete:
          "https://mcps.natio.re/connect?user_code=ABCDEF0123",
        expires_in: 600,
        interval: 5,
      };
    else if (p === "/api/heart/device") {
      approvals++;
      assert.equal(JSON.parse(String(init?.body)).allow, true);
    } else if (p === "/oauth/token") {
      if (dropToken) throw Error("synthetic disconnect");
      value = { access_token: "a".repeat(43), account: owner };
    } else if (p === "/api/heart/bootstrap") {
      bootstraps++;
      value = {
        account: owner,
        services: Object.fromEntries(
          ["memory", "projects", "vault"].map((s) => [
            s,
            {
              url: "https://mcps.natio.re/" + s,
              token: "nmc_" + "k".repeat(43),
            },
          ]),
        ),
      };
    } else if (p === "/api/services")
      value = {
        items: [
          {
            id: conversationService,
            slug: "conversations",
            route: "/conversations",
            status: "active",
          },
        ],
      };
    else if (p === "/api/keys") {
      conversationKeys++;
      assert.equal(
        JSON.parse(String(init?.body)).serviceId,
        conversationService,
      );
      value = { id: randomUUID(), token: "nmc_" + "c".repeat(43) };
    } else if (p === "/api/auth/logout") logouts++;
    else throw Error("Unexpected endpoint");
    return new Response(JSON.stringify(value), { status, headers });
  };
  try {
    const account = new DeviceAccount(
      folder,
      "https://mcps.natio.re",
      transport,
    );
    await account.init();
    const credentials = {
      intent: "register" as const,
      email: owner.email,
      password,
      name: "Alice",
    };
    const simultaneous = await Promise.all([
      account.connect(credentials),
      account.connect(credentials),
    ]);
    assert.equal(simultaneous[0]?.status, "connected");
    assert.equal(simultaneous[1]?.status, "unavailable");
    assert.equal(registrations, 1);
    assert.equal(bootstraps, 1);
    assert.equal(logouts, 1);
    assert.equal(conversationKeys, 1);
    assert(account.state().services?.includes("conversations"));
    assert(!JSON.stringify(simultaneous).includes(password));
    assert(!JSON.stringify(simultaneous).includes("nmc_"));
    const persisted = await readFile(
      path.join(folder, "installation.json"),
      "utf8",
    );
    assert(!persisted.includes(password));
    assert(!persisted.includes(cookie));
    assert(!persisted.includes("device_code"));
    const again = new DeviceAccount(folder, "https://mcps.natio.re", transport);
    await again.init();
    assert.equal(
      (await again.connect({ ...credentials, intent: "login" })).status,
      "connected",
    );
    assert.equal(bootstraps, 1);
    assert.equal(logouts, 2);
    owner = { id: randomUUID(), email: "bob@example.test" };
    assert.equal(
      (await again.connect({ ...credentials, intent: "login" })).status,
      "wrong_account",
    );
    assert.equal(approvals, 2);
    assert.equal(bootstraps, 1);
    assert.equal(logouts, 3);
    authStatus = 401;
    assert.equal(
      (await again.connect({ ...credentials, intent: "login" })).status,
      "auth_failed",
    );
    authStatus = 429;
    assert.equal(
      (await again.connect({ ...credentials, intent: "login" })).status,
      "rate_limited",
    );
    authStatus = 200;
    owner = account.state().account!;
    dropToken = true;
    assert.equal(
      (await again.connect({ ...credentials, intent: "login" })).status,
      "unavailable",
    );
    assert.equal(logouts, 4);
    assert.equal(bootstraps, 1);
    assert(endpoints.includes("/api/auth/register"));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
test("Direct gateway: CSRF and first installation permission, consent, session issuance and safe rejection", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-direct-http-"));
  const auth = new BrowserAuth(folder);
  await auth.init();
  const owner = { id: randomUUID(), email: "alice@example.test" };
  let configured = false,
    calls = 0;
  const accounts = {
    state: () => ({
      required: true as const,
      configured,
      server: "https://mcps.natio.re",
      ...(configured ? { account: owner } : {}),
    }),
    connect: async (input: { password: string }) => {
      calls++;
      if (input.password !== "synthetic correct")
        return { status: "auth_failed" as const };
      configured = true;
      return { status: "connected" as const, account: owner };
    },
    cancel: () => {},
    start: async () => {
      throw Error("Unused legacy flow");
    },
    poll: async () => ({ status: "expired" as const }),
  };
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    accounts,
    apiToken: "test",
    apiOrigin: "http://127.0.0.1:1",
  });
  const input = {
    intent: "login",
    email: owner.email,
    password: "synthetic correct",
    consent: true,
  };
  const post = (body: unknown, cookie?: string, origin = "https://nora.test") =>
    app.inject({
      url: "/ui/account/connect",
      method: "POST",
      headers: { origin, ...(cookie ? { cookie } : {}) },
      payload: body as object,
    });
  try {
    assert.equal((await post(input)).statusCode, 403);
    assert.equal(calls, 0);
    const ticket = randomBytes(32).toString("hex");
    await writeFile(
      path.join(
        folder,
        "tickets",
        createHash("sha256").update(ticket).digest("hex"),
      ),
      JSON.stringify({ expiresAt: Date.now() + 60000 }),
      { mode: 0o600 },
    );
    const claim = await app.inject({
      url: "/ui/session",
      method: "POST",
      headers: { origin: "https://nora.test" },
      payload: { ticket },
    });
    const operator = String(claim.headers["set-cookie"]).split(";")[0]!;
    assert.equal(
      (await post(input, operator, "https://evil.test")).statusCode,
      403,
    );
    assert.equal(
      (await post({ ...input, consent: false }, operator)).statusCode,
      400,
    );
    const failed = await post(
      { ...input, password: "synthetic wrong" },
      operator,
    );
    assert.equal(failed.json().status, "auth_failed");
    assert.equal(failed.headers["set-cookie"], undefined);
    const ok = await post(input, operator);
    assert.equal(ok.json().status, "connected");
    assert(!ok.body.includes(input.password));
    const cookie = String(ok.headers["set-cookie"]).split(";")[0]!;
    assert.equal(
      (await app.inject({ url: "/ui/session", headers: { cookie } })).json()
        .authenticated,
      true,
    );
    assert.equal(
      (await post({ ...input, intent: "register" }, cookie)).statusCode,
      409,
    );
    await app.inject({
      url: "/ui/logout",
      method: "POST",
      headers: { origin: "https://nora.test", cookie },
      payload: {},
    });
    assert.equal(
      (await app.inject({ url: "/ui/session", headers: { cookie } })).json()
        .authenticated,
      false,
    );
  } finally {
    await app.close();
    await rm(folder, { recursive: true, force: true });
  }
});
