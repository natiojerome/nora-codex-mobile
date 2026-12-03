import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mcpFixture } from "./fixtures/mcp-server.js";
import {
  managedId,
  type ManagedSources,
} from "../server/modules/mcp-connections/managed.js";
import {
  DataFailure,
  type DataService,
} from "../server/contracts/remote-data.js";
import {
  McpConnectionFailure,
  type McpContext,
} from "../server/contracts/mcp-connections.js";
import { McpRuntimeClient } from "../server/modules/mcp-connections/runtime-client.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
const readonly: McpContext = { policy: "read-only", projectId: null };
function sources() {
  const tokens = new Map<DataService, string | null>(
    (["projects", "conversations", "memory", "vault"] as const).map((s) => [
      s,
      "private-" + s,
    ]),
  );
  let legacy = true;
  const get: ManagedSources = async () =>
    [...tokens].map(([service, token]) => ({
      service,
      url: "https://mcp.example.test/" + service,
      credential: token
        ? { url: "https://mcp.example.test/" + service, token }
        : null,
      legacyReads:
        service === "projects" && legacy
          ? ["projects_search", "projects_overview"]
          : [],
    }));
  return {
    get,
    tokens,
    set legacy(v: boolean) {
      legacy = v;
    },
  };
}
test("Unified MCP migrates only historical reads once, retains account-owned credentials and separates application operations from model grants", async () => {
  const f = await mcpFixture(),
    s = sources(),
    m = f.managed(s.get);
  try {
    const [list, policy, status] = await Promise.all([
      m.list(true),
      m.modelPolicy(),
      m.dataStatus(),
    ]);
    assert.equal(list.items.length, 4);
    assert.deepEqual(policy, { projectTools: true, memoryTools: false });
    assert(status.services.every((s) => s.connected && s.tools === 3));
    assert.equal((await m.catalog(readonly)).length, 2);
    const file = path.join(f.folder, "managed", "connections.json"),
      saved = await readFile(file, "utf8");
    assert(!saved.includes("private-"));
    assert(!saved.includes('"token"'));
    let d = await m.read(managedId("projects"));
    assert.equal(d.managedService, "projects");
    assert.equal(d.allowedTools, 2);
    for (const edit of [
      { auth: "none" as const },
      { name: "Other" },
      { token: "another" },
    ]) {
      await assert.rejects(
        () => m.edit(d.id, { expectedVersion: d.version, ...edit }),
        (e) => e instanceof McpConnectionFailure && e.code === "DENIED",
      );
    }
    await assert.rejects(
      () => m.remove(d.id, d.version),
      (e) => e instanceof McpConnectionFailure && e.code === "DENIED",
    );
    await m.saveModelPolicy(false);
    assert.equal((await f.managed(s.get).catalog(readonly)).length, 0);
    assert.equal((await m.dataCall("projects_search", {})).ok, true);
    const reads = f.reads;
    d = await m.read(d.id);
    const write = d.toolDetails.find((t) => t.name === "projects_create")!,
      project = randomUUID();
    d = await m.edit(d.id, {
      expectedVersion: d.version,
      projectIds: [project],
      grants: [{ name: write.name, digest: write.digest, access: "write" }],
    });
    assert.equal((await m.catalog(readonly)).length, 0);
    const ctx = { policy: "workspace-write" as const, projectId: project },
      tool = (await m.catalog(ctx))[0]!;
    await m.call({
      connectionId: d.id,
      remoteName: tool.remoteName,
      digest: tool.digest,
      version: tool.version,
      context: ctx,
      callId: "model-write",
      arguments: {},
    });
    assert.equal(f.writes, 1);
    assert.equal(f.reads, reads);
    assert.equal((await m.dataCall("projects_create", {})).ok, true);
    assert.equal(f.writes, 2);
    await assert.rejects(
      () => m.dataCall("projects_create", { conflict: true }),
      (e) => e instanceof DataFailure && e.code === "DATA_CONFLICT",
    );
    d = await m.edit(d.id, { expectedVersion: d.version, enabled: false });
    await assert.rejects(
      () => m.dataCall("projects_search", {}),
      (e) => e instanceof DataFailure && e.code === "DATA_CONNECTION_REQUIRED",
    );
    assert.equal((await m.catalog(ctx)).length, 0);
    d = await m.edit(d.id, { expectedVersion: d.version, enabled: true });
    s.tokens.set("projects", "private-rotated");
    d = await m.read(d.id);
    assert.equal(d.allowedTools, 0);
    assert(d.version > tool.version);
    assert(
      !JSON.stringify(await m.dataCall("projects_search", {})).includes(
        "private-rotated",
      ),
    );
    s.tokens.set("projects", null);
    assert.equal((await m.read(d.id)).configured, false);
    await assert.rejects(
      () => m.dataCall("projects_search", {}),
      (e) => e instanceof DataFailure && e.code === "DATA_CONNECTION_REQUIRED",
    );
    s.tokens.set("projects", "private-reconnected");
    assert.equal((await m.read(d.id)).allowedTools, 0);
    assert.equal((await f.managed(s.get).read(d.id)).allowedTools, 0);
    const other = sources();
    other.legacy = false;
    assert.equal(
      (await f.managed(other.get, "other-profile").catalog(readonly)).length,
      0,
    );
  } finally {
    await f.close();
  }
});
test("Unified MCP rechecks grants and account rotation immediately before dispatch; application writes preserve conflict and unknown outcomes", async () => {
  const f = await mcpFixture(),
    s = sources(),
    m = f.managed(s.get);
  try {
    await m.list();
    const tool = (await m.catalog(readonly))[0]!;
    f.onInitialize = async () => {
      f.onInitialize = undefined;
      const d = await m.read(tool.connectionId);
      await m.edit(d.id, { expectedVersion: d.version, grants: [] });
    };
    await assert.rejects(() =>
      m.call({
        connectionId: tool.connectionId,
        remoteName: tool.remoteName,
        digest: tool.digest,
        version: tool.version,
        context: readonly,
        callId: "race",
        arguments: {},
      }),
    );
    assert.equal(f.reads, 0);
    f.onInitialize = async () => {
      f.onInitialize = undefined;
      s.tokens.set("projects", "private-changed-in-flight");
    };
    await assert.rejects(
      () => m.dataCall("projects_search", {}),
      (e) => e instanceof DataFailure && e.code === "DATA_AUTH_REQUIRED",
    );
    assert.equal(f.reads, 0);
    await m.read(managedId("projects"));
    f.drop = true;
    await assert.rejects(
      () => m.dataCall("projects_create", {}),
      (e) => e instanceof DataFailure && e.code === "DATA_OUTCOME_UNKNOWN",
    );
    assert.equal(f.writes, 1);
  } finally {
    await f.close();
  }
});
test("Unified application broker rejects browser, origin, wrong token and unknown methods; worker calls use the same managed MCP without granting model tools", async () => {
  const f = await mcpFixture(),
    s = sources();
  s.legacy = false;
  const m = f.managed(s.get),
    auth = new BrowserAuth(path.join(f.folder, "auth"));
  await auth.init();
  const owner = randomUUID(),
    cookie = auth.cookie(await auth.issue(owner));
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    apiToken: "synthetic-operator",
    apiOrigin: "http://127.0.0.1:1",
    mcpConnections: () => m,
    remoteData: {
      status: () => m.dataStatus(),
      call: (method, args) => m.dataCall(method, args),
    },
  });
  const body = { method: "projects_search", arguments: {} },
    url = "/internal/mcp/data/call";
  const headers = {
    authorization: "Bearer synthetic-operator",
    "x-nora-profile": owner,
  };
  try {
    for (const bad of [
      { ...headers, cookie },
      { ...headers, origin: "https://nora.test" },
      { ...headers, authorization: "Bearer wrong" },
    ]) {
      assert.equal(
        (
          await app.inject({
            method: "POST",
            url,
            headers: bad,
            payload: body,
            remoteAddress: "127.0.0.1",
          })
        ).statusCode,
        403,
      );
    }
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url,
          headers,
          payload: { method: "vault_get", arguments: {} },
          remoteAddress: "127.0.0.1",
        })
      ).statusCode,
      503,
    );
    assert.equal(f.reads, 0);
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url,
          headers,
          payload: body,
          remoteAddress: "127.0.0.1",
        })
      ).json().ok,
      true,
    );
    assert.equal((await m.catalog(readonly)).length, 0);
    await app.listen({ host: "127.0.0.1", port: 0 });
    const address = app.server.address();
    if (!address || typeof address === "string") throw Error("Missing address");
    const runtime = new McpRuntimeClient(
      "synthetic-operator",
      "http://127.0.0.1:" + address.port,
    );
    assert.equal(
      (await runtime.data(owner).call("memory_get", { id: randomUUID() })).ok,
      true,
    );
    assert.equal((await runtime.data(owner).status()).services.length, 4);
    assert.equal((await runtime.tools(owner, readonly)).length, 0);
    await m.saveModelPolicy(true, true);
    assert.equal((await runtime.tools(owner, readonly, true)).length, 4);
  } finally {
    await app.close();
    await f.close();
  }
});
