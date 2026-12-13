import { TaskAdminDriver } from "@nora/automations/administration";
import { AdminTransactions, adminHash } from "@nora/admin-core";
import path from "node:path";
import { buildApi } from "../server/interfaces/http/api.js";
import { Missions } from "../server/application/missions.js";
import type { Pool } from "pg";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PostgresAutomations } from "../server/modules/storage/postgres/automations.js";
import { PostgresRoutingLimits } from "../server/modules/storage/postgres/routing-limits.js";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
import { createStore } from "../server/modules/storage/postgres/store.js";
import { runAutomationCycle } from "../server/application/automation-cycle.js";
import { Worker } from "../server/application/worker.js";
import { executeAutomationScript } from "../server/modules/automation-scripts/workspace-summary.js";
import { codexCapabilities } from "../server/modules/engines/codex/engine.js";
import type { AutomationDraft } from "../server/contracts/automations.js";
import type { MissionSubmission } from "../server/contracts/mission.js";
export async function qualifyAutomations(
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
    repo = new PostgresAutomations(scoped),
    clock = new PostgresAutomations(pool);
  const run = <T>(id: string, work: () => Promise<T>) =>
    new Promise<T>((resolve, reject) =>
      scope.run(id, () => void work().then(resolve, reject)),
    );
  const session = randomUUID(),
    taskId = randomUUID();
  const engine = {
    provider: "chatgpt" as const,
    model: "synthetic",
    effort: null,
  };
  const draft: AutomationDraft = {
    name: "Synthetic recurring test",
    prompt: "Count entries",
    sessionId: session,
    schedule: { frequency: "daily", timezone: "UTC", time: "09:00" },
    action: { kind: "script", scriptId: "workspace-summary" },
    active: true,
    archived: false,
    notify: true,
  };
  const submit = (account: string, key: string, input: MissionSubmission) =>
    run(account, () => store.submit(key, key, input, ["read-only"]));
  await run(owner, () => store.createSession(session, "one", engine));
  const http = buildApi(
    new Missions(
      store,
      { resolve: async () => directory },
      { maxAttempts: 3, allowWorkspaceWrite: false },
      codexCapabilities,
    ),
    {
      automations: repo,
      profileScope: scope,
      token: "x".repeat(32),
      bodyBytes: 64000,
      pageSize: 100,
      health: async () => {},
    },
  );
  try {
    const headers = {
      authorization: "Bearer " + "x".repeat(32),
      "x-nora-profile": owner,
    };
    assert.equal(
      (await http.inject({ url: "/v1/automations" })).statusCode,
      401,
    );
    assert.equal(
      (
        await http.inject({
          url: "/v1/automations",
          headers: { authorization: headers.authorization },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await http.inject({
          url: "/v1/automations",
          headers: { ...headers, origin: "https://evil.example" },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (await http.inject({ url: "/v1/automations", headers })).statusCode,
      200,
    );
    assert.equal(
      (
        await http.inject({
          method: "PUT",
          url: "/v1/automations/" + randomUUID(),
          headers,
          payload: {
            expectedVersion: 0,
            definition: { ...draft, accountId: other },
          },
        })
      ).statusCode,
      400,
    );
    // Real MCP task driver through the HTTP contract, on this dedicated temporary database.
    const taskDriver = new TaskAdminDriver(async (method, url, body) => {
        const response = await http.inject({
          method: method as "GET" | "PUT",
          url,
          headers,
          ...(body === undefined
            ? {}
            : {
                payload: JSON.stringify(body),
                headers: { ...headers, "content-type": "application/json" },
              }),
        });
        assert.equal(response.statusCode, 200);
        return response.json();
      }),
      transactions = new AdminTransactions(
        path.join(directory, "local-admin-task-journal"),
      );
    const adminId = randomUUID(),
      adminOp = randomUUID(),
      beforeAdmin = await taskDriver.read(),
      adminChange = {
        action: "upsert",
        id: adminId.toUpperCase(),
        definition: {
          ...draft,
          name: "  Synthetic admin  ",
          prompt: "  task fixture  ",
          sessionId: session.toUpperCase(),
          active: false,
        },
      };
    const args = {
      operationId: adminOp,
      expectedRevision: adminHash(beforeAdmin),
      change: adminChange,
    };
    assert.equal(
      (
        await transactions.execute(
          owner,
          "automations",
          taskDriver,
          "admin_apply",
          args,
        )
      ).status,
      "succeeded",
    );
    assert.equal(
      (
        await transactions.execute(
          owner,
          "automations",
          taskDriver,
          "admin_apply",
          args,
        )
      ).status,
      "succeeded",
    );
    assert.equal(
      (await run(owner, () => repo.get(owner, adminId))).task.version,
      1,
    );
    assert.deepEqual(await run(other, () => repo.list(other)), []);
    const taskRevision = adminHash(await taskDriver.read());
    assert.equal(
      (
        await transactions.execute(
          owner,
          "automations",
          taskDriver,
          "admin_rollback",
          {
            operationId: randomUUID(),
            targetOperationId: adminOp,
            expectedRevision: taskRevision,
          },
        )
      ).status,
      "succeeded",
    );
    const restored = (await run(owner, () => repo.get(owner, adminId))).task;
    assert.equal(restored.archived, true);
    assert.equal(restored.active, false);
    assert.equal(restored.version, 2);
    assert.equal(
      (await run(owner, () => repo.get(owner, adminId))).runs.length,
      0,
    );
  } finally {
    await http.close();
  }
  const created = await run(owner, () => repo.put(owner, taskId, 0, draft));
  assert.equal(created.version, 1);
  assert.deepEqual(await run(other, () => repo.list(other)), []);
  await assert.rejects(
    run(other, () => repo.get(other, taskId)),
    { code: "NOT_FOUND" },
  );
  await assert.rejects(
    run(owner, () => repo.put(owner, taskId, 0, draft)),
    { code: "CONFLICT" },
  );
  await assert.rejects(
    run(other, () => repo.put(other, randomUUID(), 0, draft)),
    { code: "NOT_FOUND" },
  );
  const due = new Date(Date.now() - 60000);
  await admin.query(
    "UPDATE nora_runtime.automations SET next_at=$2 WHERE id=$1",
    [taskId, due],
  );
  const ticks = await Promise.all([clock.tick(), clock.tick()]);
  assert.equal(
    ticks.reduce((a, b) => a + b),
    1,
  );
  assert.equal((await clock.pending()).length, 1);
  const pending = (await clock.pending())[0]!;
  await run(owner, () =>
    new PostgresRoutingLimits(scoped).write(owner, 0, {
      apiAttemptsPerDay: 0,
      allowPaidRouting: false,
    }),
  );
  assert.equal(await runAutomationCycle(clock, submit), 1);
  // Lost dispatch reply: the same outbox key returns the already committed mission.
  const input: MissionSubmission = {
    automationRunId: pending.id,
    sessionId: session,
    workspace: "one",
    prompt: draft.prompt,
    displayPrompt: "Tâche · " + draft.name,
    policy: "read-only",
    maxAttempts: 1,
    scriptId: "workspace-summary",
  };
  const repeated = await submit(owner, pending.id, input);
  assert(repeated.id);
  assert.equal(
    (await run(owner, () => repo.get(owner, taskId))).runs.length,
    1,
  );
  let modelCalls = 0;
  const worker = new Worker(
    queue,
    {
      capabilities: codexCapabilities,
      execute: async (input) => {
        if (input.mission.scriptId) return executeAutomationScript(input);
        modelCalls++;
        return "synthetic agent";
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
  await admin.query(
    "UPDATE nora_runtime.sessions SET checkpoint=$2 WHERE id=$1",
    [session, JSON.stringify({ threadId: "synthetic-old", turnId: null })],
  );
  assert.equal(await worker.once(new AbortController().signal), true);
  assert.equal(modelCalls, 0);
  assert.equal(
    (
      await admin.query(
        "SELECT checkpoint FROM nora_runtime.sessions WHERE id=$1",
        [session],
      )
    ).rows[0].checkpoint.recoveryPending,
    true,
  );
  const done = await run(owner, () => repo.get(owner, taskId));
  assert.equal(done.runs[0]?.status, "succeeded");
  assert(done.runs[0]?.result?.includes("Résumé du dossier"));
  assert.equal(
    (await run(owner, () => new PostgresRoutingLimits(scoped).read(owner)))
      .reservedToday,
    0,
  );
  assert.equal((await run(owner, () => repo.list(owner)))[0]?.unread, 1);
  await run(owner, () => repo.seen(owner, done.runs[0]!.id));
  assert.equal((await run(owner, () => repo.list(owner)))[0]?.unread, 0);
  await run(owner, () => repo.seen(owner, taskId, true));
  await assert.rejects(
    run(other, () => repo.seen(other, taskId, true)),
    { code: "NOT_FOUND" },
  );
  const before = (await run(owner, () => repo.get(owner, taskId))).task.nextAt,
    key = randomUUID();
  const manual = await run(owner, () => repo.run(owner, taskId, key));
  assert.deepEqual(
    await run(owner, () => repo.run(owner, taskId, key)),
    manual,
  );
  await assert.rejects(
    run(owner, () => repo.run(owner, taskId, randomUUID())),
    { code: "CONFLICT" },
  );
  assert.equal(
    (await run(owner, () => repo.get(owner, taskId))).task.nextAt,
    before,
  );
  await admin.query(
    "UPDATE nora_runtime.automations SET next_at=now()-interval '1 minute' WHERE id=$1",
    [taskId],
  );
  await clock.tick();
  assert.equal(
    (await run(owner, () => repo.get(owner, taskId))).runs.filter(
      (r) => r.reason === "OVERLAP",
    ).length,
    1,
  );
  await run(owner, () =>
    repo.put(owner, taskId, 1, { ...draft, active: false }),
  );
  assert.equal((await clock.pending()).length, 0);
  // Agent route uses the chosen model through the same file; no actual LLM here.
  await run(owner, () =>
    repo.put(owner, taskId, 2, {
      ...draft,
      action: {
        kind: "agent",
        engine: { ...engine, model: "scheduled-different" },
      },
    }),
  );
  await admin.query(
    "UPDATE nora_runtime.automations SET next_at=now()-interval '2 days' WHERE id=$1",
    [taskId],
  );
  await clock.tick();
  assert(
    (await run(owner, () => repo.get(owner, taskId))).runs.some(
      (r) => r.reason === "MISSED_TOO_OLD",
    ),
  );
  await run(owner, () => repo.run(owner, taskId, randomUUID()));
  await runAutomationCycle(clock, submit);
  assert(await worker.once(new AbortController().signal));
  assert.equal(modelCalls, 1);
  assert.equal(
    (await run(owner, () => store.session(session))).engine?.model,
    "synthetic",
  );
  const actualAgent = (
    await admin.query(
      "SELECT engine FROM nora_runtime.missions WHERE automation_run_id IN(SELECT id FROM nora_runtime.automation_runs WHERE task_id=$1) AND script_id IS NULL",
      [taskId],
    )
  ).rows[0];
  assert.equal(actualAgent.engine.model, "scheduled-different");
  const agent = (await run(owner, () => repo.get(owner, taskId))).runs.find(
    (r) => r.result === "synthetic agent",
  );
  assert(agent);
  // A manual conversation blocks dispatch without creating another mission.
  await run(owner, () =>
    store.submit(randomUUID(), "busy", {
      sessionId: session,
      workspace: "one",
      prompt: "Manual",
      engine,
      policy: "read-only",
      maxAttempts: 1,
    }),
  );
  await run(owner, () => repo.run(owner, taskId, randomUUID()));
  assert.equal(await runAutomationCycle(clock, submit), 0);
  assert.equal((await clock.pending()).length, 1);
  await admin.query(
    "UPDATE nora_runtime.sessions SET deleted_at=now() WHERE id=$1",
    [session],
  );
  await runAutomationCycle(clock, submit);
  assert.equal((await clock.pending()).length, 0);
  assert(
    (await run(owner, () => repo.get(owner, taskId))).runs.some(
      (r) => r.status === "blocked",
    ),
  );
  await run(owner, () =>
    repo.put(owner, taskId, 3, { ...draft, active: false, archived: true }),
  );
  assert.equal(
    (await run(owner, () => repo.get(owner, taskId))).task.archived,
    true,
  );
  const fairSession = randomUUID(),
    fairIds = new Set<string>();
  await run(owner, () => store.createSession(fairSession, "one", engine));
  let fairTask = "";
  for (let i = 0; i < 21; i++) {
    const id = randomUUID();
    fairTask = id;
    await run(owner, () =>
      repo.put(owner, id, 0, {
        ...draft,
        sessionId: fairSession,
        active: false,
      }),
    );
    fairIds.add((await run(owner, () => repo.run(owner, id, randomUUID()))).id);
  }
  const batches = [...(await clock.pending()), ...(await clock.pending())];
  assert.equal(
    new Set(batches.filter((r) => fairIds.has(r.id)).map((r) => r.id)).size,
    21,
    "busy old runs cannot starve the next batch",
  );
  await admin.query(
    "UPDATE nora_runtime.sessions SET workspace='two' WHERE id=$1",
    [fairSession],
  );
  const countBefore = (
    await admin.query("SELECT count(*)::int AS n FROM nora_runtime.missions")
  ).rows[0].n;
  await runAutomationCycle(clock, submit);
  await runAutomationCycle(clock, submit);
  assert.equal((await clock.pending()).length, 0);
  assert.equal(
    (await admin.query("SELECT count(*)::int AS n FROM nora_runtime.missions"))
      .rows[0].n,
    countBefore,
  );
  await assert.rejects(
    run(owner, () =>
      repo.put(owner, fairTask, 1, {
        ...draft,
        sessionId: fairSession,
        active: true,
      }),
    ),
    { code: "CONFLICT" },
  );
  await run(owner, () =>
    repo.put(owner, fairTask, 1, {
      ...draft,
      sessionId: fairSession,
      active: false,
    }),
  );
  assert.equal(
    (await run(owner, () => repo.get(owner, fairTask))).task.workspace,
    "one",
  );
  await admin.query(
    "DELETE FROM nora_runtime.routing_limits WHERE account_id=$1",
    [owner],
  );
}
