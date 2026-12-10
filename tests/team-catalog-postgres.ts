import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { PostgresDevTeam } from "../server/modules/storage/postgres/dev-team.js";
import { PostgresDelegation } from "../server/modules/storage/postgres/delegation.js";
import { createStore } from "../server/modules/storage/postgres/store.js";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
import { resolveDevTeam } from "../server/core/dev-team-settings.js";
import type { TeamOperation } from "../server/contracts/team.js";
export async function qualifyTeamCatalog(pool: Pool, admin: Pool) {
  const owner = randomUUID(),
    outsider = randomUUID(),
    scope = new RequestProfile(),
    scoped = profilePool(pool, scope),
    team = new PostgresDevTeam(scoped),
    store = createStore(scoped, 1),
    queue = createStore(pool, 1),
    repo = new PostgresDelegation(scoped);
  const run = <T>(id: string, fn: () => Promise<T>) =>
    new Promise<T>((resolve, reject) =>
      scope.run(id, () => void fn().then(resolve, reject)),
    );
  const id = "a-" + randomUUID(),
    base = resolveDevTeam({})[0]!,
    definition = {
      name: "Alex",
      role: "Analyse déléguée",
      avatar: "jules" as const,
      guide: { ...base.guide, mission: "Mission catalogue figée" },
    },
    value = {
      enabled: true,
      personality: "Profil créé",
      toolServices: ["billing"],
      executionPolicy: "read-only" as const,
      skills: ["dev-architecture"],
      definition,
      routing: { mode: "inherit" as const },
    };
  const capacity = (
    await admin.query(
      "SELECT capacity FROM nora_runtime.settings WHERE singleton",
    )
  ).rows[0].capacity;
  try {
    await admin.query(
      "UPDATE nora_runtime.settings SET capacity=2 WHERE singleton",
    );
    await assert.rejects(
      run(owner, () =>
        team.apply(owner, randomUUID(), {
          type: "delete",
          agentId: "principal",
          expectedVersion: 0,
        }),
      ),
      { code: "NOT_FOUND" },
    );
    const key = randomUUID(),
      op: TeamOperation = {
        type: "create",
        agentId: id,
        expectedVersion: 0,
        value,
      };
    let current = await run(owner, () => team.apply(owner, key, op));
    assert.equal(current.version, 1);
    assert(current.agents.some((a) => a.id === id));
    assert.deepEqual(current.agents.find((a) => a.id === id)!.toolServices, [
      "billing",
    ]);
    assert.equal(
      (await run(owner, () => team.apply(owner, key, op))).version,
      1,
    );
    assert.equal(
      (await run(owner, () => team.receipt(owner, key))).applied,
      true,
    );
    await assert.rejects(
      run(owner, () =>
        team.apply(owner, key, {
          ...op,
          value: { ...value, personality: "autre" },
        }),
      ),
      { code: "CONFLICT" },
    );
    assert(
      !(await run(outsider, () => team.read(outsider))).agents.some(
        (a) => a.id === id,
      ),
    );
    assert.equal(
      (await run(outsider, () => team.receipt(owner, key))).applied,
      false,
    );
    await assert.rejects(
      run(outsider, () =>
        team.apply(owner, randomUUID(), {
          ...op,
          agentId: "a-" + randomUUID(),
        }),
      ),
      { code: "42501" },
    );
    const races = await Promise.allSettled(
      ["A", "B"].map((name) =>
        run(owner, () =>
          team.apply(owner, randomUUID(), {
            type: "update",
            agentId: id,
            expectedVersion: 1,
            value: { ...value, definition: { ...definition, name } },
          }),
        ),
      ),
    );
    assert.equal(races.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(races.filter((r) => r.status === "rejected").length, 1);
    current = await run(owner, () => team.read(owner));
    const frozenName = current.agents.find((a) => a.id === id)!.name;
    const engine = {
      provider: "chatgpt" as const,
      model: "fixture",
      effort: null,
    };
    const submit = async (workspace = "one") => {
      const sessionId = randomUUID();
      await run(owner, () => store.createSession(sessionId, workspace, engine));
      return run(owner, () =>
        store.submit(randomUUID(), randomUUID(), {
          sessionId,
          workspace,
          prompt: "Catalogue",
          policy: "workspace-write",
          maxAttempts: 1,
        }),
      );
    };
    const first = await submit(),
      claim = await queue.claim("team-catalog", 2, 60);
    assert(claim);
    assert.equal(claim.mission.id, first.id);
    await run(owner, () =>
      repo.plan(claim.mission, [
        { agentId: id, objective: "Analyser sans outil supplémentaire" },
      ]),
    );
    current = await run(owner, () =>
      team.apply(owner, randomUUID(), {
        type: "update",
        agentId: id,
        expectedVersion: current.version,
        value: {
          ...value,
          executionPolicy: "yolo",
          definition: {
            ...definition,
            name: "Après plan",
            guide: { ...definition.guide, mission: "Mission après plan" },
          },
        },
      }),
    );
    const deleteKey = randomUUID(),
      remove: TeamOperation = {
        type: "delete",
        agentId: id,
        expectedVersion: current.version,
      };
    current = await run(owner, () => team.apply(owner, deleteKey, remove));
    assert(!current.agents.some((a) => a.id === id));
    assert(current.archived.some((a) => a.id === id));
    assert.equal(
      (await run(owner, () => team.apply(owner, deleteKey, remove))).version,
      current.version,
    );
    const second = await submit("two"),
      next = await queue.claim("team-catalog-next", 2, 60);
    assert(next);
    assert.equal(next.mission.id, second.id);
    await assert.rejects(
      run(owner, () =>
        repo.plan(next.mission, [{ agentId: id, objective: "Supprimé" }]),
      ),
      { code: "INVALID" },
    );
    await queue.finish(next, {
      status: "failed",
      errorCode: "FIXTURE_EXPECTED",
    });
    await repo.yield(claim);
    const child = (
      await admin.query(
        "SELECT persona,specialist,policy FROM nora_runtime.missions WHERE delegation_parent=$1",
        [first.id],
      )
    ).rows[0];
    assert.equal(child.policy, "read-only");
    assert.equal(child.specialist.name, frozenName);
    assert.equal(child.specialist.avatar, "jules");
    assert(child.persona.instructions.includes("Mission catalogue figée"));
    assert(!child.persona.instructions.includes("Mission après plan"));
    current = await run(owner, () =>
      team.apply(owner, randomUUID(), {
        type: "restore",
        agentId: id,
        expectedVersion: current.version,
      }),
    );
    assert(current.agents.some((a) => a.id === id && a.name === "Après plan"));
  } finally {
    await admin.query(
      "DELETE FROM nora_runtime.dev_team_operations WHERE account_id IN($1,$2)",
      [owner, outsider],
    );
    await admin.query(
      "DELETE FROM nora_runtime.dev_team_settings WHERE account_id IN($1,$2)",
      [owner, outsider],
    );
    await admin.query(
      "UPDATE nora_runtime.settings SET capacity=$1 WHERE singleton",
      [capacity],
    );
  }
}
