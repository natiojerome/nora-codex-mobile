import test from "node:test";
import assert from "node:assert/strict";
import {
  assembleContext,
  contextBudget,
  contextTokens,
} from "../server/core/conversation-context.js";
import {
  contextSaveInput,
  contextTools,
} from "../server/application/conversation-context.js";
import type {
  ContextArchive,
  ContextEntry,
  ContextSummary,
} from "../server/contracts/conversation-context.js";
const entries: ContextEntry[] = Array.from({ length: 180 }, (_, i) => ({
  ref: "mission:" + i,
  status: "succeeded",
  user: "Request " + i,
  assistant: "Result " + i,
}));
test("Portable context has no 32 exchange ceiling and preserves references beyond 100 missions", () => {
  const result = assembleContext(entries, 180, null, contextBudget(200000, ""));
  assert.equal(result.exchanges.length, 180);
  assert.equal(result.truncated, false);
  assert.equal(result.archive?.summaryMissing, true);
  assert.equal(result.exchanges.at(-1)?.ref, "mission:0");
});
test("Model budget changes selection; oversized Unicode message remains addressable, not silently discarded", () => {
  const small = assembleContext(entries, 180, null, contextBudget(12000, ""));
  const large = assembleContext(entries, 180, null, contextBudget(200000, ""));
  assert(small.exchanges.length < large.exchanges.length);
  assert.equal(small.archive?.omitted, true);
  const huge = assembleContext(
    [
      {
        ref: "mission:huge",
        status: "failed",
        user: "é🐍".repeat(100000),
        assistant: "",
      },
    ],
    1,
    null,
    contextBudget(16000, ""),
  );
  assert.equal(huge.exchanges.length, 1);
  assert.equal(huge.exchanges[0]?.excerpted, true);
  assert.equal(huge.exchanges[0]?.status, "failed");
  assert(contextTokens(JSON.stringify(huge)) <= huge.budget!.historyTokens);
  assert.equal(contextBudget(null, "").assumed, true);
  assert.throws(() => contextBudget(1000, "long instructions"));
  assert.throws(() => contextBudget(32000, "x".repeat(32000)));
});
test("A summary never disappears silently to fit a smaller model; malformed and unsourced notes rejected", () => {
  const content = {
    format: 1 as const,
    objective: [],
    decisions: [
      {
        text: "x".repeat(20000),
        sources: [{ ref: "mission:1", quote: "yes" }],
      },
    ],
    constraints: [],
    completed: [],
    pending: [],
  };
  const summary: ContextSummary = { revision: 1, missionId: "source", content };
  assert.throws(() =>
    assembleContext([], 0, summary, contextBudget(12000, "")),
  );
  assert.throws(() => contextSaveInput.parse({ expectedRevision: 0, content }));
  assert.throws(() =>
    contextSaveInput.parse({
      expectedRevision: 0,
      content: { ...content, decisions: [{ text: "fact", sources: [] }] },
    }),
  );
  assert.throws(() =>
    contextSaveInput.parse({
      expectedRevision: 0,
      content: { ...content, decisions: [] },
      sessionId: "other",
    }),
  );
});
test("Archive tools pass only bounded, validated identifiers, pagination and prior summary revisions", async () => {
  const calls: unknown[] = [];
  const archive = {
    page: async (...a: unknown[]) => {
      calls.push(a);
      return { items: [], total: 0, next: null };
    },
    read: async (...a: unknown[]) => {
      calls.push(a);
      return { text: "data" };
    },
    summary: async (r?: number) => {
      calls.push(r);
      return null;
    },
  } as unknown as ContextArchive;
  const tools = contextTools(archive);
  await tools[0]!.call({
    query: "old decision",
    before: "mission:cursor",
    artifacts: true,
  });
  await tools[1]!.call({ ref: "artifact:ref", offset: 12000 });
  await tools[2]!.call({ revision: 2 });
  assert.deepEqual(calls, [
    ["old decision", "mission:cursor", true],
    ["artifact:ref", 12000],
    2,
  ]);
  await assert.rejects(() => tools[1]!.call({ ref: "x", offset: -1 }));
  await assert.rejects(() => tools[0]!.call({ sessionId: "other" }));
});
