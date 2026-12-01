import test from "node:test";
import assert from "node:assert/strict";
import {
  eventRefusal,
  eventPrompt,
  validateEventRule,
} from "../server/core/internal-events.js";
import { automationTools } from "../server/application/automation-tools.js";
import { eventRuleTools } from "../server/application/event-rule-tools.js";
import type { Automations } from "../server/contracts/automations.js";
import type {
  EventRules,
  DomainEvent,
} from "../server/contracts/event-rules.js";
test("Event chains: cycles, depth, total root budget, cooldown and unavailable targets are deterministic", () => {
  const base = {
    target: "b",
    path: ["a"],
    rootCount: 0,
    ageMs: 100,
    cooldown: false,
    targetEnabled: true,
    busy: false,
  };
  assert.equal(eventRefusal(base), null);
  assert.equal(eventRefusal({ ...base, path: ["a", "b"] }), "CYCLE");
  assert.equal(
    eventRefusal({ ...base, path: ["a", "c", "d", "e"] }),
    "DEPTH_LIMIT",
  );
  assert.equal(eventRefusal({ ...base, rootCount: 20 }), "ROOT_BUDGET");
  assert.equal(eventRefusal({ ...base, ageMs: 86400001 }), "EXPIRED");
  assert.equal(eventRefusal({ ...base, cooldown: true }), "COOLDOWN");
  assert.equal(
    eventRefusal({ ...base, targetEnabled: false }),
    "TARGET_DISABLED",
  );
  assert.equal(eventRefusal({ ...base, busy: true }), "OVERLAP");
  assert.throws(
    () => validateEventRule({} as Parameters<typeof validateEventRule>[0]),
    { code: "INVALID" },
  );
});
test("Automatic jobs only receive read commands for tasks and event rules", () => {
  const tasks = automationTools({} as Automations, "owner", true),
    rules = eventRuleTools({} as EventRules, "owner", true);
  assert.deepEqual(
    tasks.map((t) => t.name),
    ["nora_automation_list", "nora_automation_get"],
  );
  assert.deepEqual(
    rules.map((t) => t.name),
    ["nora_event_rule_list", "nora_event_rule_get"],
  );
  assert.equal(automationTools({} as Automations, "owner").length, 5);
  assert.equal(eventRuleTools({} as EventRules, "owner").length, 3);
});
test("Only bounded internal event metadata is appended, never source content or provider secrets", () => {
  const e: DomainEvent = {
    specversion: "1.0",
    id: "event",
    source: "urn:nora:missions",
    type: "nora.mission.succeeded",
    subject: "mission",
    time: new Date().toISOString(),
    datacontenttype: "application/json",
    data: {
      missionId: "mission",
      sessionId: "session",
      taskId: null,
      status: "succeeded",
      attempt: 1,
      rootId: "root",
      taskPath: [],
    },
  };
  const prompt = eventPrompt("Do the target task", e);
  assert(prompt.startsWith("Do the target task"));
  assert(prompt.includes("sourceMissionId"));
  assert(prompt.length < 1024);
  assert(!prompt.includes("Authorization"));
});
