import type { Pool } from "pg";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
import { PostgresAutomations } from "../server/modules/storage/postgres/automations.js";
import { PostgresEventRules } from "../server/modules/storage/postgres/event-rules.js";
import { createStore } from "../server/modules/storage/postgres/store.js";
import { runAutomationCycle } from "../server/application/automation-cycle.js";
import { Missions } from "../server/application/missions.js";
import { Worker } from "../server/application/worker.js";
import { codexCapabilities } from "../server/modules/engines/codex/engine.js";
import { executeAutomationScript } from "../server/modules/automation-scripts/workspace-summary.js";
import type { AutomationDraft } from "../server/contracts/automations.js";
import type { EventRuleDraft } from "../server/contracts/event-rules.js";
import type { MissionSubmission } from "../server/contracts/mission.js";
import { buildApi } from "../server/interfaces/http/api.js";
export async function qualifyEvents(
  pool: Pool,
  admin: Pool,
  directory: string,
) {
  const owner = randomUUID(),
    other = randomUUID(),
    scope = new RequestProfile(),
    scoped = profilePool(pool, scope),
    store = createStore(scoped, 1),
    queue = createStore(pool, 1),
    tasks = new PostgresAutomations(scoped),
    clock = new PostgresAutomations(pool),
    rules = new PostgresEventRules(scoped),
    router = new PostgresEventRules(pool);
  const run = <T>(id: string, work: () => Promise<T>) =>
    new Promise<T>((resolve, reject) =>
      scope.run(id, () => void work().then(resolve, reject)),
    );
  const engine = {
    provider: "chatgpt" as const,
    model: "synthetic",
    effort: null,
  };
  const service = new Missions(
    store,
    { resolve: async () => directory },
    { maxAttempts: 3, allowWorkspaceWrite: false },
    codexCapabilities,
  );
  const submit = (account: string, key: string, input: MissionSubmission) =>
    run(account, () => service.submit(key, input));
  let modelCalls = 0;
  const worker = new Worker(
    queue,
    {
      capabilities: codexCapabilities,
      execute: async (input) => {
        if (input.mission.scriptId) return executeAutomationScript(input);
        modelCalls++;
        return "not allowed";
      },
    },
    { resolve: async () => directory },
    {
      capacity: 1,
      leaseSeconds: 60,
      heartbeatMs: 1000,
      missionTimeoutMs: 5000,
    },
  );
  const createTask = async (name: string) => {
    const sessionId = randomUUID(),
      id = randomUUID();
    await run(owner, () => store.createSession(sessionId, "one", engine));
    const definition: AutomationDraft = {
      name,
      prompt: "Synthetic target only; no file content.",
      sessionId,
      schedule: null,
      action: { kind: "script", scriptId: "workspace-summary" },
      active: true,
      archived: false,
      notify: false,
    };
    await run(owner, () => tasks.put(owner, id, 0, definition));
    return { id, sessionId, definition };
  };
  const a = await createTask("Source A"),
    b = await createTask("Target B");
  const ab = randomUUID(),
    ba = randomUUID();
  const rule = (
    source: EventRuleDraft["source"],
    target: string,
    status: EventRuleDraft["status"] = "succeeded",
  ): EventRuleDraft => ({
    name: "Synthetic event rule",
    source,
    status,
    targetTaskId: target,
    cooldownSeconds: 60,
    active: true,
    archived: false,
  });
  await run(owner, () =>
    rules.put(owner, ab, 0, rule({ kind: "task", id: a.id }, b.id)),
  );
  await run(owner, () =>
    rules.put(owner, ba, 0, rule({ kind: "task", id: b.id }, a.id)),
  );
  await assert.rejects(
    run(owner, () =>
      rules.put(owner, randomUUID(), 0, rule({ kind: "task", id: a.id }, a.id)),
    ),
    { code: "INVALID" },
  );
  assert.deepEqual(await run(other, () => rules.list(other)), []);
  await assert.rejects(
    run(other, () => rules.get(other, ab)),
    { code: "NOT_FOUND" },
  );
  await assert.rejects(
    run(other, () =>
      rules.put(other, randomUUID(), 0, rule({ kind: "task", id: a.id }, b.id)),
    ),
    { code: "NOT_FOUND" },
  );
  const key = randomUUID();
  const first = await run(owner, () => tasks.run(owner, a.id, key));
  assert.deepEqual(await run(owner, () => tasks.run(owner, a.id, key)), first);
  await runAutomationCycle(clock, submit);
  assert(await worker.once(new AbortController().signal));
  const sourceMission = (await run(owner, () => tasks.get(owner, a.id)))
    .runs[0]!.missionId!;
  const e = (
    await run(owner, () =>
      scoped.query(
        "SELECT * FROM nora_runtime.domain_events WHERE mission_id=$1",
        [sourceMission],
      ),
    )
  ).rows;
  assert.equal(e.length, 1);
  assert.deepEqual(e[0].task_path, [a.id]);
  assert.equal(
    (
      await run(other, () =>
        scoped.query("SELECT * FROM nora_runtime.domain_events"),
      )
    ).rows.length,
    0,
  );
  const routes = await Promise.all([router.route(), router.route()]);
  assert.equal(
    routes.reduce((x, y) => x + y),
    1,
  );
  const receipt = (await run(owner, () => rules.get(owner, ab))).deliveries[0]!;
  assert.equal(receipt.status, "enqueued");
  assert.equal(receipt.event.specversion, "1.0");
  assert.equal(receipt.event.type, "nora.mission.succeeded");
  assert(!JSON.stringify(receipt.event).includes("Synthetic target"));
  await runAutomationCycle(clock, submit);
  assert(await worker.once(new AbortController().signal));
  assert.equal(modelCalls, 0);
  await router.route();
  assert.equal(
    (await run(owner, () => rules.get(owner, ba))).deliveries[0]!.reason,
    "CYCLE",
  );
  assert.equal((await run(owner, () => tasks.get(owner, a.id))).runs.length, 1);
  assert.equal((await run(owner, () => tasks.get(owner, b.id))).runs.length, 1);
  await router.route();
  assert.equal(
    (await run(owner, () => rules.get(owner, ab))).deliveries.length,
    1,
  );
  // A fresh user request is a new root, but the rule's minimum delay still applies.
  await run(owner, () => tasks.run(owner, a.id, randomUUID()));
  await runAutomationCycle(clock, submit);
  assert(await worker.once(new AbortController().signal));
  await router.route();
  assert(
    (await run(owner, () => rules.get(owner, ab))).deliveries.some(
      (d) => d.reason === "COOLDOWN",
    ),
  );
  const sourceThread = randomUUID();
  await run(owner, () => store.createSession(sourceThread, "one", engine));
  const manual = async (maxAttempts = 1) =>
    run(owner, () =>
      service.submit(randomUUID(), {
        sessionId: sourceThread,
        workspace: "one",
        prompt: "PRIVATE_SOURCE_PROMPT",
        engine,
        policy: "read-only",
        maxAttempts,
      }),
    );
  const terminal = async (status: "succeeded" | "failed" = "succeeded") => {
    const m = await manual();
    const c = await queue.claim("event-fixture", 1, 60);
    assert(c);
    assert.equal(c.mission.id, m.id);
    await queue.finish(
      c,
      status === "succeeded"
        ? { status, result: "PRIVATE_SOURCE_RESPONSE" }
        : { status, errorCode: "INVALID" },
    );
    return m;
  };
  const rollback = await manual(),
    countBefore = (
      await admin.query(
        "SELECT count(*)::int AS n FROM nora_runtime.domain_events",
      )
    ).rows[0].n;
  const tx = await admin.connect();
  try {
    await tx.query("BEGIN");
    await tx.query(
      "UPDATE nora_runtime.missions SET status='succeeded',version=version+1 WHERE id=$1",
      [rollback.id],
    );
    await tx.query("ROLLBACK");
  } finally {
    tx.release();
  }
  assert.equal(
    (
      await admin.query(
        "SELECT count(*)::int AS n FROM nora_runtime.domain_events",
      )
    ).rows[0].n,
    countBefore,
  );
  await run(owner, () => service.cancel(rollback.id));
  const failureRule = randomUUID();
  await run(owner, () =>
    rules.put(
      owner,
      failureRule,
      0,
      rule({ kind: "conversation", id: sourceThread }, b.id, "failed"),
    ),
  );
  const retried = await manual(2),
    c1 = await queue.claim("attempt-one", 1, 60);
  assert(c1);
  assert.equal(c1.mission.id, retried.id);
  await queue.finish(c1, { status: "failed", errorCode: "ENGINE_FAILED" });
  assert.equal(
    (
      await admin.query(
        "SELECT count(*)::int AS n FROM nora_runtime.domain_events WHERE mission_id=$1",
        [retried.id],
      )
    ).rows[0].n,
    0,
  );
  await admin.query(
    "UPDATE nora_runtime.missions SET available_at=now() WHERE id=$1",
    [retried.id],
  );
  const c2 = await queue.claim("attempt-two", 1, 60);
  assert(c2);
  await queue.finish(c2, { status: "failed", errorCode: "ENGINE_FAILED" });
  await router.route();
  assert.equal(
    (await run(owner, () => rules.get(owner, failureRule))).deliveries[0]!
      .status,
    "enqueued",
  );
  await run(owner, () =>
    rules.put(owner, failureRule, 1, {
      ...rule({ kind: "conversation", id: sourceThread }, b.id, "failed"),
      active: false,
    }),
  );
  assert(
    (await run(owner, () => tasks.get(owner, b.id))).runs.some(
      (r) => r.reason === "RULE_CHANGED",
    ),
  );
  assert.equal(await runAutomationCycle(clock, submit), 0);
  // Rules created after completion never replay a pending historical event.
  await terminal();
  const late = randomUUID();
  await run(owner, () =>
    rules.put(
      owner,
      late,
      0,
      rule({ kind: "conversation", id: sourceThread }, b.id),
    ),
  );
  await router.route();
  assert.equal(
    (await run(owner, () => rules.get(owner, late))).deliveries.length,
    0,
  );
  // Explicit cancellation is typed, and a paused target is not an implicit permission.
  await run(owner, () =>
    tasks.put(owner, b.id, 1, { ...b.definition, active: false }),
  );
  const cancelRule = randomUUID();
  await run(owner, () =>
    rules.put(
      owner,
      cancelRule,
      0,
      rule({ kind: "conversation", id: sourceThread }, b.id, "cancelled"),
    ),
  );
  const cancelled = await manual();
  await run(owner, () => service.cancel(cancelled.id));
  await router.route();
  assert.equal(
    (await run(owner, () => rules.get(owner, cancelRule))).deliveries[0]!
      .reason,
    "TARGET_DISABLED",
  );
  await run(owner, () => tasks.put(owner, b.id, 2, b.definition));
  await router.route();
  assert.equal((await clock.pending()).length, 0);
  // Depth bound is enforced even for a deliberately corrupted stored lineage.
  const depthSource = randomUUID();
  await run(owner, () => store.createSession(depthSource, "one", engine));
  const depthRule = randomUUID();
  await run(owner, () =>
    rules.put(
      owner,
      depthRule,
      0,
      rule({ kind: "conversation", id: depthSource }, b.id),
    ),
  );
  const depthM = await run(owner, () =>
      service.submit(randomUUID(), {
        sessionId: depthSource,
        workspace: "one",
        prompt: "Depth fixture",
        engine,
        policy: "read-only",
        maxAttempts: 1,
      }),
    ),
    dc = await queue.claim("depth", 1, 60);
  assert(dc);
  assert.equal(dc.mission.id, depthM.id);
  await queue.finish(dc, { status: "succeeded", result: "ok" });
  await admin.query(
    "UPDATE nora_runtime.domain_events SET task_path=$2::uuid[] WHERE mission_id=$1",
    [depthM.id, [randomUUID(), randomUUID(), randomUUID(), randomUUID()]],
  );
  await router.route();
  assert.equal(
    (await run(owner, () => rules.get(owner, depthRule))).deliveries[0]!.reason,
    "DEPTH_LIMIT",
  );
  const expiredSource = randomUUID();
  await run(owner, () => store.createSession(expiredSource, "one", engine));
  const expiredRule = randomUUID();
  await run(owner, () =>
    rules.put(
      owner,
      expiredRule,
      0,
      rule({ kind: "conversation", id: expiredSource }, b.id),
    ),
  );
  const expiredM = await run(owner, () =>
      service.submit(randomUUID(), {
        sessionId: expiredSource,
        workspace: "one",
        prompt: "Expiry fixture",
        engine,
        policy: "read-only",
        maxAttempts: 1,
      }),
    ),
    ec = await queue.claim("expiry", 1, 60);
  assert(ec);
  assert.equal(ec.mission.id, expiredM.id);
  await queue.finish(ec, { status: "succeeded", result: "ok" });
  await router.route(new Date(Date.now() + 86401000));
  assert.equal(
    (await run(owner, () => rules.get(owner, expiredRule))).deliveries[0]!
      .reason,
    "EXPIRED",
  );
  // Twenty total targets per root, across all branches/rules.
  const fanout = randomUUID();
  await run(owner, () => store.createSession(fanout, "one", engine));
  const fanRules: string[] = [];
  for (let i = 0; i < 21; i++) {
    const t = await createTask("Fan " + i),
      id = randomUUID();
    fanRules.push(id);
    await run(owner, () =>
      rules.put(owner, id, 0, rule({ kind: "conversation", id: fanout }, t.id)),
    );
  }
  const root = await run(owner, () =>
      service.submit(randomUUID(), {
        sessionId: fanout,
        workspace: "one",
        prompt: "Fanout fixture",
        engine,
        policy: "read-only",
        maxAttempts: 1,
      }),
    ),
    fc = await queue.claim("fanout", 1, 60);
  assert(fc);
  assert.equal(fc.mission.id, root.id);
  await queue.finish(fc, { status: "succeeded", result: "ok" });
  await router.route();
  const rootId = (
    await admin.query(
      "SELECT root_id FROM nora_runtime.domain_events WHERE mission_id=$1",
      [root.id],
    )
  ).rows[0].root_id;
  assert.equal(
    (
      await admin.query(
        "SELECT runs FROM nora_runtime.event_roots WHERE id=$1",
        [rootId],
      )
    ).rows[0].runs,
    20,
  );
  assert.equal(
    (
      await admin.query(
        "SELECT count(*)::int AS n FROM nora_runtime.automation_runs WHERE causal_root_id=$1",
        [rootId],
      )
    ).rows[0].n,
    20,
  );
  const budgetReceipts = await Promise.all(
    fanRules.map((id) => run(owner, () => rules.get(owner, id))),
  );
  assert.equal(
    budgetReceipts
      .flatMap((r) => r.deliveries)
      .filter((d) => d.reason === "ROOT_BUDGET").length,
    1,
  );
  assert.equal(modelCalls, 0);
  await assert.rejects(
    run(other, () =>
      scoped.query(
        "INSERT INTO nora_runtime.event_roots(id,account_id) VALUES($1,$2)",
        [randomUUID(), owner],
      ),
    ),
    { code: "42501" },
  );
  const api = buildApi(service, {
    eventRules: rules,
    profileScope: scope,
    token: "x".repeat(32),
    bodyBytes: 64000,
    pageSize: 100,
    health: async () => {},
  });
  try {
    const headers = {
      authorization: "Bearer " + "x".repeat(32),
      "x-nora-profile": owner,
    };
    assert.equal(
      (await api.inject({ url: "/v1/event-rules" })).statusCode,
      401,
    );
    assert.equal(
      (await api.inject({ url: "/v1/event-rules", headers })).statusCode,
      200,
    );
    assert.equal(
      (
        await api.inject({
          url: "/v1/event-rules/" + ab,
          headers: { ...headers, "x-nora-profile": other },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await api.inject({
          method: "PUT",
          url: "/v1/event-rules/" + randomUUID(),
          headers,
          payload: {
            expectedVersion: 0,
            definition: {
              ...rule({ kind: "task", id: a.id }, b.id),
              accountId: other,
            },
          },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await api.inject({
          method: "POST",
          url: "/v1/events",
          headers,
          payload: { type: "nora.mission.succeeded" },
        })
      ).statusCode,
      404,
    );
  } finally {
    await api.close();
  }
}
