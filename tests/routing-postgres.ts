import { PostgresDevTeam } from "../server/modules/storage/postgres/dev-team.js";
import { PostgresDelegation } from "../server/modules/storage/postgres/delegation.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { createStore } from "../server/modules/storage/postgres/store.js";
import { PostgresRoutingLimits } from "../server/modules/storage/postgres/routing-limits.js";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
export async function qualifyRouting(pool: Pool, admin: Pool) {
  const owner = randomUUID(),
    other = randomUUID(),
    scope = new RequestProfile(),
    scoped = profilePool(pool, scope),
    store = createStore(pool, 1),
    local = createStore(scoped, 1),
    limits = new PostgresRoutingLimits(scoped);
  const run = <T>(id: string, work: () => Promise<T>) =>
    new Promise<T>((resolve, reject) =>
      scope.run(id, () => void work().then(resolve, reject)),
    );
  const submit = async (
    provider: "chatgpt" | "openrouter",
    workspace: string,
    maxAttempts = 1,
  ) =>
    run(owner, async () => {
      const id = randomUUID();
      await local.createSession(id, workspace, {
        provider,
        model: "synthetic",
        effort: null,
      });
      return local.submit(randomUUID(), randomUUID(), {
        sessionId: id,
        workspace,
        prompt: "Synthetic budget test",
        policy: "read-only",
        maxAttempts,
      });
    });
  try {
    await run(owner, () =>
      limits.write(owner, 0, { apiAttemptsPerDay: 2, allowPaidRouting: false }),
    );
    await assert.rejects(
      run(owner, () =>
        limits.write(owner, 0, {
          apiAttemptsPerDay: 5,
          allowPaidRouting: false,
        }),
      ),
      { code: "CONFLICT" },
    );
    assert.equal((await run(other, () => limits.read(other))).reservedToday, 0);
    await assert.rejects(
      run(other, () =>
        limits.write(owner, 0, {
          apiAttemptsPerDay: 1,
          allowPaidRouting: false,
        }),
      ),
      { code: "42501" },
    );
    await submit("openrouter", "one", 3);
    await submit("openrouter", "two");
    await submit("openrouter", "three");
    const claims = (
      await Promise.all([
        store.claim("a", 2, 60),
        store.claim("b", 2, 60),
        store.claim("c", 2, 60),
      ])
    ).filter((c) => c !== null);
    while (claims.length < 2) {
      const c = await store.claim("fill", 2, 60);
      assert(c);
      claims.push(c);
    }
    assert.equal(
      claims.find((c) => c.mission.workspace === "one")?.mission.maxAttempts,
      1,
    );
    assert.equal((await run(owner, () => limits.read(owner))).reservedToday, 2);
    for (const c of claims)
      await store.finish(c, { status: "succeeded", result: "done" });
    assert.equal(await store.claim("blocked", 2, 60), null);
    await submit("chatgpt", "one");
    const included = await store.claim("included", 2, 60);
    assert.equal(included?.mission.engine?.provider, "chatgpt");
    assert(included);
    await store.finish(included, { status: "succeeded", result: "included" });
    await run(owner, () =>
      limits.write(owner, 1, { apiAttemptsPerDay: 3, allowPaidRouting: false }),
    );
    const third = await store.claim("released", 2, 60);
    assert(third);
    assert.equal((await run(owner, () => limits.read(owner))).reservedToday, 3);
    await new PostgresRoutingLimits(pool).outcome(third.mission, true);
    await store.finish(third, { status: "failed", errorCode: "RATE_LIMITED" });
    await run(owner, () =>
      limits.write(owner, 2, {
        apiAttemptsPerDay: 10,
        allowPaidRouting: false,
        readOnlyMaxAttempts: 3,
      }),
    );
    await submit("openrouter", "two");
    assert.equal(await store.claim("cooldown", 2, 60), null);
    await submit("chatgpt", "one");
    const next = await store.claim("other-provider", 2, 60);
    assert(next);
    await store.finish(next, { status: "succeeded", result: "fine" });
    await admin.query(
      "UPDATE nora_runtime.provider_cooldowns SET until_at=now()-interval '1 second' WHERE account_id=$1",
      [owner],
    );
    const resumed = await store.claim("resumed", 2, 60);
    assert(resumed);
    assert.equal(resumed.mission.maxAttempts, 3);
    await store.finish(resumed, {
      status: "failed",
      errorCode: "RATE_LIMITED",
    });
    await admin.query(
      "UPDATE nora_runtime.missions SET available_at=now() WHERE id=$1",
      [resumed.mission.id],
    );
    const replay = await store.claim("bounded-retry", 2, 60);
    assert(replay);
    assert.equal(replay.mission.id, resumed.mission.id);
    assert.equal(replay.mission.attempt, 2);
    await store.finish(replay, { status: "succeeded", result: "done" });
    assert.equal((await run(owner, () => limits.read(owner))).reservedToday, 5);
    const team = new PostgresDevTeam(scoped);
    const configured = await run(owner, () =>
      team.write(owner, "iris", 0, {
        enabled: true,
        personality: "Frozen routing",
        skills: [],
        routing: {
          mode: "fixed",
          engine: {
            provider: "openrouter",
            model: "fixed-fixture",
            effort: null,
          },
        },
      }),
    );
    const routed = new PostgresDelegation(pool, async (_m, steps) => ({
      version: configured.version,
      engines: steps.map(() => ({
        engine: {
          provider: "openrouter",
          model: "fixed-fixture",
          effort: null,
        },
        paidRoute: false,
        requiresFree: true,
      })),
    }));
    const root = await submit("chatgpt", "one"),
      rootClaim = await store.claim("routing-plan", 2, 60);
    assert(rootClaim);
    assert.equal(rootClaim.mission.id, root.id);
    await routed.plan(rootClaim.mission, [
      { agentId: "iris", objective: "Synthetic fixed route" },
    ]);
    await run(owner, () =>
      team.write(owner, "iris", configured.version, {
        enabled: true,
        personality: "Changed later",
        skills: [],
        routing: { mode: "inherit" },
      }),
    );
    assert(await routed.yield(rootClaim));
    const childClaim = await store.claim("routed-child", 2, 60);
    assert(childClaim);
    assert.equal(childClaim.mission.parentMissionId, root.id);
    assert.equal(childClaim.mission.engine?.model, "fixed-fixture");
    assert.equal(
      (await routed.context(childClaim.mission.id)).specialist?.freeRoute,
      true,
    );
    await store.finish(childClaim, { status: "succeeded", result: "done" });
    const synthesis = await store.claim("routed-synthesis", 2, 60);
    assert(synthesis);
    assert.equal(synthesis.mission.id, root.id);
    await store.finish(synthesis, { status: "succeeded", result: "done" });
    const staleRoot = await submit("chatgpt", "one"),
      staleClaim = await store.claim("stale", 2, 60);
    assert(staleClaim);
    assert.equal(staleClaim.mission.id, staleRoot.id);
    await assert.rejects(
      routed.plan(staleClaim.mission, [
        { agentId: "iris", objective: "stale config" },
      ]),
      { code: "CONFLICT" },
    );
    await store.finish(staleClaim, { status: "failed", errorCode: "CONFLICT" });
  } finally {
    await admin.query(
      "DELETE FROM nora_runtime.dev_team_settings WHERE account_id=$1",
      [owner],
    );
    await admin.query(
      "DELETE FROM nora_runtime.provider_cooldowns WHERE account_id=$1",
      [owner],
    );
    await admin.query(
      "DELETE FROM nora_runtime.routing_limits WHERE account_id=$1",
      [owner],
    );
  }
}
