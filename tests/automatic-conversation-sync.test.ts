import { AutomaticProfileSync } from "../server/application/automatic-profile-sync.js";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { AutomaticConversationSync } from "../server/application/automatic-conversation-sync.js";
import { nextPublication } from "../server/core/shared-conversations.js";
import type { SharedClaim } from "../server/contracts/shared-conversations.js";
test("Automatic sync: connection backfill, periodic discovery, credential recovery and disconnect without browser", async () => {
  let now = 0,
    binding: { accountId: string; revision: string } | null = null,
    fail = false;
  const calls: { accountId: string; reconnect: boolean }[] = [];
  const loop = new AutomaticConversationSync(
    {
      enroll: async (accountId, reconnect) => {
        if (fail) throw Error("db unavailable");
        calls.push({ accountId, reconnect });
      },
      status: async () => ({
        automatic: true,
        conversations: 0,
        pending: 0,
        errors: 0,
        lastPublishedAt: null,
        bindings: [],
      }),
    },
    async () => binding,
    () => now,
  );
  assert.equal(await loop.once(), false);
  binding = { accountId: randomUUID(), revision: "first" };
  assert.equal(await loop.once(), true);
  assert.equal(calls[0]!.reconnect, true);
  assert.equal(await loop.once(), false);
  now = 10000;
  await loop.once();
  assert.equal(calls[1]!.reconnect, false);
  binding = { ...binding, revision: "renewed" };
  await loop.once();
  assert.equal(calls[2]!.reconnect, true);
  binding = null;
  await loop.once();
  assert.equal(calls.length, 3);
  binding = { accountId: randomUUID(), revision: "other" };
  fail = true;
  await assert.rejects(() => loop.once());
  fail = false;
  await loop.once();
  assert.equal(calls[3]!.accountId, binding.accountId);
});
test("Message outbox: user without assistant, versioned metadata and no overwrite of remote changes", () => {
  const id = randomUUID(),
    op = randomUUID();
  const claim: SharedClaim = {
    sessionId: randomUUID(),
    accountId: randomUUID(),
    token: randomUUID(),
    job: {
      id: randomUUID(),
      part: "user",
      method: "conversations_append",
      args: { conversationId: id },
      answer: null,
      expectedSequence: 1,
    },
  };
  assert.deepEqual(nextPublication(claim, { sequence: 1 }, op), {
    kind: "published",
    sequence: 1,
  });
  claim.job = {
    ...claim.job,
    part: "metadata",
    method: "conversations_get",
    args: { id },
    expectedSequence: 7,
    metadata: { title: "Renamed", projectRef: null },
  };
  assert.throws(
    () => nextPublication(claim, { id, version: 8, lastSequence: 8 }, op),
    /REMOTE_CHANGED/,
  );
  assert.throws(
    () =>
      nextPublication(
        claim,
        { id, version: 9, lastSequence: 7, status: "archived" },
        op,
      ),
    /REMOTE_ARCHIVED/,
  );
  const stage = nextPublication(claim, { id, version: 9, lastSequence: 7 }, op);
  assert.deepEqual(stage, {
    kind: "stage",
    method: "conversations_update",
    args: {
      id,
      expectedVersion: 9,
      operationId: op,
      title: "Renamed",
      projectRef: null,
    },
  });
  claim.job = { ...claim.job, method: "conversations_update", args: { id } };
  assert.deepEqual(nextPublication(claim, { id, title: "Renamed" }, op), {
    kind: "metadata",
    title: "Renamed",
    projectRef: null,
  });
});

test("Lifecycle: archive/restore CAS, idempotent status and refusal to archive a formerly empty remote with new messages", () => {
  const id = randomUUID(),
    op = randomUUID();
  const claim: SharedClaim = {
    sessionId: randomUUID(),
    accountId: randomUUID(),
    token: randomUUID(),
    job: {
      id: randomUUID(),
      part: "lifecycle",
      metadata: {
        title: "Draft",
        projectRef: null,
        status: "archived",
        emptyOnly: true,
      },
      method: "conversations_get",
      args: { id },
      answer: null,
      expectedSequence: 0,
    },
  };
  assert.throws(
    () =>
      nextPublication(
        claim,
        { id, version: 2, lastSequence: 1, status: "active" },
        op,
      ),
    /REMOTE_CHANGED/,
  );
  assert.deepEqual(
    nextPublication(
      claim,
      { id, version: 1, lastSequence: 0, status: "active" },
      op,
    ),
    {
      kind: "stage",
      method: "conversations_update",
      args: { id, expectedVersion: 1, status: "archived", operationId: op },
    },
  );
  assert.deepEqual(
    nextPublication(
      claim,
      { id, version: 2, lastSequence: 0, status: "archived" },
      op,
    ),
    { kind: "lifecycle", archived: true },
  );
});

test("Multiple profiles retain independent reconnect clocks and do not reset another account on disconnection", async () => {
  let time = 0,
    bindings = [
      { accountId: "A", revision: "one" },
      { accountId: "B", revision: "one" },
    ];
  const calls: { id: string; reconnect: boolean }[] = [];
  const store = {
    enroll: async (id: string, reconnect: boolean) => {
      calls.push({ id, reconnect });
    },
    status: async () => ({
      automatic: true as const,
      conversations: 0,
      pending: 0,
      errors: 0,
      lastPublishedAt: null,
      bindings: [],
    }),
  };
  const sync = new AutomaticProfileSync(
    store,
    async () => bindings,
    () => time,
  );
  await sync.once();
  await sync.once();
  assert.deepEqual(calls, [
    { id: "A", reconnect: true },
    { id: "B", reconnect: true },
  ]);
  time = 11000;
  await sync.once();
  assert.deepEqual(calls.slice(-2), [
    { id: "A", reconnect: false },
    { id: "B", reconnect: false },
  ]);
  bindings = bindings.slice(0, 1);
  await sync.once();
  assert.equal(calls.length, 4);
  bindings.push({ accountId: "B", revision: "two" });
  await sync.once();
  assert.deepEqual(calls.at(-1), { id: "B", reconnect: true });
  bindings[0] = { accountId: "A", revision: "changed" };
  await sync.once();
  assert.deepEqual(calls.at(-1), { id: "A", reconnect: true });
  assert.equal(calls.length, 6);
});

test("Profile synchronization: one failed enrollment does not starve other accounts", async () => {
  const calls: string[] = [];
  let failed = true;
  const sync = new AutomaticProfileSync(
    {
      enroll: async (id) => {
        calls.push(id);
        if (id === "A" && failed) throw Error("synthetic enrollment failure");
      },
      status: async () => {
        throw Error("not used");
      },
    },
    async () => [
      { accountId: "A", revision: "one" },
      { accountId: "B", revision: "two" },
    ],
    () => 0,
  );
  assert.deepEqual(await sync.once(), { changed: true, failed: 1 });
  assert.deepEqual(calls, ["A", "B"]);
  failed = false;
  assert.deepEqual(await sync.once(), { changed: true, failed: 0 });
  assert.deepEqual(calls, ["A", "B", "A"]);
});
