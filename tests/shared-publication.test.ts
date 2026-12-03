import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { SharedPublication } from "../server/application/shared-publication.js";
import { nextPublication } from "../server/core/shared-conversations.js";
import type {
  SharedClaim,
  SharedTransition,
  SharedConversations,
} from "../server/contracts/shared-conversations.js";
import {
  DataFailure,
  type RemoteData,
} from "../server/contracts/remote-data.js";
import { McpData } from "../server/modules/mcp-connections/data/client.js";
const status = {
  enabled: true,
  remoteId: null,
  published: 0,
  lastPublishedAt: null,
  error: null,
};
function fixture(
  method: SharedClaim["job"]["method"] = "conversations_turn_finish",
) {
  const claim: SharedClaim = {
    sessionId: randomUUID(),
    accountId: randomUUID(),
    token: randomUUID(),
    job: {
      id: randomUUID(),
      method,
      args: { conversationId: randomUUID(), operationId: randomUUID() },
      answer: "Réponse visible",
      expectedSequence: 2,
    },
  };
  const transitions: SharedTransition[] = [],
    failures: string[] = [];
  const store: SharedConversations = {
    read: async () => status,
    configure: async () => status,
    claim: async () => claim,
    advance: async (_c, t) => {
      transitions.push(t);
    },
    failed: async (_c, code) => {
      failures.push(code);
    },
  };
  return { claim, store, transitions, failures };
}
test("Publication: lost reply preserves the exact request, definitive lease expiry renews only the turn", async () => {
  const f = fixture();
  let lose = true;
  const calls: object[] = [];
  const data: RemoteData = {
    status: async () => ({ services: [] }),
    call: async (_method, args) => {
      calls.push(structuredClone(args));
      if (lose) throw new DataFailure("DATA_OUTCOME_UNKNOWN");
      return { message: { sequence: 2 } };
    },
  };
  const app = new SharedPublication(f.store, async () => data);
  await app.once();
  assert.equal(f.transitions.length, 0);
  assert.deepEqual(f.failures, ["DATA_OUTCOME_UNKNOWN"]);
  lose = false;
  await app.once();
  assert.deepEqual(calls[0], calls[1]);
  assert.deepEqual(f.transitions, [{ kind: "published", sequence: 2 }]);
  const g = fixture();
  const expired = new SharedPublication(g.store, async () => ({
    status: data.status,
    call: async () => {
      throw new DataFailure("DATA_LEASE_EXPIRED");
    },
  }));
  await expired.once();
  assert.equal(g.transitions[0]?.kind, "stage");
  const next = g.transitions[0] as Extract<SharedTransition, { kind: "stage" }>;
  assert.equal(next.method, "conversations_turn_start");
  assert.equal(next.args.conversationId, g.claim.job.args.conversationId);
  assert.notEqual(next.args.operationId, g.claim.job.args.operationId);
  assert.equal(g.failures.length, 0);
});
test("Publication: wrong/missing account cannot emit; changed sequence blocks without overwriting", async () => {
  const f = fixture();
  let requested = "";
  await new SharedPublication(f.store, async (id) => {
    requested = id;
    return null;
  }).once();
  assert.equal(requested, f.claim.accountId);
  assert.deepEqual(f.failures, ["DATA_CONNECTION_REQUIRED"]);
  assert.throws(
    () => nextPublication(f.claim, { message: { sequence: 3 } }, randomUUID()),
    /REMOTE_CHANGED/,
  );
  const g = fixture("conversations_append");
  await new SharedPublication(g.store, async () => ({
    status: async () => ({ services: [] }),
    call: async () => ({ sequence: 4 }),
  })).once();
  assert.deepEqual(g.failures, ["REMOTE_CHANGED"]);
  assert.equal(g.transitions.length, 0);
});
test("Conversations MCP: SDK sends fixed operations to dedicated service; lease and archive errors are explicit", async () => {
  let mode = "ok",
    calls = 0;
  const urls: string[] = [];
  const client = new McpData(
    (name) =>
      name === "conversations"
        ? {
            url: "https://mcps.natio.re/conversations",
            token: "nmc_" + "a".repeat(43),
          }
        : null,
    undefined,
    async (input, init) => {
      urls.push(String(input));
      const m = JSON.parse(String(init?.body));
      if (m.id === undefined) return new Response(null, { status: 202 });
      let result: unknown = {
        protocolVersion: "2025-11-25",
        serverInfo: { name: "fixture", version: "1" },
        capabilities: { tools: {} },
      };
      if (m.method === "tools/call") {
        calls++;
        if (mode === "lost") throw Error("lost");
        result =
          mode === "ok"
            ? { content: [], structuredContent: { id: randomUUID() } }
            : {
                isError: true,
                content: [],
                structuredContent: { error: { code: mode } },
              };
      }
      return new Response(
        JSON.stringify({ jsonrpc: "2.0", id: m.id, result }),
        { headers: { "Content-Type": "application/json" } },
      );
    },
  );
  await client.call("conversations_create", {
    title: "fixture",
    operationId: randomUUID(),
  });
  assert(urls.every((u) => u === "https://mcps.natio.re/conversations"));
  for (const [remote, local] of [
    ["LEASE_EXPIRED", "DATA_LEASE_EXPIRED"],
    ["ARCHIVED", "DATA_ARCHIVED"],
    ["lost", "DATA_OUTCOME_UNKNOWN"],
  ]) {
    mode = remote!;
    await assert.rejects(
      () => client.call("conversations_turn_finish", {}),
      (e) => e instanceof DataFailure && e.code === local,
    );
  }
  assert.equal(calls, 4);
});

