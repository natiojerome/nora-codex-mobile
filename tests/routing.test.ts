import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeQuotas,
  selectAgentEngine,
  classifyProviderError,
} from "../server/core/routing.js";
import type { ModelChoice } from "../server/contracts/engine-setup.js";
const parent = {
  provider: "chatgpt" as const,
  model: "fixture",
  effort: "low",
};
const free: ModelChoice = {
  id: "fixture-free",
  name: "Free",
  source: "provider",
  isDefault: false,
  isFree: true,
  efforts: [],
  defaultEffort: null,
  pricing: { input: 0, output: 0 },
  tools: true,
  contextWindow: 128000,
};
const limits = { allowPaidRouting: false, apiAttemptsPerDay: null };
test("Quotas normalize real window durations and distinguish model limits without inventing a missing window", () => {
  const q = normalizeQuotas("chatgpt", {
    rateLimitsByLimitId: {
      codex: {
        secondary: {
          usedPercent: 33,
          windowDurationMins: 10080,
          resetsAt: 1796387407,
        },
      },
      model_a: {
        primary: { usedPercent: 10, windowDurationMins: 60, resetsAt: null },
      },
    },
  });
  assert.equal(q.limits.length, 2);
  assert.equal(q.limits[0]?.windows.length, 1);
  assert.equal(q.limits[0]?.windows[0]?.minutes, 10080);
  assert.equal(q.limits[0]?.windows[0]?.remainingPercent, 67);
  assert.equal(q.limits[1]?.windows[0]?.resetsAt, null);
  assert.equal(normalizeQuotas("openrouter", null).available, false);
  assert.equal(
    normalizeQuotas("chatgpt", {
      rateLimitsByLimitId: {},
      rateLimits: { secondary: { usedPercent: 20, windowDurationMins: 10080 } },
    }).limits[0]?.windows[0]?.remainingPercent,
    80,
  );
});
test("Free routing requires zero known prices, tool support and sufficient context; never falls back to a paid model", () => {
  const result = selectAgentEngine(
    { mode: "free" },
    parent,
    [free, { ...free, id: "costly", pricing: { input: 1, output: 1 } }],
    limits,
    64000,
  );
  assert.equal(result.engine.model, free.id);
  assert.equal(result.engine.provider, "openrouter");
  assert.equal(result.paidRoute, false);
  for (const m of [
    { ...free, isFree: false, pricing: null },
    { ...free, tools: null },
    { ...free, isFree: false },
    { ...free, contextWindow: 1000 },
  ])
    assert.throws(() =>
      selectAgentEngine({ mode: "free" }, parent, [m], limits, 64000),
    );
  assert.deepEqual(
    selectAgentEngine({ mode: "inherit" }, parent, [], limits, 64000).engine,
    parent,
  );
});
test("Paid routes require explicit authority and a positive finite attempt budget", () => {
  const route = {
    mode: "fixed" as const,
    engine: { provider: "openrouter" as const, model: "paid", effort: null },
  };
  const paid = {
    ...free,
    id: "paid",
    isFree: false,
    pricing: { input: 1, output: 2 },
  };
  assert.throws(() => selectAgentEngine(route, parent, [paid], limits, 0));
  assert.throws(() =>
    selectAgentEngine(
      route,
      parent,
      [paid],
      { allowPaidRouting: true, apiAttemptsPerDay: null },
      0,
    ),
  );
  assert.equal(
    selectAgentEngine(
      route,
      parent,
      [paid],
      { allowPaidRouting: true, apiAttemptsPerDay: 2 },
      0,
    ).paidRoute,
    true,
  );
  assert.equal(
    classifyProviderError({ codexErrorInfo: "usageLimitExceeded" })?.kind,
    "RATE_LIMITED",
  );
  assert.equal(classifyProviderError({ message: "text mentions 429" }), null);
});
