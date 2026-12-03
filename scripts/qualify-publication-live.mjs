// Real MCP + deployed publisher, isolated PostgreSQL only. No model or native engine.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Pool } from "pg";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { DeviceAccount } from "../dist/server/modules/accounts/device-account.js";
import { McpData } from "../dist/server/modules/mcp-connections/data/client.js";
import { SharedPublication } from "../dist/server/application/shared-publication.js";
import { PostgresSharedConversations } from "../dist/server/modules/storage/postgres/shared-conversations.js";
import {
  migrate,
  provisionRuntimeRole,
} from "../dist/server/modules/storage/postgres/migrate.js";
import { createStore } from "../dist/server/modules/storage/postgres/store.js";
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const input = JSON.parse(raw);
raw = "";
const { fixture, createArgs } = input,
  { id, title } = fixture;
let remoteId = fixture.remoteId;
const cleanupOnly = input.cleanupOnly === true;
assert.match(id, /^[a-f0-9-]{36}$/);
if (remoteId) assert.match(remoteId, /^[a-f0-9-]{36}$/);
else assert(cleanupOnly);
assert.equal(title, "QA publication Nora " + id);
assert.equal(createArgs.title, title);
const url = cleanupOnly ? null : new URL(input.databaseUrl);
if (url) {
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/nora_test");
}
const account = new DeviceAccount("/var/lib/nora/web/account");
await account.init();
const credential = account.credential("conversations"),
  owner = account.state().account.id;
assert(credential);
assert.equal(credential.url, "https://mcps.natio.re/conversations");
const report = {
  at: new Date().toISOString(),
  passed: false,
  realMcp: true,
  isolatedDatabase: true,
  modelCalls: 0,
  existingUserDataModified: false,
  fixture: { id, title, remoteId },
  checks: {},
  droppedResponses: [],
  phase: "setup",
};
const admin = url
  ? new Pool({ connectionString: url.toString(), max: 2 })
  : null;
let pool;
let dropUser = true,
  dropFinish = true;
