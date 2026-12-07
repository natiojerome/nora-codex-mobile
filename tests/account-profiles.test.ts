import http from "node:http";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { LocalAccountProfiles } from "../server/modules/accounts/profiles.js";
import { DeviceAccount } from "../server/modules/accounts/device-account.js";
test("Profiles: private A/B/A persistence, credentials isolated, intentional disconnect survives login, failed renewal preserves access", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-profiles-"));
  const a = { id: randomUUID(), email: "alice@example.test" },
    b = { id: randomUUID(), email: "bob@example.test" };
  let user = a,
    keys = 0;
  const ids = Object.fromEntries(
    ["memory", "projects", "vault", "conversations"].map((n) => [
      n,
      randomUUID(),
    ]),
  );
  const transport: typeof fetch = async (url, init) => {
    const p = new URL(String(url)).pathname;
    let value: unknown = { ok: true },
      status = 200,
      headers: Record<string, string> = {};
    if (p === "/api/auth/login") {
      const body = JSON.parse(String(init?.body));
      user = body.email === b.email ? b : a;
      if (body.password !== "synthetic-private-password") status = 401;
      else
        headers["set-cookie"] =
          "__Host-nora_session=" +
          "s".repeat(43) +
          "; Path=/; Secure; HttpOnly; SameSite=Strict";
    } else if (p === "/api/me") value = { user_id: user.id, email: user.email };
    else if (p === "/oauth/device_authorization")
      value = {
        device_code: "d".repeat(43),
        user_code: "ABCDEF0123",
        verification_uri_complete:
          "https://mcps.natio.re/connect?user_code=ABCDEF0123",
        expires_in: 600,
        interval: 5,
      };
    else if (p === "/oauth/token")
      value = { access_token: "a".repeat(43), account: user };
    else if (p === "/api/heart/bootstrap")
      value = {
        account: user,
        services: Object.fromEntries(
          ["memory", "projects", "vault"].map((n) => [
            n,
            {
              url: "https://mcps.natio.re/" + n,
              token: "nmc_" + (user === a ? "a" : "b").repeat(43),
            },
          ]),
        ),
      };
    else if (p === "/api/services")
      value = {
        items: Object.entries(ids).map(([slug, id]) => ({
          slug,
          id,
          route: "/" + slug,
          status: "active",
        })),
      };
    else if (p === "/api/keys") {
      keys++;
      value = {
        id: randomUUID(),
        token: "nmc_" + String(keys).padStart(43, "x"),
      };
    } else if (!["/api/heart/device", "/api/auth/logout"].includes(p))
      throw Error("Unexpected fixture route");
    return new Response(JSON.stringify(value), { status, headers });
  };
  const password = "synthetic-private-password";
  try {
    const profiles = new LocalAccountProfiles(folder, transport);
    await profiles.init();
    assert.equal(
      (await profiles.connect({ intent: "login", email: a.email, password }))
        .status,
      "connected",
    );
    const projects = profiles.credential("projects");
    assert.equal(
      (await profiles.disconnectService("vault")).status,
      "disconnected",
    );
    assert.equal(profiles.credential("vault"), null);
    assert.deepEqual(profiles.credential("projects"), projects);
    assert.equal(
      (await profiles.reconnectService("projects", "wrong")).status,
      "auth_failed",
    );
    assert.deepEqual(profiles.credential("projects"), projects);
    assert.equal(
      (await profiles.reconnectService("vault", password)).status,
      "connected",
    );
    assert.equal(
      (await profiles.disconnectService("conversations")).status,
      "required",
    );
    assert.equal(
      (await profiles.disconnectService("memory")).status,
      "required",
    );
    assert.ok(profiles.credential("conversations"));
    const issued = keys;
    await profiles.connect({ intent: "login", email: a.email, password });
    assert.equal(keys, issued);
    assert.ok(profiles.credential("conversations"));
    const commit = async (activate: () => Promise<void>) => activate();
    assert.equal(
      (await profiles.change(b.email, password, commit)).status,
      "connected",
    );
    assert.equal(profiles.state().account?.id, a.id);
    const inProfile = <T>(id: string, work: () => Promise<T>) =>
      new Promise<T>((resolve, reject) => {
        void profiles
          .run(id, () => {
            void work().then(resolve, reject);
          })
          .catch(reject);
      });
    await Promise.all(
      [a, b].map((account) =>
        inProfile(account.id, async () => {
          await new Promise((resolve) => setTimeout(resolve, 5));
          assert.equal(profiles.state().account?.id, account.id);
          assert.equal((await profiles.list()).active, account.id);
        }),
      ),
    );
    assert.equal((await profiles.list()).items.length, 2);
    assert.equal(
      (await DeviceAccount.binding(folder, "memory", b.id))?.accountId,
      b.id,
    );
    const restarted = new LocalAccountProfiles(folder, transport);
    await restarted.init();
    assert.equal(restarted.state().account?.id, a.id);
    assert.equal(
      (await restarted.change(a.email, password, commit)).status,
      "connected",
    );
    assert.equal(restarted.state().account?.id, a.id);
    assert.ok(restarted.credential("conversations"));
    assert.equal(
      (await DeviceAccount.binding(folder, "memory"))?.accountId,
      a.id,
    );
    assert.equal(
      (await restarted.change(b.email, "wrong", commit)).status,
      "auth_failed",
    );
    assert.equal(restarted.state().account?.id, a.id);
    assert.equal(
      (await restarted.connect({ intent: "login", email: b.email, password }))
        .status,
      "connected",
    );
    assert.equal(
      (await DeviceAccount.binding(folder, "memory", b.id))?.accountId,
      b.id,
    );
    assert.equal(
      (await DeviceAccount.binding(folder, "memory", a.id))?.accountId,
      a.id,
    );
    assert.equal(
      await DeviceAccount.binding(folder, "memory", randomUUID()),
      null,
    );
    assert.equal(await DeviceAccount.profileFolder(folder, a.id), folder);
    const authFolder = await mkdtemp(
      path.join(os.tmpdir(), "nora-profiles-auth-"),
    );
    const auth = new BrowserAuth(authFolder);
    await auth.init();

    const seen: string[] = [];
    const upstream = http.createServer((req, res) => {
      seen.push(String(req.headers["x-nora-profile"]));
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ items: [], nextAfter: null }));
    });
    await new Promise<void>((resolve) =>
      upstream.listen(0, "127.0.0.1", resolve),
    );
    const address = upstream.address();
    assert(address && typeof address !== "string");
    const app = buildBrowser({
      origin: "https://nora.example",
      auth,
      accounts: restarted,
      profiles: restarted,
      apiToken: "x".repeat(40),
      apiOrigin: "http://127.0.0.1:" + address.port,
    });
    try {
      const cookie = auth.cookie(await auth.issue(a.id)),
        headers = {
          cookie,
          origin: "https://nora.example",
          "x-nora-account": a.id,
        };
      assert.equal((await app.inject({ url: "/ui/profiles" })).statusCode, 401);
      assert.equal(
        (
          await app.inject({
            method: "POST",
            url: "/ui/data/memory/disconnect",
            headers: { cookie },
            payload: { confirm: true },
          })
        ).statusCode,
        403,
      );
      assert.equal(
        (
          await app.inject({
            method: "POST",
            url: "/ui/data/memory/disconnect",
            headers,
            payload: { confirm: true, accountId: b.id },
          })
        ).statusCode,
        400,
      );
      const required = await app.inject({
        method: "POST",
        url: "/ui/data/memory/disconnect",
        headers,
        payload: { confirm: true },
      });
      assert.equal(required.statusCode, 409);
      assert.equal(required.json().error.code, "MCP_REQUIRED");
      assert.ok(restarted.credential("memory"));
      await app.inject({ url: "/ui/missions", headers });
      assert.equal(seen.at(-1), a.id);
      const secondCookie = auth.cookie(await auth.issue(a.id));
      const body = { email: b.email, password, consent: true };
      const switched = await app.inject({
        method: "POST",
        url: "/ui/profiles/connect",
        headers,
        payload: body,
      });
      assert.equal(switched.json().status, "connected");
      assert.equal(
        (await app.inject({ url: "/ui/missions", headers })).statusCode,
        401,
      );
      const nextCookie = String(switched.headers["set-cookie"]);
      assert.equal(
        (
          await app.inject({
            method: "POST",
            url: "/ui/data/memory/disconnect",
            headers: { cookie: nextCookie, origin: "https://nora.example" },
            payload: { confirm: true },
          })
        ).statusCode,
        409,
      );
      assert.equal(
        (
          await app.inject({
            url: "/ui/missions",
            headers: { cookie: nextCookie },
          })
        ).statusCode,
        200,
      );
      assert.equal(seen.at(-1), b.id);
      assert.equal(
        (
          await app.inject({
            url: "/ui/missions",
            headers: { cookie: secondCookie },
          })
        ).statusCode,
        200,
      );
      assert.equal(seen.at(-1), a.id);
      assert.equal(
        (
          await app.inject({
            url: "/ui/missions",
            headers: { cookie: nextCookie, "x-nora-account": a.id },
          })
        ).statusCode,
        409,
      );
      const both = await Promise.all([
        app.inject({ url: "/ui/profiles", headers: { cookie: secondCookie } }),
        app.inject({ url: "/ui/profiles", headers: { cookie: nextCookie } }),
      ]);
      assert.equal(both[0].json().active, a.id);
      assert.deepEqual(
        both[0].json().items.map((p: { id: string }) => p.id),
        [a.id],
      );
      assert.equal(both[1].json().active, b.id);
    } finally {
      await app.close();
      await new Promise<void>((resolve) => upstream.close(() => resolve()));
      await rm(authFolder, { recursive: true, force: true });
    }
    // Legacy profiles may lack core keys. Repair only on explicit account login,
    // keeping existing keys and intentional optional disconnections unchanged.
    const legacyFile = path.join(folder, "installation.json");
    const legacy = JSON.parse(await readFile(legacyFile, "utf8"));
    const previousProjects = legacy.services.projects;
    delete legacy.services.memory;
    delete legacy.services.vault;
    legacy.disconnected = ["memory", "vault"];
    await writeFile(legacyFile, JSON.stringify(legacy), { mode: 0o600 });
    const repair = new DeviceAccount(
      folder,
      "https://mcps.natio.re",
      transport,
    );
    await repair.init();
    assert.equal(repair.credential("memory"), null);
    const keysBeforeRepair = keys;
    assert.equal(
      (await repair.connect({ intent: "login", email: a.email, password }))
        .status,
      "connected",
    );
    assert.ok(repair.credential("memory"));
    assert.equal(keys, keysBeforeRepair + 1);
    assert.deepEqual(repair.credential("projects"), previousProjects);
    assert.equal(repair.credential("vault"), null);
    const repairedState = JSON.parse(await readFile(legacyFile, "utf8"));
    assert.deepEqual(repairedState.disconnected, ["vault"]);
    const scan = async (dir: string): Promise<void> => {
      for (const f of await readdir(dir, { withFileTypes: true })) {
        const n = path.join(dir, f.name);
        if (f.isDirectory()) await scan(n);
        else
          assert.equal((await readFile(n, "utf8")).includes(password), false);
      }
    };
    await scan(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
