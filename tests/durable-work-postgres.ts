import { overview } from "../server/modules/storage/postgres/overview.js";
import { buildApi } from "../server/interfaces/http/api.js";
import type { Missions } from "../server/application/missions.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type { Mission } from "../server/contracts/mission.js";
import { PostgresDelegation } from "../server/modules/storage/postgres/delegation.js";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
export async function qualifyDurableWork(
  pool: Pool,
  admin: Pool,
  missions: Missions,
) {
  const owner = randomUUID(),
    outsider = randomUUID(),
    project = {
      accountId: randomUUID(),
      id: randomUUID(),
      name: "Projet partagé",
    };
  const scope = new RequestProfile(),
    scoped = profilePool(pool, scope),
    repo = new PostgresDelegation(scoped);
  const run = <T>(owner: string, fn: () => Promise<T>) =>
    new Promise<T>((resolve, reject) =>
      scope.run(owner, () => void fn().then(resolve, reject)),
    );
  const make = async (
    profile: string,
    p: object | null,
    session: string = randomUUID(),
  ) => {
    const id = randomUUID();
    await admin.query(
      "INSERT INTO nora_runtime.sessions(id,workspace,profile_id,project) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
      [session, id, profile, p ? JSON.stringify(p) : null],
    );
    await admin.query(
      "INSERT INTO nora_runtime.missions(id,session_id,workspace,prompt,policy,max_attempts,status,attempt,worker_id,lease_token,lease_until) VALUES($1,$2,$3,'fixture','workspace-write',1,'running',1,'fixture',$4,now()+interval '10 minutes')",
      [id, session, id, randomUUID()],
    );
    return { id, sessionId: session, attempt: 1 } as Mission;
  };
  const first = await make(owner, project),
    second = await make(owner, project),
    other = await make(outsider, project),
    privateTurn = await make(owner, null);
  const input = {
    objective: "Livrer un résultat en plusieurs échanges",
    tasks: [
      {
        id: "construire",
        title: "Construire",
        expected: "Résultat utilisable",
        status: "pending" as const,
        result: "",
      },
    ],
  };
  const p1 = await run(owner, () => repo.updateWorkPlan(first, 0, input));
  assert(p1.id);
  assert.equal(p1.scope, "project");
  assert.equal(
    (await run(owner, () => repo.context(second.id))).currentWorkPlan?.id,
    p1.id,
  );
  assert.equal(
    (await run(owner, () => repo.context(second.id))).workPlan,
    null,
  );
  const p2 = await run(owner, () =>
    repo.updateWorkPlan(
      second,
      1,
      {
        ...input,
        tasks: [
          { ...input.tasks[0]!, status: "done", result: "Résultat vérifié" },
        ],
      },
      p1.id,
    ),
  );
  assert.equal(p2.revision, 2);
  assert.equal(p2.id, p1.id);
  assert.equal(
    (await run(owner, () => repo.context(first.id))).workPlan?.revision,
    1,
  );
  assert.equal(
    (await run(owner, () => repo.context(first.id))).currentWorkPlan?.revision,
    2,
  );
  await admin.query(
    "UPDATE nora_runtime.missions SET status='succeeded' WHERE id=$1",
    [second.id],
  );
  const sameSession = await make(owner, project, second.sessionId);
  // Completed plans are consulted in the common list; an explicit ID can reopen a task.
  const reopen = {
    ...input,
    tasks: [
      {
        ...input.tasks[0]!,
        status: "doing" as const,
        result: "Une précision demandée",
      },
    ],
  };
  const race = await Promise.allSettled([
    run(owner, () => repo.updateWorkPlan(first, 2, reopen, p1.id)),
    run(owner, () =>
      repo.updateWorkPlan(
        sameSession,
        2,
        {
          ...input,
          tasks: [
            {
              ...input.tasks[0]!,
              status: "blocked",
              result: "Accès à préciser",
            },
          ],
        },
        p1.id,
      ),
    ),
  ]);
  assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(race.filter((r) => r.status === "rejected").length, 1);
  const list = await run(owner, () => repo.workPlans(second.sessionId));
  assert.equal(list.items.length, 1);
  assert.equal(list.items[0]?.revision, 3);
  assert.equal(
    (await run(outsider, () => repo.workPlans(other.sessionId))).items.length,
    0,
  );
  await assert.rejects(() => run(outsider, () => repo.context(first.id)), {
    code: "NOT_FOUND",
  });
  await assert.rejects(
    () => run(outsider, () => repo.updateWorkPlan(other, 3, input, p1.id)),
    { code: "NOT_FOUND" },
  );
  await assert.rejects(
    () => run(owner, () => repo.updateWorkPlan(privateTurn, 3, input, p1.id)),
    { code: "NOT_FOUND" },
  );
  const another = await make(owner, project);
  const twoTasks = {
    ...input,
    objective: "Un autre objectif",
    tasks: [
      ...input.tasks,
      {
        id: "publier",
        title: "Publier",
        expected: "Accessible",
        status: "pending" as const,
        result: "",
      },
    ],
  };
  const anotherPlan = await run(owner, () =>
    repo.updateWorkPlan(another, 0, twoTasks),
  );
  await run(owner, () =>
    repo.updateWorkPlan(
      another,
      1,
      {
        ...twoTasks,
        tasks: twoTasks.tasks.map((t, i) =>
          i === 0 ? { ...t, status: "done", result: "Vérifié" } : t,
        ),
      },
      anotherPlan.id,
    ),
  );
  assert.deepEqual(
    (await run(owner, () => repo.context(another.id))).workPlan
      ?.contributionTaskIds,
    ["construire"],
  );
  assert.equal(
    (await run(owner, () => repo.workPlans(second.sessionId))).items.length,
    2,
  );
  const selectedPlan = (await run(owner, () =>
    repo.readWorkPlans(second.id, p1.id),
  )) as { plan: { id: string; revision: number } };
  assert.equal(selectedPlan.plan.id, p1.id);
  assert.equal(selectedPlan.plan.revision, 3);
  await assert.rejects(
    () => run(outsider, () => repo.readWorkPlans(other.id, p1.id)),
    { code: "NOT_FOUND" },
  );
  await assert.rejects(
    () => run(owner, () => repo.updateWorkPlan(another, 3, input, p1.id)),
    { code: "CONFLICT" },
  );
  const history = await run(owner, () =>
    repo.workPlanHistory(second.sessionId, p1.id!),
  );
  assert.deepEqual(
    history.items.map((h) => h.revision),
    [3, 2, 1],
  );
  assert.equal(history.items[2]?.plan.tasks[0]?.status, "pending");
  assert.equal(history.items[1]?.missionId, second.id);
  const reopened = new PostgresDelegation(scoped);
  assert.equal(
    (await run(owner, () => reopened.workPlanHistory(second.sessionId, p1.id!)))
      .items.length,
    3,
  );
  await admin.query(
    "UPDATE nora_runtime.missions SET lease_until=now()-interval '1 second' WHERE id=$1",
    [first.id],
  );
  await assert.rejects(
    () => run(owner, () => repo.updateWorkPlan(first, 3, input, p1.id)),
    { code: "LEASE_LOST" },
  );
  const single = await run(owner, () =>
    repo.updateWorkPlan(privateTurn, 0, input),
  );
  assert.equal(single.scope, "conversation");
  await admin.query(
    "UPDATE nora_runtime.missions SET status='succeeded' WHERE id=$1",
    [privateTurn.id],
  );
  const followup = await make(owner, null, privateTurn.sessionId);
  assert.equal(
    (await run(owner, () => repo.context(followup.id))).currentWorkPlan?.id,
    single.id,
  );
  const unrelated = await make(owner, null);
  assert.equal(
    (await run(owner, () => repo.context(unrelated.id))).currentWorkPlan,
    null,
  );
  const portal = overview(scoped, async () => ({ database: true }));
  const key = randomUUID();
  await admin.query(
    "INSERT INTO nora_runtime.requests(key,fingerprint,mission_id) VALUES($1,$2,$3)",
    [key, "a".repeat(64), first.id],
  );
  assert.equal(
    (await run(owner, () => portal.receipt(key))).mission?.id,
    first.id,
  );
  assert.equal(
    (await run(outsider, () => portal.receipt(key))).status,
    "unknown",
  );
  const rev = await run(owner, () => portal.revision(first.sessionId));
  assert.equal(rev.revision.length, 32);
  await assert.rejects(() =>
    run(outsider, () => portal.revision(first.sessionId)),
  );
  const api = buildApi(missions, {
    overview: portal,
    delegation: repo,
    profileScope: scope,
    token: "synthetic-work-plan-auth-token-32-bytes",
    bodyBytes: 65536,
    pageSize: 20,
    health: async () => {},
  });
  try {
    const headers = {
      authorization: "Bearer synthetic-work-plan-auth-token-32-bytes",
      "x-nora-profile": owner,
    };
    for (const mode of ["search", "today", "files"]) {
      const result = await api.inject({
        method: "POST",
        url: "/v1/lookup",
        headers,
        payload: { mode, q: "fixture", project: project.id },
      });
      assert.equal(result.statusCode, 200, result.body);
      const items = result.json().items;
      assert(!items.some((row: { ref: string }) => row.ref === other.id));
      if (mode !== "files")
        assert(items.some((row: { ref: string }) => row.ref === first.id));
    }
    const list = await api.inject({
      method: "GET",
      url: `/v1/sessions/${second.sessionId}/work-plans`,
      headers,
    });
    assert.equal(list.statusCode, 200);
    assert.equal(list.json().items.length, 2);
    const old = randomUUID(),
      scopeKey = JSON.stringify([project.accountId, project.id]);
    for (let i = 0; i < 21; i++) {
      const id = i === 0 ? old : randomUUID();
      await admin.query(
        "INSERT INTO nora_runtime.work_plans(id,profile_id,scope_kind,scope_key,plan,created_at,updated_at) VALUES($1,$2,'project',$3,$4,now()+($5::int*interval '1 second'),now()+($6::int*interval '1 second'))",
        [
          id,
          owner,
          scopeKey,
          JSON.stringify({ ...input, id, revision: 1, scope: "project" }),
          i,
          i === 0 ? 100 : i,
        ],
      );
    }
    const observer = await make(owner, project);
    const selected = await run(owner, () => repo.workPlans(observer.sessionId));
    assert(!selected.items.some((p) => p.id === old));
    assert.equal(selected.current.id, old);
    await admin.query(
      "DELETE FROM nora_runtime.work_plans WHERE profile_id=$1 AND scope_key=$2 AND NOT (id=ANY($3::uuid[]))",
      [owner, scopeKey, list.json().items.map((p: { id: string }) => p.id)],
    );
    const history = await api.inject({
      method: "GET",
      url: `/v1/sessions/${second.sessionId}/work-plans/${p1.id}`,
      headers,
    });
    assert.equal(history.statusCode, 200);
    assert.equal(history.json().items.length, 3);
    assert.equal(
      (
        await api.inject({
          method: "GET",
          url: `/v1/sessions/${second.sessionId}/work-plans`,
          headers: { ...headers, "x-nora-profile": outsider },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await api.inject({
          method: "GET",
          url: `/v1/sessions/${second.sessionId}/work-plans/${p1.id}?before=bad`,
          headers,
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await api.inject({
          method: "GET",
          url: `/v1/sessions/${second.sessionId}/work-plans`,
        })
      ).statusCode,
      401,
    );
  } finally {
    await api.close();
  }
}
