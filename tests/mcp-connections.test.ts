import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile, lstat, readdir } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mcpFixture as fixture } from "./fixtures/mcp-server.js";
import {
  publicAddress,
  publicUrl,
  publicFetch,
} from "../server/modules/mcp-connections/network.js";
import {
  McpConnectionFailure,
  type McpContext,
} from "../server/contracts/mcp-connections.js";
const readonly: McpContext = { projectId: null, policy: "read-only" };
test("Public MCP discovery, opt-in and project/policy isolation survive restart; catalog drift invalidates affected grants", async () => {
  const f = await fixture();
  try {
    const m = f.manager(),
      input = {
        operationId: randomUUID(),
        name: "Notes",
        url: "https://mcp.example.test/public",
        auth: "none" as const,
      };
    const created = await m.create(input);
    assert.equal(created.tools, 0);
    assert.deepEqual(await m.catalog(readonly), []);
    assert.equal((await m.create(input)).id, created.id);
    await assert.rejects(
      () => m.create({ ...input, name: "Other" }),
      (e) => e instanceof McpConnectionFailure && e.code === "CONFLICT",
    );
    let d = await m.refresh(created.id, created.version);
    assert.equal(d.status, "connected");
    assert.equal(d.tools, 3);
    assert(!JSON.stringify(d).includes("inputSchema"));
    const project = randomUUID(),
      grants = d.toolDetails
        .filter((t) => t.name !== "unknown_action")
        .map((t) => ({
          name: t.name,
          digest: t.digest,
          access: t.readOnly === true ? ("read" as const) : ("write" as const),
        }));
    d = await m.edit(d.id, {
      expectedVersion: d.version,
      projectIds: [project],
      grants,
    });
    assert.equal((await m.catalog(readonly)).length, 0);
    assert.equal(
      (await m.catalog({ projectId: project, policy: "read-only" })).length,
      1,
    );
    const runtime = await m.catalog({
      projectId: project,
      policy: "workspace-write",
    });
    assert.equal(runtime.length, 2);
    assert.equal(
      (
        await f
          .manager()
          .catalog({ projectId: project, policy: "workspace-write" })
      ).length,
      2,
    );
    const write = runtime.find((t) => t.remoteName === "write_note")!;
    await assert.rejects(() =>
      m.call({
        connectionId: d.id,
        remoteName: write.remoteName,
        digest: write.digest,
        version: d.version,
        arguments: { text: "test" },
        context: { projectId: project, policy: "read-only" },
        callId: "denied",
      }),
    );
    assert.equal(f.writes, 0);
    const args = {
      connectionId: d.id,
      remoteName: write.remoteName,
      digest: write.digest,
      version: d.version,
      arguments: { text: "test" },
      context: { projectId: project, policy: "workspace-write" as const },
      callId: "same-call",
    };
    assert.deepEqual(await m.call(args), await m.call(args));
    assert.equal(f.writes, 1);
    await assert.rejects(
      () => m.call({ ...args, arguments: { text: "different" } }),
      (e) => e instanceof McpConnectionFailure && e.code === "CONFLICT",
    );
    f.changed = true;
    d = await m.refresh(d.id, d.version);
    assert.equal(d.allowedTools, 1);
    assert.equal(
      (await m.catalog({ projectId: project, policy: "read-only" })).length,
      0,
    );
    await assert.rejects(
      () => m.edit(d.id, { expectedVersion: 1, enabled: false }),
      (e) => e instanceof McpConnectionFailure && e.code === "CONFLICT",
    );
    await m.remove(d.id, d.version);
    assert.equal((await m.list()).items.length, 0);
  } finally {
    await f.close();
  }
});
test("Bearer credentials stay private, are redacted recursively, and key replacement clears grants", async () => {
  const f = await fixture();
  try {
    const m = f.manager();
    let d = await m.create({
      operationId: randomUUID(),
      name: "Private",
      url: "https://mcp.example.test/bearer",
      auth: "bearer",
      token: "fixture-bearer-secret",
    });
    d = await m.refresh(d.id, d.version);
    assert.equal(d.status, "connected");
    const tool = d.toolDetails[0]!;
    d = await m.edit(d.id, {
      expectedVersion: d.version,
      grants: [{ name: tool.name, digest: tool.digest, access: "read" }],
    });
    const result = await m.call({
      connectionId: d.id,
      remoteName: tool.name,
      digest: tool.digest,
      version: d.version,
      arguments: { text: "fixture-bearer-secret" },
      context: readonly,
      callId: "read",
    });
    assert(!JSON.stringify(result).includes("fixture-bearer-secret"));
    assert(JSON.stringify(result).includes("secret masqué"));
    assert(
      !JSON.stringify(await m.read(d.id)).includes("fixture-bearer-secret"),
    );
    assert.equal((await lstat(path.join(f.folder, "one"))).mode & 0o077, 0);
    assert.equal(
      (await lstat(path.join(f.folder, "one/connections.json"))).mode & 0o077,
      0,
    );
    d = await m.edit(d.id, {
      expectedVersion: d.version,
      token: "new-fixture-secret",
    });
    assert.equal(d.allowedTools, 0);
    assert.equal(d.status, "disconnected");
    assert.equal((await m.catalog(readonly)).length, 0);
  } finally {
    await f.close();
  }
});
test("An interrupted external mutation is journalled and never automatically repeated, including after process restart", async () => {
  const f = await fixture();
  try {
    const m = f.manager();
    let d = await m.create({
      operationId: randomUUID(),
      name: "Actions",
      url: "https://mcp.example.test/public",
      auth: "none",
    });
    d = await m.refresh(d.id, d.version);
    const t = d.toolDetails.find((t) => t.name === "write_note")!;
    d = await m.edit(d.id, {
      expectedVersion: d.version,
      grants: [{ name: t.name, digest: t.digest, access: "write" }],
    });
    f.drop = true;
    const call = {
      connectionId: d.id,
      remoteName: t.name,
      digest: t.digest,
      version: d.version,
      arguments: { text: "once" },
      context: { projectId: null, policy: "yolo" as const },
      callId: "uncertain-write",
    };
    await assert.rejects(
      () => m.call(call),
      (e) => e instanceof McpConnectionFailure && e.code === "OUTCOME_UNKNOWN",
    );
    await assert.rejects(
      () => f.manager().call(call),
      (e) => e instanceof McpConnectionFailure && e.code === "OUTCOME_UNKNOWN",
    );
    assert.equal(f.writes, 1);
    const journal = (await readdir(path.join(f.folder, "one"))).find((n) =>
      n.startsWith("call-"),
    )!;
    assert.equal(
      JSON.parse(await readFile(path.join(f.folder, "one", journal), "utf8"))
        .status,
      "unknown",
    );
  } finally {
    await f.close();
  }
});
test("OAuth discovery/DCR/PKCE completes in Nora, is isolated by profile and cannot replay a callback", async () => {
  const f = await fixture();
  try {
    const m = f.manager();
    let d = await m.create({
      operationId: randomUUID(),
      name: "OAuth notes",
      url: "https://mcp.example.test/oauth",
      auth: "oauth",
    });
    const pending = await m.refresh(d.id, d.version);
    assert.equal(pending.status, "auth_required");
    assert(pending.authorizationUrl);
    const authorization = new URL(pending.authorizationUrl),
      state = authorization.searchParams.get("state")!;
    assert.match(state, /^[a-f0-9]{64}$/);
    assert.equal(
      authorization.searchParams.get("code_challenge_method"),
      "S256",
    );
    f.challenge = authorization.searchParams.get("code_challenge")!;
    await assert.rejects(
      () => f.manager("other").finish({ state, code: "valid-code" }),
      (e) => e instanceof McpConnectionFailure && e.code === "OAUTH_EXPIRED",
    );
    await f
      .manager()
      .finish({ state, code: "valid-code", iss: "https://auth.example.test" });
    d = await m.read(d.id);
    assert.equal(d.status, "connected");
    assert.equal(d.tools, 3);
    assert.equal(f.tokenGrants, 1);
    assert(!JSON.stringify(d).includes("synthetic-access-token"));
    await assert.rejects(
      () => m.finish({ state, code: "valid-code" }),
      (e) => e instanceof McpConnectionFailure && e.code === "OAUTH_EXPIRED",
    );
    const t = d.toolDetails[0]!;
    d = await m.edit(d.id, {
      expectedVersion: d.version,
      grants: [{ name: t.name, digest: t.digest, access: "read" }],
    });
    const result = await m.call({
      connectionId: d.id,
      remoteName: t.name,
      digest: t.digest,
      version: d.version,
      arguments: {},
      context: readonly,
      callId: "oauth-read",
    });
    assert(!JSON.stringify(result).includes("synthetic-access-token"));
    const again = await m.refresh(d.id, d.version, true);
    assert.equal(again.allowedTools, 0);
    assert(again.authorizationUrl);
  } finally {
    await f.close();
  }
});
test("MCP public network refuses URL credentials, private/reserved IPs, IPv4 mapped IPv6 and loopback without contacting a server", async () => {
  for (const ip of [
    "127.0.0.1",
    "10.1.1.1",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "198.18.1.1",
    "192.0.2.1",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "fc00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "2001:db8::1",
    "2002:7f00:1::1",
  ])
    assert.equal(publicAddress(ip), false, ip);
  for (const ip of [
    "1.1.1.1",
    "8.8.8.8",
    "2606:4700:4700::1111",
    "2001:4860:4860::8888",
  ])
    assert.equal(publicAddress(ip), true, ip);
  for (const url of [
    "http://mcp.example.test",
    "https://user:secret@example.test",
    "https://example.test/#secret",
  ])
    assert.throws(() => publicUrl(url));
  await assert.rejects(
    () => publicFetch("https://127.0.0.1/mcp"),
    (e) => e instanceof McpConnectionFailure && e.code === "DENIED",
  );
});