test("Publication gateway derives owner, rejects spoofed consent/account and requires the Conversations grant", async () => {
  const { BrowserAuth } =
    await import("../server/interfaces/http/browser-auth.js");
  const { buildBrowser } = await import("../server/interfaces/http/browser.js");
  const { mkdtemp, rm } = await import("node:fs/promises"),
    os = await import("node:os"),
    path = await import("node:path"),
    http = await import("node:http");
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-publication-web-")),
    auth = new BrowserAuth(folder);
  await auth.init();
  const owner = { id: randomUUID(), email: "fixture@example.test" },
    cookie = auth.cookie(await auth.issue(owner.id));
  let authorized = false;
  const seen: { url: string; body: Record<string, unknown> | null }[] = [];
  const server = http.createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    seen.push({ url: req.url!, body: raw ? JSON.parse(raw) : null });
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(status));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const address = server.address();
  assert(address && typeof address !== "string");
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    apiOrigin: "http://127.0.0.1:" + address.port,
    apiToken: "synthetic",
    accounts: {
      state: () => ({
        required: true,
        configured: true,
        server: "https://mcps.natio.re",
        account: owner,
        services: authorized ? ["conversations"] : [],
      }),
      connect: async () => ({ status: "unavailable" }),
      cancel: () => {},
      start: async () => {
        throw Error();
      },
      poll: async () => ({ status: "expired" }),
    },
  });
  const url = "/ui/sessions/" + randomUUID() + "/shared",
    headers = { cookie, origin: "https://nora.test" };
  try {
    assert.equal(
      (await app.inject({ method: "GET", url: "/ui/conversations/sync" }))
        .statusCode,
      401,
    );
    assert.equal(
      (
        await app.inject({
          method: "GET",
          url: "/ui/conversations/sync?accountId=" + randomUUID(),
          headers,
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await app.inject({
          method: "GET",
          url: "/ui/conversations/sync",
          headers,
        })
      ).statusCode,
      200,
    );
    assert.equal(
      seen.at(-1)!.url,
      "/v1/conversations/sync?accountId=" + owner.id,
    );
    seen.length = 0;

    assert.equal((await app.inject({ url })).statusCode, 401);
    const read = await app.inject({ url, headers });
    assert.equal(read.json().authorized, false);
    assert(seen.at(-1)?.url.includes(owner.id));
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url,
          headers,
          payload: { enabled: true, consent: false },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url,
          headers,
          payload: { enabled: true, consent: true, accountId: randomUUID() },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url,
          headers,
          payload: { enabled: true, consent: true },
        })
      ).statusCode,
      412,
    );
    authorized = true;
    const enabled = await app.inject({
      method: "POST",
      url,
      headers,
      payload: { enabled: true, consent: true },
    });
    assert.equal(enabled.json().authorized, true);
    const paused = await app.inject({
      method: "POST",
      url,
      headers,
      payload: { enabled: false, consent: false },
    });
    assert.equal(paused.json().authorized, true);

    assert.equal(
      (
        await app.inject({
          method: "POST",
          url,
          headers,
          payload: { enabled: true, consent: true },
        })
      ).statusCode,
      200,
    );
    assert.deepEqual(seen.at(-1)?.body, {
      enabled: true,
      consent: true,
      accountId: owner.id,
    });
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url,
          headers: { cookie, origin: "https://evil.invalid" },
          payload: { enabled: false, consent: false },
        })
      ).statusCode,
      403,
    );
  } finally {
    await app.close();
    await new Promise<void>((r) => server.close(() => r()));
    await rm(folder, { recursive: true, force: true });
  }
});

test("Oversized publication stops before sending without truncating the saved request", async () => {
  const f = fixture();
  f.claim.job.args.content = "x".repeat(3500001);
  let calls = 0;
  await new SharedPublication(f.store, async () => ({
    status: async () => ({ services: [] }),
    call: async () => {
      calls++;
      return {};
    },
  })).once();
  assert.equal(calls, 0);
  assert.deepEqual(f.failures, ["DATA_INVALID"]);
  assert.equal((f.claim.job.args.content as string).length, 3500001);
});
