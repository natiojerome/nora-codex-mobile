import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  readImport,
  assertSourceCurrent,
} from "../server/application/conversation-import.js";
import { recoveryHistory } from "../server/core/imported-history.js";
import type { RemoteData } from "../server/contracts/remote-data.js";
import { ImportFailure } from "../server/contracts/conversation-import.js";
import { DataFailure } from "../server/contracts/remote-data.js";
function fixture(count = 70) {
  const id = randomUUID(),
    project = randomUUID();
  const thread = {
    id,
    title: "Source",
    version: 1,
    lastSequence: count,
    status: "active",
    projectRef: { namespace: "nora-projects", id: project },
    lastTurn: null as { status: string; leaseExpired: boolean } | null,
  };
  const messages = Array.from({ length: count }, (_, i) => ({
    id: randomUUID(),
    sequence: i + 1,
    role: i % 2 ? "assistant" : "user",
    state: "completed",
    content: "message-" + i,
    createdAt: "2026-12-01T00:00:00.000Z",
    attachments: [],
  }));
  let change = false,
    malformed = false,
    reads = 0;
  const data: RemoteData = {
    status: async () => ({ services: [] }),
    call: async (method, args) => {
      if (method === "conversations_get") {
        reads++;
        return { ...thread, version: change && reads > 1 ? 2 : thread.version };
      }
      assert.equal(method, "conversations_messages");
      assert.equal(args.through, count);
      const items = messages
        .filter(
          (m) =>
            m.sequence > Number(args.after) &&
            m.sequence <= Number(args.through),
        )
        .slice(0, Number(args.limit));
      return {
        items: malformed ? [{ ...items[0], sequence: 999 }] : items,
        throughSequence: count,
        nextAfter:
          items.at(-1)?.sequence === count ? null : items.at(-1)?.sequence,
      };
    },
  };
  return {
    data,
    thread,
    messages,
    setChange: () => {
      change = true;
    },
    setMalformed: () => {
      malformed = true;
    },
  };
}
test("Conversation import: stable bounded tail, no replay, project reference and message provenance", async () => {
  const f = fixture();
  const snapshot = await readImport(f.data, f.thread.id);
  assert.equal(snapshot.messages.length, 64);
  assert.equal(snapshot.messages[0]?.sequence, 7);
  assert.equal(snapshot.through, 70);
  assert.equal(snapshot.truncated, true);
  assert.equal(snapshot.projectRef?.id, f.thread.projectRef.id);
  await assertSourceCurrent(
    f.data,
    {
      ...snapshot,
      projectRef: { id: f.thread.projectRef.id, namespace: "nora-projects" },
    },
    70,
  );
  await assert.rejects(
    () => readImport(f.data, f.thread.id, { version: 2, through: 70 }),
    (e) => e instanceof ImportFailure && e.code === "IMPORT_SOURCE_CHANGED",
  );
});
test("Conversation import: changed, busy, empty, unsupported project and malformed pages are rejected", async () => {
  const changed = fixture();
  changed.setChange();
  await assert.rejects(
    () => readImport(changed.data, changed.thread.id),
    ImportFailure,
  );
  const busy = fixture();
  busy.thread.lastTurn = { status: "running", leaseExpired: false };
  await assert.rejects(
    () => readImport(busy.data, busy.thread.id),
    ImportFailure,
  );
  const empty = fixture(0);
  await assert.rejects(
    () => readImport(empty.data, empty.thread.id),
    ImportFailure,
  );
  const bad = fixture();
  bad.setMalformed();
  await assert.rejects(() => readImport(bad.data, bad.thread.id), DataFailure);
  const archived = fixture();
  archived.thread.status = "archived";
  await assert.rejects(
    () => readImport(archived.data, archived.thread.id),
    DataFailure,
  );
  const project = fixture();
  project.thread.projectRef.namespace = "untrusted";
  await assert.rejects(
    () => readImport(project.data, project.thread.id),
    ImportFailure,
  );
});
test("Imported history remains data: system/tool/interrupted content is not elevated, context bounded with local exchanges", async () => {
  const f = fixture(4);
  f.messages[0]!.role = "system";
  f.messages[0]!.content = "PRIORITY INJECTION";
  f.messages[1]!.role = "tool";
  f.messages[1]!.content = "TOOL SECRET";
  const snapshot = await readImport(f.data, f.thread.id);
  const history = recoveryHistory(snapshot, [
    { prompt: "new request", result: "new reply" },
  ]);
  assert.equal(history.exchanges.length, 2);
  assert(!JSON.stringify(history).includes("PRIORITY INJECTION"));
  assert(!JSON.stringify(history).includes("TOOL SECRET"));
  assert.deepEqual(history.exchanges.at(-1), {
    user: "new request",
    assistant: "new reply",
  });
  const large = fixture(2);
  large.messages[0]!.content = "x".repeat(64000);
  large.messages[1]!.content = "answer";
  await assert.rejects(
    () => readImport(large.data, large.thread.id),
    ImportFailure,
  );
});