test("Independent connections to the same endpoint have non-colliding stable aliases and independent grants", async () => {
  const f = await fixture();
  try {
    const m = f.manager(),
      ids = [
        "11111111-1111-4111-8111-111111111111",
        "11111111-1111-4111-8111-111111111112",
      ];
    for (const id of ids) {
      let d = await m.create({
        operationId: id,
        name: "Same endpoint",
        url: "https://mcp.example.test/public",
        auth: "none",
      });
      d = await m.refresh(id, d.version);
      const t = d.toolDetails.find((t) => t.name === "read_note")!;
      await m.edit(id, {
        expectedVersion: d.version,
        grants: [{ name: t.name, digest: t.digest, access: "read" }],
      });
    }
    const tools = await m.catalog(readonly);
    assert.equal(tools.length, 2);
    assert.equal(new Set(tools.map((t) => t.name)).size, 2);
    assert(tools.every((t) => /^[a-zA-Z0-9_-]{1,64}$/.test(t.name)));
  } finally {
    await f.close();
  }
});
test("OAuth refusal, issuer mismatch and expired callback are consumed without token exchange", async () => {
  const f = await fixture();
  try {
    const m = f.manager();
    let d = await m.create({
      operationId: crypto.randomUUID(),
      name: "OAuth",
      url: "https://mcp.example.test/oauth",
      auth: "oauth",
      clientId: "fixture-client",
    });
    let pending = await m.refresh(d.id, d.version);
    let url = new URL(pending.authorizationUrl!);
    let state = url.searchParams.get("state")!;
    await assert.rejects(() => m.finish({ state, error: "access_denied" }));
    await assert.rejects(
      () => m.finish({ state, code: "valid-code" }),
      (e) => e instanceof McpConnectionFailure && e.code === "OAUTH_EXPIRED",
    );
    d = await m.read(d.id);
    pending = await m.refresh(d.id, d.version, true);
    url = new URL(pending.authorizationUrl!);
    state = url.searchParams.get("state")!;
    await assert.rejects(() =>
      m.finish({
        state,
        code: "valid-code",
        iss: "https://other.example.test",
      }),
    );
    assert.equal(f.tokenGrants, 0);
    d = await m.read(d.id);
    assert.equal(d.clientId, "fixture-client");
    const file = path.join(f.folder, "one/connections.json"),
      raw = JSON.parse(await readFile(file, "utf8"));
    raw.items[0].oauth.expires = Date.now() - 1;
    raw.items[0].oauth.consumed = false;
    await writeFile(file, JSON.stringify(raw), { mode: 0o600 });
    await assert.rejects(
      () => m.finish({ state, code: "valid-code" }),
      (e) => e instanceof McpConnectionFailure && e.code === "OAUTH_EXPIRED",
    );
  } finally {
    await f.close();
  }
});
test("Private vault references resolve only for transport and never persist or leak through MCP results", async () => {
  const f = await fixture();
  try {
    const { RemoteMcpConnections } =
      await import("../server/modules/mcp-connections/service.js");
    let reads = 0;
    const base = f.manager();
    const original = await base.create({
      operationId: randomUUID(),
      name: "Private bearer",
      url: "https://mcp.example.test/bearer",
      auth: "none",
    });
    // Reuse the fixture transport with a credential-aware manager at the same store.
    const manager = new RemoteMcpConnections(
        path.join(f.folder, "one"),
        "https://nora.test",
        (base as any).fetcher,
        async () => {},
        undefined,
        async (ref, target) => {
          assert.equal(ref, reference);
          assert.equal(target, original.id);
          reads++;
          return "fixture-bearer-secret";
        },
      ),
      reference = randomUUID();
    await manager.bindSecret(original.id, original.version, reference, null);
    await manager.bindSecret(original.id, original.version, reference, null);
    const connected = await manager.refresh(
      original.id,
      (await manager.read(original.id)).version,
    );
    assert.equal(connected.status, "connected");
    assert.ok(reads > 0);
    const tool = connected.toolDetails[0]!;
    const granted = await manager.edit(connected.id, {
      expectedVersion: connected.version,
      grants: [{ name: tool.name, digest: tool.digest, access: "read" }],
    });
    const reflected = await manager.call({
      connectionId: granted.id,
      remoteName: tool.name,
      digest: tool.digest,
      version: granted.version,
      arguments: { text: "fixture-bearer-secret" },
      context: readonly,
      callId: "private-reference-read",
    });
    assert.ok(!JSON.stringify(reflected).includes("fixture-bearer-secret"));
    assert.ok(JSON.stringify(reflected).includes("secret masqué"));
    const saved = await readFile(
      path.join(f.folder, "one", "connections.json"),
      "utf8",
    );
    assert.ok(saved.includes(reference));
    assert.ok(!saved.includes("fixture-bearer-secret"));
    assert.ok(
      !JSON.stringify(await manager.list(true)).includes(
        "fixture-bearer-secret",
      ),
    );
  } finally {
    await f.close();
  }
});

