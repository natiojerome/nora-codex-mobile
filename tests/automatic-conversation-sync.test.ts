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