const transport = async (resource, init) => {
  const rpc = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  if (rpc?.method === "tools/call") {
    const args = rpc.params.arguments;
    if (rpc.params.name === "conversations_create")
      assert.deepEqual(args, createArgs);
    else if (args.conversationId) assert.equal(args.conversationId, remoteId);
    else if (args.id) assert.equal(args.id, remoteId);
  }
  const response = await fetch(resource, init);
  if (rpc?.method === "tools/call" && response.ok) {
    const name = rpc.params.name;
    const shouldDrop =
      (name === "conversations_append" && dropUser) ||
      (name === "conversations_turn_finish" && dropFinish);
    if (shouldDrop) {
      const body = await response.clone().json();
      if (!body.result?.isError) {
        if (name === "conversations_append") dropUser = false;
        else dropFinish = false;
        report.droppedResponses.push(name);
        throw Error("Synthetic reply lost after commit");
      }
    }
  }
  return response;
};
const data = new McpData(
  (name) => (name === "conversations" ? credential : null),
  undefined,
  transport,
);
let shared, publication;
function attach() {
  shared = new PostgresSharedConversations(pool);
  publication = new SharedPublication(shared, async (accountId) =>
    accountId === owner ? data : null,
  );
}
async function due() {
  await admin.query(
    "UPDATE nora_runtime.shared_conversations SET next_at=now() WHERE session_id=$1",
    [id],
  );
}
async function step() {
  await due();
  assert.equal(await publication.once(), true);
  return shared.read(id, owner);
}
async function seed(n) {
  const store = createStore(pool, 1);
  const m = await store.submit(randomUUID(), randomUUID(), {
    workspace: "demo",
    sessionId: id,
    prompt: "QA private composed prompt must not be published · " + id,
    displayPrompt: "QA question " + n + " · " + id,
    policy: "read-only",
    maxAttempts: 1,
  });
  const c = await store.claim("synthetic-no-model", 1, 30);
  assert(c);
  assert.equal(c.mission.id, m.id);
  await store.finish(c, {
    status: "succeeded",
    result: "QA réponse " + n + " · " + id,
  });
}
async function pending() {
  return (
    await admin.query(
      "SELECT * FROM nora_runtime.shared_outbox WHERE session_id=$1 AND NOT done",
      [id],
    )
  ).rows[0];
}
async function inspectMessages() {
  return data.call("conversations_messages", {
    conversationId: remoteId,
    limit: 100,
  });
}
async function archive() {
  const thread = await data.call("conversations_get", { id: remoteId });
  assert.equal(thread.title, title);
  const messages = await inspectMessages();
  assert(
    messages.items.every(
      (m) => m.content.startsWith("QA ") && m.content.endsWith(" · " + id),
    ),
  );
  if (thread.lastTurn?.status === "running" && !thread.lastTurn.leaseExpired) {
    await data.call("conversations_turn_finish", {
      conversationId: remoteId,
      turnId: thread.lastTurn.id,
      status: "cancelled",
      operationId: randomUUID(),
    });
  }
  const current = await data.call("conversations_get", { id: remoteId });
  if (current.status !== "archived") {
    const client = new Client(
      { name: "nora-publication-qa-cleanup", version: "1" },
      { capabilities: {} },
    );
    client.onerror = () => {};
    try {
      await client.connect(
        new StreamableHTTPClientTransport(new URL(credential.url), {
          requestInit: {
            headers: { Authorization: "Bearer " + credential.token },
            redirect: "error",
          },
        }),
      );
      const result = await client.callTool(
        {
          name: "conversations_update",
          arguments: {
            id: remoteId,
            expectedVersion: current.version,
            status: "archived",
            operationId: randomUUID(),
          },
        },
        { timeout: 20000 },
      );
      assert(!result.isError);
    } finally {
      await client.close().catch(() => {});
    }
  }
  assert.equal(
    (await data.call("conversations_get", { id: remoteId })).status,
    "archived",
  );
  report.remoteFixtureArchived = true;
}
try {
  if (!remoteId) {
    remoteId = (await data.call("conversations_create", createArgs)).id;
    assert.match(remoteId, /^[a-f0-9-]{36}$/);
    report.fixture.remoteId = remoteId;
  }
  if (!cleanupOnly) {
    await migrate(admin);
    const password = randomUUID();
    await provisionRuntimeRole(admin, password);
    const runtimeUrl = new URL(url);
    runtimeUrl.username = "nora_app";
    runtimeUrl.password = password;
    input.databaseUrl = "";
    pool = new Pool({ connectionString: runtimeUrl.toString(), max: 2 });
    attach();
    await createStore(pool, 1).createSession(id, "demo");
    await shared.configure(id, owner, true);
    const initial = await shared.claim();
    assert(initial);
    await admin.query(
      "UPDATE nora_runtime.shared_outbox SET args=$2 WHERE id=$1",
      [initial.job.id, JSON.stringify(createArgs)],
    );
    await shared.failed(initial, "DATA_OUTCOME_UNKNOWN");
    report.phase = "create-receipt";
    await step();
    assert.equal((await shared.read(id, owner)).remoteId, remoteId);
    assert.equal(
      (await data.call("conversations_get", { id: remoteId })).lastSequence,
      0,
    );
    report.checks.deployedCreateReceiptReplaysSameRemoteId = true;
    report.phase = "lost-user";
    await seed(1);
    let status = await step();
    assert.equal(status.error, "DATA_OUTCOME_UNKNOWN");
    const argsBefore = (await pending()).args;
    await pool.end();
    pool = new Pool({ connectionString: runtimeUrl.toString(), max: 2 });
    attach();
    assert.deepEqual((await pending()).args, argsBefore);
    status = await step();
    assert.equal(status.error, null);
    assert.equal((await inspectMessages()).items.length, 1);
    report.checks.committedUserReplyLostAndPoolRestartWithoutDuplicate = true;
    await step();
    report.phase = "lost-finish";
    status = await step();
    assert.equal(status.error, "DATA_OUTCOME_UNKNOWN");
    assert.equal((await inspectMessages()).items.length, 2);
    await step();
    assert.equal((await shared.read(id, owner)).published, 1);
    assert.equal((await inspectMessages()).items.length, 2);
    report.checks.committedFinishReplyLostWithoutDuplicate = true;
    report.phase = "expired-turn";
    await seed(2);
    await step();
    let job = await pending();
    assert.equal(job.method, "conversations_turn_start");
    await admin.query(
      "UPDATE nora_runtime.shared_outbox SET args=jsonb_set(args,'{leaseSeconds}','1'::jsonb) WHERE id=$1",
      [job.id],
    );
    await step();
    job = await pending();
    const expiredFinishId = job.args.operationId;
    await delay(1800);
    await step();
    assert.equal((await pending()).method, "conversations_turn_start");
    await step();
    assert.notEqual((await pending()).args.operationId, expiredFinishId);
    await step();
    assert.equal((await shared.read(id, owner)).published, 2);
    assert.equal((await inspectMessages()).items.length, 4);
    report.checks.realExpiredLeaseReplacedWithoutRepeatingUser = true;
    report.phase = "stable-pagination";
    const first = await data.call("conversations_messages", {
      conversationId: remoteId,
      limit: 1,
    });
    assert.equal(first.items.length, 1);
    assert.equal(first.throughSequence, 4);
    await data.call("conversations_append", {
      conversationId: remoteId,
      operationId: randomUUID(),
      message: {
        role: "user",
        content: "QA autre client · " + id,
        state: "completed",
        attachments: [],
      },
    });
    const snapshot = [...first.items];
    let after = first.nextAfter;
    while (after !== null) {
      const page = await data.call("conversations_messages", {
        conversationId: remoteId,
        limit: 1,
        after,
        through: first.throughSequence,
      });
      snapshot.push(...page.items);
      after = page.nextAfter;
    }
    assert.deepEqual(
      snapshot.map((m) => m.sequence),
      [1, 2, 3, 4],
    );
    report.checks.fixedPrefixPaginationExcludesConcurrentAppend = true;
    report.phase = "foreign-change";
    await seed(3);
    status = await step();
    assert.equal(status.error, "REMOTE_CHANGED");
    assert.equal(status.published, 2);
    assert.equal(await publication.once(), false);
    const messages = await inspectMessages();
    assert.equal(messages.items.length, 6);
    assert(!messages.items.some((m) => m.content.includes("private composed")));
    assert(!messages.items.some((m) => m.content === "QA réponse 3 · " + id));
    assert.deepEqual(
      messages.items.map((m) => m.sequence),
      [1, 2, 3, 4, 5, 6],
    );
    report.expectedMessages = 6;
    report.checks.realForeignAppendStopsBeforeAssistantAndPreservesMessages = true;
  }
  report.passed = true;
  report.phase = cleanupOnly ? "cleanup-only" : "complete";
} catch (e) {
  report.failurePhase = report.phase;
  report.failureLine = Number(
    /\[eval\d+\]:(\d+)/.exec(e?.stack ?? "")?.[1] ?? 0,
  );
  report.failureCode =
    typeof e?.code === "string" && /^[A-Z0-9_]{1,40}$/.test(e.code)
      ? e.code
      : "CHECK_FAILED";
  process.exitCode = 1;
} finally {
  dropUser = false;
  dropFinish = false;
  try {
    await archive();
  } catch {
    report.remoteFixtureArchived = false;
    report.passed = false;
    process.exitCode = 1;
  }
  await pool?.end().catch(() => {});
  await admin?.end();
  console.log(JSON.stringify(report));
}
