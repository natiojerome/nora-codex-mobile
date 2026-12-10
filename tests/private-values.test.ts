import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { PrivateValues } from "../server/application/private-values.js";
import { PrivateFiles } from "../server/modules/private-values/files/index.js";
import {
  PrivateFailure,
  type PrivateContext,
  type PrivateEntry,
  type PrivateVault,
} from "../server/contracts/private-values.js";
import type { McpConnections } from "../server/contracts/mcp-connections.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import type { AccountAccess } from "../server/contracts/account.js";
const secret = "synthetic-private-value-NEVER-IN-CHAT";
class MemoryVault implements PrivateVault {
  items = new Map<
    string,
    { entry: PrivateEntry; values: Record<string, string> }
  >();
  ops = new Map<string, string>();
  available = true;
  async configured() {
    return true;
  }
  async connect() {}
  async list() {
    if (!this.available) throw new PrivateFailure("UNAVAILABLE");
    return [...this.items.values()].map((v) => structuredClone(v.entry));
  }
  async create(
    op: string,
    label: string,
    context: PrivateContext,
    values: Record<string, string>,
  ) {
    let id = this.ops.get(op);
    if (id) {
      assert.deepEqual(this.items.get(id)!.values, values);
      return { id, version: this.items.get(id)!.entry.version };
    }
    id = op;
    this.ops.set(op, id);
    this.items.set(id, {
      entry: { id, label, version: 1, context: structuredClone(context) },
      values: structuredClone(values),
    });
    return { id, version: 1 };
  }
  async read(id: string) {
    const v = this.items.get(id);
    if (!v) throw new PrivateFailure("NOT_FOUND");
    return structuredClone(v.values);
  }
  async update(id: string, version: number, values: Record<string, string>) {
    const v = this.items.get(id)!;
    if (v.entry.version !== version) throw new PrivateFailure("CONFLICT");
    v.values = { ...v.values, ...values };
    v.entry.version++;
  }
  async delete(id: string, version: number) {
    if (this.items.get(id)?.entry.version !== version)
      throw new PrivateFailure("CONFLICT");
    this.items.delete(id);
  }
}
const fields = [
  {
    id: "password",
    label: "Mot de passe",
    type: "secret" as const,
    required: true,
  },
];
const conn = () =>
  ({
    read: async (id: string) => ({ id, version: 1, auth: "bearer" }),
  }) as unknown as McpConnections;
