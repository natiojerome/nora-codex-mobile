import test from "node:test";
import assert from "node:assert/strict";
import {
  hasUnknownExternalActions,
  mayContinue,
} from "../server/core/continuation.js";
test("Continuation is distinct from replay and only unknown external tools block", () => {
  const m = { id: "one", policy: "yolo" as const, maxAttempts: 3 };
  assert.equal(
    mayContinue(m, 1, { threadId: "native", turnId: null, missionId: "one" }),
    true,
  );
  assert.equal(
    mayContinue(m, 3, { threadId: "native", turnId: null, missionId: "one" }),
    false,
  );
  assert.equal(
    mayContinue(m, 1, { threadId: "other", turnId: null, missionId: "two" }),
    false,
  );
  const start = {
    kind: "engine.toolStarted",
    data: { name: "nora_tool_execute", callId: "a", externalEffects: true },
  };
  const end = { kind: "engine.toolCompleted", data: { ...start.data } };
  assert.equal(hasUnknownExternalActions([start]), true);
  assert.equal(hasUnknownExternalActions([start, end]), false);
  assert.equal(
    hasUnknownExternalActions([
      start,
      { ...end, data: { ...end.data, callId: "b" } },
    ]),
    true,
  );
  assert.equal(
    hasUnknownExternalActions([
      {
        kind: "engine.toolStarted",
        data: { name: "nora_tool_read", externalEffects: false },
      },
    ]),
    false,
  );
  assert.equal(
    hasUnknownExternalActions([
      { kind: "engine.toolOutcomeUnknown", data: {} },
    ]),
    true,
  );
  assert.equal(
    hasUnknownExternalActions([
      { kind: "engine.toolStarted", data: { name: "nora_tool_execute" } },
    ]),
    true,
  );
});
