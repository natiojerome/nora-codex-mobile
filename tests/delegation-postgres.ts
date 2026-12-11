import { Missions } from "../server/application/missions.js";
import { PostgresSharedConversations } from "../server/modules/storage/postgres/shared-conversations.js";
import { Worker } from "../server/application/worker.js";
import { synthesisPrompt } from "../server/application/delegation.js";
import { codexCapabilities } from "../server/modules/engines/codex/engine.js";
import { PostgresDevTeam } from "../server/modules/storage/postgres/dev-team.js";
import { PostgresConversationSync } from "../server/modules/storage/postgres/conversation-sync.js";
import type { Engine } from "../server/contracts/ports.js";
import { PostgresConversationLifecycle } from "../server/modules/storage/postgres/conversation-lifecycle.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { createStore } from "../server/modules/storage/postgres/store.js";
import {
  PostgresDelegation,
  advanceDelegations,
} from "../server/modules/storage/postgres/delegation.js";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
import { transaction } from "../server/modules/storage/postgres/database.js";
/** Called only by the isolated PostgreSQL suite after its reset helper. */
export async function qualifyDelegation(pool: Pool, admin: Pool) {
  const owner = randomUUID(),
    outsider = randomUUID();
  const scope = new RequestProfile(),
    scoped = profilePool(pool, scope);
  const store = createStore(pool, 1),
    local = createStore(scoped, 1);
  const frozenGrant = {
    access: "read" as const,
    name: "github_allowed",
    revision: "a".repeat(64),
    service: "github",
  };
  const available = [
    frozenGrant,
    {
      access: "read" as const,
      name: "billing_denied",
      revision: "b".repeat(64),
      service: "billing",
    },
  ];
  const repo = new PostgresDelegation(pool, undefined, async (account) => {
      assert.equal(account, owner);
      return [...available];
    }),
    scopedRepo = new PostgresDelegation(scoped);
  const run = <T>(account: string, fn: () => Promise<T>) =>
    new Promise<T>((resolve, reject) =>
      scope.run(account, () => void fn().then(resolve, reject)),
    );
  const engine = {
    provider: "chatgpt" as const,
    model: "synthetic-fixture",
    effort: "low",
  };
  const capacity = (
    await admin.query(
      "SELECT capacity FROM nora_runtime.settings WHERE singleton",
    )
  ).rows[0].capacity;
  const create = async (
    policy: "read-only" | "workspace-write" = "read-only",
  ) => {
    const id = randomUUID();
    await run(owner, () => local.createSession(id, "one", engine));
    return run(owner, () =>
      local.submit(randomUUID(), randomUUID(), {
        sessionId: id,
        workspace: "one",
        prompt: "Vérifier cette demande de développement.",
        policy,
        maxAttempts: 1,
      }),
    );
  };
  try {
    await admin.query(
      "UPDATE nora_runtime.settings SET capacity=1 WHERE singleton",
    );
    // Execute the complete Worker lifecycle against the real durable queue, with no model.
    const cycle = await create();
    let rootCalls = 0,
      childCalls = 0;
    const proofs = new Set<string>();
    const fakeEngine: Engine = {
      capabilities: codexCapabilities,
      execute: async (input) => {
        const context = await repo.context(input.mission.id);
        if (context.parentId) {
          childCalls++;
          assert(context.specialist);
          assert.deepEqual(
            context.specialist.toolGrants,
            context.specialist.id === "oscar" ? [frozenGrant] : [],
          );
          assert.equal(input.mission.policy, "read-only");
          assert.deepEqual(input.mission.engine, engine);
          const proof = "preuve:" + context.specialist.id;
          proofs.add(proof);
          return proof;
        }
        rootCalls++;
        if (context.phase === null) {
          await input.onCheckpoint({
            threadId: "synthetic-parent-thread",
            turnId: null,
          });
          await repo.plan(input.mission, [
            {
              agentId: "iris",
              objective: "Définir un parcours mobile vérifiable",
            },
            { agentId: "oscar", objective: "Contrôler le contrat proposé" },
          ]);
          available.push({
            access: "read" as const,
            name: "github_added_after_plan",
            revision: "c".repeat(64),
            service: "github",
          });
          return "Lot confié, aucune réussite annoncée.";
        }
        assert.equal(context.phase, "ready");
        assert.equal(context.steps.length, 2);
        assert.equal(input.checkpoint?.recoveryPending, true);
        const prompt = synthesisPrompt(input.mission.prompt, context);
        assert.equal(proofs.size, 2);
        for (const proof of proofs) assert(prompt.includes(proof));
        assert(context.steps.every((step) => step.status === "succeeded"));
        return "Nora : synthèse des preuves vérifiées.";
      },
    };
    const worker = new Worker(
      store,
      fakeEngine,
      {
        resolve: async (name) => {
          assert.equal(name, "one");
          return name;
        },
      },
      {
        capacity: 1,
        leaseSeconds: 60,
        heartbeatMs: 1000,
        missionTimeoutMs: 10000,
      },
      repo,
    );
    const signal = new AbortController().signal;
    for (let i = 0; i < 4; i++) assert.equal(await worker.once(signal), true);
    assert.equal(await worker.once(signal), false);
    assert.equal(rootCalls, 2);
    assert.equal(childCalls, 2);
    const completed = await store.get(cycle.id);
    assert.equal(completed.status, "succeeded");
    assert.equal(completed.result, "Nora : synthèse des preuves vérifiées.");
    const listed = await run(owner, () => local.sessions(undefined, 100));
    assert.equal(listed.items.length, 1);
    assert.equal(listed.items[0]?.id, cycle.sessionId);
    const sync = new PostgresConversationSync(scoped);
    await run(owner, () => sync.enroll(owner, false));
    assert.equal(
      (
        await admin.query(
          "SELECT count(*)::int AS n FROM nora_runtime.shared_conversations WHERE account_id=$1",
          [owner],
        )
      ).rows[0].n,
      1,
    );
    assert.equal(
      (
        await admin.query(
          "SELECT count(*)::int AS n FROM nora_runtime.shared_conversations b JOIN nora_runtime.sessions s ON s.id=b.session_id WHERE account_id=$1 AND s.internal",
          [owner],
        )
      ).rows[0].n,
      0,
    );
    const childReadId = (await repo.context(cycle.id)).steps[0]!.id;
    const publicService = new Missions(
      local,
      { resolve: async (name) => name },
      { maxAttempts: 1, allowWorkspaceWrite: true },
      codexCapabilities,
    );
    assert.equal(
      (await run(owner, () => publicService.get(childReadId))).parentMissionId,
      cycle.id,
    );
    assert(
      (await run(owner, () => publicService.events(childReadId, 0, 100))).items
        .length > 0,
    );
    await assert.rejects(
      run(outsider, () => publicService.get(childReadId)),
      { code: "NOT_FOUND" },
    );
    const visibility = new PostgresConversationLifecycle(scoped);
    await run(owner, () => visibility.change(cycle.sessionId, owner, true));
    await assert.rejects(
      run(owner, () => publicService.get(childReadId)),
      { code: "NOT_FOUND" },
    );
    await run(owner, () => visibility.change(cycle.sessionId, owner, false));
    const childForPublication = await store.get(
      (await repo.context(cycle.id)).steps[0]!.id,
    );
    const shared = new PostgresSharedConversations(scoped);
    await assert.rejects(
      run(owner, () => shared.read(childForPublication.sessionId, owner)),
      { code: "NOT_FOUND" },
    );
    await assert.rejects(
      run(owner, () =>
        shared.configure(childForPublication.sessionId, owner, true),
      ),
      { code: "NOT_FOUND" },
    );
    // Settings updates are account-scoped and use a revision, not a last-write-wins overwrite.
    const team = new PostgresDevTeam(scoped),
      initial = await run(owner, () => team.read(owner));
    assert.equal(initial.version, 0);
    const custom = {
      enabled: true,
      personality: "Personnalité CAS synthétique",
      skills: [],
    };
    assert.equal(
      (await run(owner, () => team.write(owner, "iris", 0, custom))).version,
      1,
    );
    await assert.rejects(
      run(owner, () => team.write(owner, "iris", 0, custom)),
      { code: "CONFLICT" },
    );
    assert.equal((await run(outsider, () => team.read(outsider))).version, 0);
    await assert.rejects(
      run(outsider, () => team.write(owner, "iris", 0, custom)),
      { code: "42501" },
    );
    await admin.query(
      "DELETE FROM nora_runtime.dev_team_settings WHERE account_id=$1",
      [owner],
    );
    await admin.query(
      "INSERT INTO nora_runtime.dev_team_settings(account_id,version,overrides) VALUES($1,1,$2)",
      [
        owner,
        JSON.stringify({
          iris: {
            enabled: true,
            personality: "Style figé au plan.",
            skills: [],
          },
        }),
      ],
    );
    const parent = await create(),
      claim = await store.claim("delegation-fixture", 1, 60);
    assert(claim);
    assert.equal(claim.mission.id, parent.id);
    await assert.rejects(
      repo.plan(
        claim.mission,
        Array.from({ length: 5 }, () => ({
          agentId: "iris",
          objective: "Analyse",
        })),
      ),
      { code: "INVALID" },
    );
    const workInput = {
      objective: "Simplifier le parcours mobile",
      tasks: [
        {
          id: "parcours",
          title: "Utiliser le parcours sur téléphone",
          expected: "Actions accessibles sur petit écran",
          status: "pending" as const,
          result: "",
        },
      ],
    };
    const workReceipts = await Promise.all([
      repo.updateWorkPlan(claim.mission, 0, workInput),
      repo.updateWorkPlan(claim.mission, 0, workInput),
    ]);
    assert.deepEqual(workReceipts[0], workReceipts[1]);
    assert.equal((await repo.context(parent.id)).workPlan?.revision, 1);
    assert.equal(
      (
        await admin.query(
          "SELECT count(*)::int AS n FROM nora_runtime.events WHERE mission_id=$1 AND kind='work.planUpdated'",
          [parent.id],
        )
      ).rows[0].n,
      1,
    );
    await assert.rejects(
      repo.updateWorkPlan(
        { ...claim.mission, attempt: claim.mission.attempt + 1 },
        1,
        workInput,
      ),
      { code: "LEASE_LOST" },
    );
    const updates = await Promise.allSettled([
      repo.updateWorkPlan(claim.mission, 1, {
        ...workInput,
        tasks: [{ ...workInput.tasks[0]!, status: "doing" }],
      }),
      repo.updateWorkPlan(claim.mission, 1, {
        ...workInput,
        tasks: [
          {
            ...workInput.tasks[0]!,
            status: "blocked",
            result: "Une décision utilisateur manque",
          },
        ],
      }),
    ]);
    assert.equal(updates.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(
      updates.filter(
        (r) => r.status === "rejected" && r.reason.code === "CONFLICT",
      ).length,
      1,
    );
    const steps = [
      {
        agentId: "iris",
        objective: "Vérifier le parcours mobile",
        context: "Pas de modification d'actifs externes.",
      },
      { agentId: "oscar", objective: "Relire les contrats" },
    ];
    const receipts = await Promise.all([
      repo.plan(claim.mission, steps),
      repo.plan(claim.mission, steps),
    ]);
    assert.deepEqual(receipts, [
      {
        accepted: true,
        steps: 2,
        routes: steps.map((step) => ({
          agentId: step.agentId,
          engine: claim.mission.engine,
        })),
      },
      {
        accepted: true,
        steps: 2,
        routes: steps.map((step) => ({
          agentId: step.agentId,
          engine: claim.mission.engine,
        })),
      },
    ]);
    await assert.rejects(
      repo.plan(claim.mission, [
        { agentId: "iris", objective: "Autre objectif" },
      ]),
      { code: "CONFLICT" },
    );
    assert.equal(
      (
        await admin.query(
          "SELECT count(*)::int AS n FROM nora_runtime.missions WHERE delegation_parent=$1",
          [parent.id],
        )
      ).rows[0].n,
      0,
    );
    await admin.query(
      "UPDATE nora_runtime.dev_team_settings SET overrides=$2 WHERE account_id=$1",
      [
        owner,
        JSON.stringify({
          iris: {
            enabled: false,
            personality: "Style modifié après le plan.",
            skills: [],
          },
        }),
      ],
    );
    assert.equal(await repo.yield(claim), true);
    await assert.rejects(repo.yield(claim), { code: "LEASE_LOST" });
    const waiting = await store.get(parent.id);
    assert.equal(waiting.status, "queued");
    assert.equal((await repo.context(parent.id)).phase, "waiting");
    assert.equal(
      (
        await admin.query(
          "SELECT count(*)::int AS n FROM nora_runtime.missions WHERE status='running'",
        )
      ).rows[0].n,
      0,
    );
    const children = (
      await admin.query(
        "SELECT m.*,s.internal,s.profile_id FROM nora_runtime.missions m JOIN nora_runtime.sessions s ON s.id=m.session_id WHERE m.delegation_parent=$1",
        [parent.id],
      )
    ).rows;
    assert.equal(children.length, 2);
    const lifecycle = new PostgresConversationLifecycle(scoped);
    await assert.rejects(
      run(owner, () => lifecycle.change(children[0].session_id, owner, true)),
      { code: "NOT_FOUND" },
    );
    for (const child of children) {
      assert.equal(child.internal, true);
      assert.equal(child.profile_id, owner);
      assert.deepEqual(child.engine, engine);
      assert.equal(child.policy, "read-only");
      assert.equal(child.max_attempts, 1);
    }
    const iris = children.find((child) => child.specialist.id === "iris");
    assert(iris);
    assert(iris.persona.instructions.includes("Style figé au plan."));
    assert(
      iris.persona.instructions.includes(
        'Ton identité de spécialiste est "Iris"',
      ),
    );
    assert(iris.persona.instructions.includes("ne s’applique pas à toi"));
    assert(!iris.persona.instructions.includes("Style modifié après le plan."));
    assert.deepEqual(iris.specialist.skills, []);
    assert.equal(
      (await run(owner, () => local.sessions(undefined, 100))).items.some((s) =>
        children.some((c) => c.session_id === s.id),
      ),
      false,
    );
    await assert.rejects(
      run(outsider, () => scopedRepo.context(parent.id)),
      { code: "NOT_FOUND" },
    );
    const first = await store.claim("delegation-child-one", 1, 60);
    assert(first);
    assert.notEqual(first.mission.id, parent.id);
    assert.equal(await store.claim("capacity-contender", 1, 60), null);
    await assert.rejects(
      repo.plan(first.mission, [
        { agentId: "iris", objective: "Récursion interdite" },
      ]),
      { code: "UNSUPPORTED" },
    );
    await store.finish(first, { status: "failed", errorCode: "ENGINE_FAILED" });
    await assert.rejects(
      store.retry(
        first.mission.id,
        (await store.get(first.mission.id)).version,
        randomUUID(),
        "safe-replay",
      ),
      { code: "UNSUPPORTED" },
    );
    await transaction(pool, advanceDelegations);
    assert.equal((await repo.context(parent.id)).phase, "waiting");
    const second = await store.claim("delegation-child-two", 1, 60);
    assert(second);
    assert.notEqual(second.mission.id, parent.id);
    await store.finish(second, {
      status: "succeeded",
      result: "Preuve synthétique " + "x".repeat(13000),
    });
    await transaction(pool, advanceDelegations);
    const ready = await repo.context(parent.id);
    assert.equal(ready.phase, "ready");
    assert.equal(ready.steps.length, 2);
    assert(ready.steps.some((step) => step.status === "failed"));
    assert(
      ready.steps.some(
        (step) => step.resultTruncated && step.result?.length === 12000,
      ),
    );
    assert(!JSON.stringify(ready).includes("Style figé au plan."));
    const resumed = await store.claim("delegation-parent-resumed", 1, 60);
    assert(resumed);
    assert.equal(resumed.mission.id, parent.id);
    await store.finish(resumed, {
      status: "succeeded",
      result: "Synthèse vérifiée",
    });
    const cancelledParent = await create(),
      planned = await store.claim("cancel-parent", 1, 60);
    assert(planned);
    assert.equal(planned.mission.id, cancelledParent.id);
    await repo.plan(planned.mission, [
      { agentId: "oscar", objective: "Tâche à annuler" },
    ]);
    await repo.yield(planned);
    await store.requestCancellation(cancelledParent.id);
    assert.equal(
      (await repo.context(cancelledParent.id)).steps[0]?.status,
      "cancelled",
    );
    assert.equal(await store.claim("no-cancelled-child", 1, 60), null);
    const writerParent = await create("workspace-write"),
      writerPlanning = await store.claim("writer-cancel-plan", 1, 60);
    assert(writerPlanning);
    assert.equal(writerPlanning.mission.id, writerParent.id);
    await repo.plan(writerPlanning.mission, [
      { agentId: "oscar", objective: "Writer synthetic cancellation" },
    ]);
    await repo.yield(writerPlanning);
    const activeWriter = await store.claim("writer-child", 1, 60);
    assert(activeWriter);
    await store.requestCancellation(writerParent.id);
    const cancelledWriterParent = await store.get(writerParent.id);
    await store.retry(
      writerParent.id,
      cancelledWriterParent.version,
      randomUUID(),
      "safe-replay",
    );
    assert.equal(
      (
        await admin.query(
          "SELECT available_at='infinity'::timestamptz AS suspended FROM nora_runtime.missions WHERE id=$1",
          [writerParent.id],
        )
      ).rows[0].suspended,
      true,
    );
    assert.equal(await store.claim("parent-remains-suspended", 1, 60), null);
    await store.requestCancellation(writerParent.id);
    await assert.rejects(
      run(owner, () => lifecycle.change(writerParent.sessionId, owner, true)),
      { code: "CONFLICT" },
    );
    await store.record(activeWriter, "engine.toolStarted", {
      callId: "pending-writer",
      name: "nora_tool_execute",
      externalEffects: true,
    });
    await store.finish(activeWriter, {
      status: "cancelled",
      errorCode: "CANCEL_REQUESTED",
    });
    assert.equal(
      (await store.get(activeWriter.mission.id)).status,
      "needs_reconciliation",
    );
    await assert.rejects(
      run(owner, () => lifecycle.change(writerParent.sessionId, owner, true)),
      { code: "CONFLICT" },
    );
    // Account for this synthetic writer before continuing unrelated claims.
    await admin.query(
      "UPDATE nora_runtime.missions SET status='cancelled' WHERE id=$1",
      [activeWriter.mission.id],
    );
    await run(owner, () =>
      lifecycle.change(writerParent.sessionId, owner, true),
    );
    const oldLot = await create(),
      oldPlan = await store.claim("old-lot", 1, 60);
    assert(oldPlan);
    assert.equal(oldPlan.mission.id, oldLot.id);
    await repo.plan(oldPlan.mission, [
      { agentId: "oscar", objective: "Ancien lot" },
    ]);
    await repo.yield(oldPlan);
    await store.requestCancellation(oldLot.id);
    const newer = await run(owner, () =>
      local.submit(randomUUID(), randomUUID(), {
        sessionId: oldLot.sessionId,
        workspace: "one",
        prompt: "Nouvelle demande après annulation",
        policy: "read-only",
        maxAttempts: 1,
      }),
    );
    const newerPlan = await store.claim("newer-lot", 1, 60);
    assert(newerPlan);
    assert.equal(newerPlan.mission.id, newer.id);
    await repo.plan(newerPlan.mission, [
      { agentId: "oscar", objective: "Lot actif" },
    ]);
    await repo.yield(newerPlan);
    await assert.rejects(
      store.retry(
        oldLot.id,
        (await store.get(oldLot.id)).version,
        randomUUID(),
        "safe-replay",
      ),
      { code: "CONFLICT" },
    );
    await store.requestCancellation(newer.id);
    const uncertain = await create(),
      writer = await store.claim("uncertain-parent", 1, 60);
    assert(writer);
    assert.equal(writer.mission.id, uncertain.id);
    await repo.plan(writer.mission, [
      { agentId: "oscar", objective: "Ne pas contourner l'incertitude" },
    ]);
    await store.finish(writer, {
      status: "needs_reconciliation",
      errorCode: "TIMEOUT",
    });
    await assert.rejects(repo.yield(writer), { code: "LEASE_LOST" });
    assert.equal((await repo.context(uncertain.id)).steps.length, 0);
  } finally {
    await admin.query(
      "DELETE FROM nora_runtime.dev_team_settings WHERE account_id=$1",
      [owner],
    );
    await admin.query(
      "UPDATE nora_runtime.settings SET capacity=$1 WHERE singleton",
      [capacity],
    );
  }
}