test("Private requests: no values in metadata, transient expiry/restart, deterministic replies and authenticated reads", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-private-")),
    v = new MemoryVault();
  let time = Date.now();
  try {
    const files = new PrivateFiles(dir),
      s = new PrivateValues(files, v, conn, 1000, () => time),
      id = randomUUID();
    const input = {
      id,
      title: "Private form",
      fields,
      sessionId: randomUUID(),
      projectId: randomUUID(),
    };
    assert.deepEqual(await s.request(input), await s.request(input));
    await assert.rejects(s.request({ ...input, title: "Changed" }));
    await s.submit(id, { password: secret }, false, "conversation");
    await s.submit(id, { password: secret }, false, "conversation");
    await assert.rejects(
      s.submit(id, { password: "changed" }, false, "conversation"),
    );
    assert.ok(
      !(await readFile(path.join(dir, "forms.json"), "utf8")).includes(secret),
    );
    assert.ok(!JSON.stringify(await s.list()).includes(secret));
    await assert.rejects(
      s.reveal(id, "browser-a"),
      (e) => e instanceof PrivateFailure && e.code === "REAUTH_REQUIRED",
    );
    s.authorize("browser-a");
    assert.equal((await s.reveal(id, "browser-a")).values.password, secret);
    await assert.rejects(s.reveal(id, "browser-b"));
    const restarted = new PrivateValues(files, v, conn, 1000, () => time);
    assert.equal((await restarted.form(id)).status, "expired");
    time += 1100;
    assert.equal((await s.form(id)).status, "expired");
    await assert.rejects(s.reveal(id, "browser-a"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("Durable values live only in Vault; target/project binding, CRUD versions and authorization are enforced", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-private-"));
  try {
    const files = new PrivateFiles(dir),
      v = new MemoryVault(),
      target = randomUUID(),
      project = randomUUID();
    let bindArgs: unknown[] = [];
    const connections = {
      read: async () => ({ id: target, version: 1, auth: "bearer" }),
      bindSecret: async (...a: unknown[]) => {
        bindArgs = a;
      },
    } as unknown as McpConnections;
    const s = new PrivateValues(files, v, () => connections),
      id = randomUUID();
    await s.request({
      id,
      title: "API",
      fields,
      targetId: target,
      sessionId: randomUUID(),
      projectId: project,
    });
    await assert.rejects(s.submit(id, { token: secret }, false, "project"));
    await s.submit(id, { token: secret }, true, "project");
    assert.equal((await s.form(id)).status, "received");
    await s.submit(id, { token: secret }, true, "project");
    const e = (await s.list()).entries[0]!;
    assert.equal(bindArgs[2], e.id);
    const restored = new PrivateValues(
      new PrivateFiles(path.join(dir, "restored-install")),
      v,
      () => connections,
    );
    assert.equal((await restored.list()).entries[0]!.id, e.id);
    await assert.rejects(restored.reveal(e.id, "new-browser"));
    restored.authorize("new-browser");
    assert.equal(
      (await restored.reveal(e.id, "new-browser")).values.token,
      secret,
    );
    assert.equal(await restored.resolve(e.id, target, [project]), secret);

    assert.equal(await s.resolve(e.id, target, [project]), secret);
    await assert.rejects(s.resolve(e.id, randomUUID(), [project]));
    await assert.rejects(s.resolve(e.id, target, null));
    assert.ok(
      !(await readFile(path.join(dir, "forms.json"), "utf8")).includes(secret),
    );
    s.authorize("browser");
    await s.edit(e.id, 1, { token: secret + "2" }, "browser");
    await assert.rejects(s.edit(e.id, 1, { token: "x" }, "browser"));
    await s.remove(e.id, 2, "browser");
    assert.equal((await s.list()).entries.length, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("Private browser routes: authentication, origin, reauth, closed form payloads and no secret in public responses", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-private-http-")),
    uid = randomUUID(),
    auth = new BrowserAuth(path.join(dir, "auth"));
  await auth.init();
  const cookie = auth.cookie(await auth.issue(uid)),
    v = new MemoryVault(),
    s = new PrivateValues(new PrivateFiles(path.join(dir, "data")), v, conn),
    accounts = {
      state: () => ({ account: { id: uid, email: "synthetic@example.test" } }),
      verifyPassword: async (p: string) => p === "synthetic-pass",
    } as unknown as AccountAccess;
  const app = buildBrowser({
      origin: "https://nora.test",
      auth,
      accounts,
      apiOrigin: "http://127.0.0.1:1",
      apiToken: "synthetic",
      privateValues: () => s,
    }),
    headers = { cookie, origin: "https://nora.test" };
  try {
    assert.equal((await app.inject({ url: "/ui/private" })).statusCode, 401);
    const id = randomUUID(),
      req = { id, title: "Private", fields, sessionId: null, projectId: null };
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/private/requests",
          headers,
          payload: { ...req, values: { password: secret } },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/private/requests",
          headers: { ...headers, origin: "https://evil.test" },
          payload: req,
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/private/requests",
          headers,
          payload: req,
        })
      ).statusCode,
      200,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/private/requests/" + id,
          headers,
          payload: {
            values: { password: secret },
            retain: true,
            scope: "account",
          },
        })
      ).statusCode,
      200,
    );
    const list = await app.inject({ url: "/ui/private", headers: { cookie } });
    assert.ok(!list.body.includes(secret));
    const entry = list.json().entries[0];
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/private/entries/" + entry.id + "/read",
          headers,
          payload: {},
        })
      ).statusCode,
      428,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/private/reauth",
          headers,
          payload: { password: "wrong" },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/private/reauth",
          headers,
          payload: { password: "synthetic-pass" },
        })
      ).statusCode,
      200,
    );
    const read = await app.inject({
      method: "POST",
      url: "/ui/private/entries/" + entry.id + "/read",
      headers,
      payload: {},
    });
    assert.equal(read.json().values.password, secret);
    assert.equal(read.headers["cache-control"], "no-store");
    await auth.logout(auth.token(cookie));
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/private/entries/" + entry.id + "/read",
          headers,
          payload: {},
        })
      ).statusCode,
      401,
    );
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test("Private tool broker derives the project and enforces session/profile boundaries without any value-read endpoint", async () => {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  const { createServer } = await import("node:http");
  const a = randomUUID(),
    b = randomUUID(),
    session = randomUUID(),
    project = randomUUID(),
    scope = new AsyncLocalStorage<string | undefined>();
  const api = createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    if (
      req.url === "/v1/sessions/" + session &&
      req.headers["x-nora-profile"] === a
    )
      res.end(JSON.stringify({ id: session, project: { id: project } }));
    else res.writeHead(404).end("{}");
  });
  await new Promise<void>((r) => api.listen(0, "127.0.0.1", r));
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-private-broker-")),
    auth = new BrowserAuth(path.join(dir, "auth"));
  await auth.init();
  const profiles = {
    run: async (id: string | undefined, next: () => void) =>
      scope.run(id, next),
    state: () => ({
      account: { id: scope.getStore() ?? a, email: "fixture@example.test" },
    }),
    legacyAccount: () => a,
  };
  const services = new Map<string, PrivateValues>(
    [a, b].map((id) => [
      id,
      new PrivateValues(
        new PrivateFiles(path.join(dir, id)),
        new MemoryVault(),
        conn,
      ),
    ]),
  );
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    accounts: profiles as unknown as AccountAccess,
    profiles: profiles as any,
    privateValues: () => services.get(scope.getStore() ?? a)!,
    mcpConnections: () => ({}) as McpConnections,
    apiToken: "fixture-private-broker",
    apiOrigin: "http://127.0.0.1:" + (api.address() as any).port,
  });
  const headers = {
      authorization: "Bearer fixture-private-broker",
      "x-nora-profile": a,
    },
    id = randomUUID(),
    payload = {
      id,
      title: "Private",
      fields,
      sessionId: session,
      projectId: null,
    };
  try {
    const created = await app.inject({
      method: "POST",
      url: "/internal/mcp/private/request",
      headers,
      payload,
    });
    assert.equal(created.statusCode, 200);
    assert.equal((await services.get(a)!.form(id)).projectId, project);
    const status = await app.inject({
      method: "POST",
      url: "/internal/mcp/private/status",
      headers,
      payload: { id, sessionId: session },
    });
    assert.equal(status.json().status, "pending");
    assert.ok(!status.body.includes("values"));
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/internal/mcp/private/request",
          headers,
          payload: { ...payload, id: randomUUID(), projectId: randomUUID() },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/internal/mcp/private/status",
          headers,
          payload: { id, sessionId: randomUUID() },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/internal/mcp/private/status",
          headers: { ...headers, "x-nora-profile": b },
          payload: { id, sessionId: session },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/internal/mcp/private/status",
          headers: { ...headers, origin: "https://nora.test" },
          payload: { id, sessionId: session },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/internal/mcp/private/read",
          headers,
          payload: { id },
        })
      ).statusCode,
      403,
    );
  } finally {
    await app.close();
    await new Promise<void>((r) => api.close(() => r()));
    await rm(dir, { recursive: true, force: true });
  }
});