test("All discovered tools remain selectable beyond32 across connections and after reload", async () => {
  const f = await fixture();
  f.many = true;
  try {
    const manager = f.manager(),
      ids = [
        "11111111-1111-4111-8111-111111111121",
        "11111111-1111-4111-8111-111111111122",
      ];
    for (const id of ids) {
      let detail = await manager.create({
        operationId: id,
        name: "Large catalogue",
        url: "https://mcp.example.test/public",
        auth: "none",
      });
      detail = await manager.refresh(id, detail.version);
      assert.equal(detail.tools, 123);
      detail = await manager.edit(id, {
        expectedVersion: detail.version,
        grants: detail.toolDetails.map((t) => ({
          name: t.name,
          digest: t.digest,
          access: t.readOnly === true ? ("read" as const) : ("write" as const),
        })),
      });
      assert.equal(detail.allowedTools, 123);
    }
    const reloaded = f.manager();
    const all = await reloaded.catalog({
      projectId: null,
      policy: "workspace-write",
    });
    assert.equal(all.length, 246);
    assert.equal(new Set(all.map((t) => t.name)).size, 246);
    const reads = await reloaded.catalog(readonly);
    assert.equal(reads.length, 242);
    const tool = reads.find((t) => t.remoteName === "read_note")!;
    await reloaded.call({
      connectionId: tool.connectionId,
      remoteName: tool.remoteName,
      digest: tool.digest,
      version: tool.version,
      arguments: { text: "large catalogue" },
      context: readonly,
      callId: "large-read",
    });
    assert.equal(f.reads, 1);
    assert.equal(f.writes, 0);
  } finally {
    await f.close();
  }
});