test("Private enrollment uses a short same-owner portal session and reconciles only its own installation key after a lost reply", async () => {
  const { DeviceAccount } =
    await import("../server/modules/accounts/device-account.js");
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-private-enroll-")),
    uid = randomUUID(),
    installationId = randomUUID(),
    serviceId = randomUUID(),
    cookie = "__Host-nora_session=" + "s".repeat(43),
    credential = "nmc_" + "t".repeat(43);
  let identity = uid,
    lost = true,
    closed = 0,
    enrolled = 0;
  const keys = [
    {
      id: randomUUID(),
      mcp_id: serviceId,
      label: "Ordinary vault key",
      revoked_at: null as string | null,
    },
  ];
  const transport: typeof fetch = async (url, init) => {
    const p = new URL(String(url)).pathname;
    let json: unknown = { ok: true },
      headers: Record<string, string> = {};
    if (p === "/api/auth/login")
      headers["set-cookie"] = cookie + "; Path=/; Secure; HttpOnly";
    else if (p === "/api/me")
      json = { user_id: identity, email: "fixture@example.test" };
    else if (p === "/api/services")
      json = {
        items: [
          { id: serviceId, slug: "vault", route: "/vault", status: "active" },
        ],
      };
    else if (p === "/api/keys" && init?.method === "GET")
      json = { items: keys, next: null };
    else if (p.startsWith("/api/keys/") && init?.method === "DELETE") {
      const k = keys.find((k) => k.id === p.split("/").pop())!;
      assert.equal(k.label, "Nora vault " + installationId + " private");
      k.revoked_at = "now";
    } else if (p === "/api/keys") {
      const body = JSON.parse(String(init?.body));
      keys.push({
        id: randomUUID(),
        mcp_id: serviceId,
        label: body.label,
        revoked_at: null,
      });
      if (lost) {
        lost = false;
        throw Error("Synthetic lost reply");
      }
      json = { id: keys.at(-1)!.id, token: credential };
    } else if (p === "/vault/private/enroll") {
      assert.equal(
        (init?.headers as any)["X-Nora-Portal-Session"],
        "s".repeat(43),
      );
      assert.equal(
        (init?.headers as any).Authorization,
        "Bearer " + credential,
      );
      enrolled++;
    } else if (p === "/api/auth/logout") closed++;
    else throw Error("Unexpected private enrollment endpoint");
    return new Response(JSON.stringify(json), { status: 200, headers });
  };
  try {
    await writeFile(
      path.join(dir, "installation.json"),
      JSON.stringify({
        version: 2,
        installationId,
        server: "https://mcps.natio.re",
        account: { id: uid, email: "fixture@example.test" },
        services: Object.fromEntries(
          ["memory", "projects", "vault", "conversations"].map((name) => [
            name,
            {
              url: "https://mcps.natio.re/" + name,
              token: "nmc_" + "x".repeat(43),
            },
          ]),
        ),
      }),
      { mode: 0o600 },
    );
    const device = new DeviceAccount(dir, "https://mcps.natio.re", transport);
    await device.init();
    identity = randomUUID();
    assert.equal(await device.verifyPassword("synthetic"), false);
    await assert.rejects(device.privateVaultConnection("synthetic"));
    identity = uid;
    assert.equal(await device.verifyPassword("synthetic"), true);
    await assert.rejects(device.privateVaultConnection("synthetic"));
    assert.equal(
      keys.filter((k) => k.label.endsWith(" private") && !k.revoked_at).length,
      1,
    );
    const c = await device.privateVaultConnection("synthetic");
    assert.equal(c.token, credential);
    assert.equal(
      keys.filter((k) => k.label.endsWith(" private") && !k.revoked_at).length,
      1,
    );
    assert.equal(keys[0]!.revoked_at, null);
    assert.equal(enrolled, 1);
    assert.equal(closed, 5);
    assert.ok(
      !(await readFile(path.join(dir, "installation.json"), "utf8")).includes(
        credential,
      ),
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("Private transient budget applies to edits and concurrent admissions, and is reclaimed by expiry and deletion", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-private-budget-"));
  let clock = Date.now();
  const budget = 100,
    s = new PrivateValues(
      new PrivateFiles(dir),
      new MemoryVault(),
      conn,
      1000,
      () => clock,
      budget,
    );
  const make = async (value: string) => {
    const id = randomUUID();
    await s.request({
      id,
      title: "Budget",
      fields,
      sessionId: null,
      projectId: null,
    });
    await s.submit(id, { password: value }, false, "account");
    return id;
  };
  try {
    const id = await make("small");
    s.authorize("browser");
    await assert.rejects(
      s.edit(id, 1, { password: "x".repeat(200) }, "browser"),
      (e) => e instanceof PrivateFailure && e.code === "UNAVAILABLE",
    );
    assert.equal((await s.reveal(id, "browser")).entry.version, 1);
    assert.equal((await s.reveal(id, "browser")).values.password, "small");
    await s.edit(id, 1, { password: "x".repeat(65) }, "browser");
    await assert.rejects(make("y".repeat(65)));
    await s.remove(id, 2, "browser");
    const submissions = await Promise.allSettled([
      make("a".repeat(65)),
      make("b".repeat(65)),
    ]);
    assert.equal(submissions.filter((v) => v.status === "fulfilled").length, 1);
    clock += 1001;
    await make("z".repeat(65));
    assert.equal((await s.list()).entries.length, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("Private edit preserves the operation ID across a lost acknowledgment without bypassing browser authorization", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-private-replay-")),
    vault = new MemoryVault(),
    service = new PrivateValues(new PrivateFiles(dir), vault, conn),
    id = randomUUID(),
    op = randomUUID();
  try {
    await service.request({
      id,
      title: "Replay",
      fields,
      sessionId: null,
      projectId: null,
    });
    await service.submit(id, { password: secret }, true, "account");
    const entry = (await service.list()).entries[0]!;
    const calls: string[] = [];
    let first = true;
    vault.update = async (
      entryId: string,
      version: number,
      values: Record<string, string>,
      operationId?: string,
    ) => {
      assert.equal(entryId, entry.id);
      assert.equal(version, 1);
      assert.deepEqual(values, { password: secret + "-edited" });
      assert.equal(operationId, op);
      calls.push(operationId!);
      if (first) {
        first = false;
        vault.items.get(entryId)!.entry.version = 2;
        throw new PrivateFailure("UNAVAILABLE");
      }
    };
    service.authorize("browser");
    await assert.rejects(
      service.edit(
        entry.id,
        1,
        { password: secret + "-edited" },
        "browser",
        op,
      ),
    );
    await assert.rejects(
      service.edit(
        entry.id,
        1,
        { password: secret + "-edited" },
        "other-browser",
        op,
      ),
    );
    await service.edit(
      entry.id,
      1,
      { password: secret + "-edited" },
      "browser",
      op,
    );
    assert.deepEqual(calls, [op, op]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
