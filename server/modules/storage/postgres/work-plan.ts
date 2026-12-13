import { randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import type { Mission } from "../../../contracts/mission.js";
import { DomainError } from "../../../contracts/mission.js";
import type { WorkPlan, WorkPlanInput } from "../../../contracts/work-plan.js";
import { nextWorkPlan } from "../../../core/work-plan.js";
import { event, transaction } from "./database.js";
export async function readWorkPlan(
  db: Pool | PoolClient,
  id: string,
): Promise<WorkPlan | null> {
  const r = await db.query(
    "SELECT data FROM nora_runtime.events WHERE mission_id=$1 AND kind='work.planUpdated' ORDER BY sequence DESC LIMIT 1",
    [id],
  );
  const data = r.rows[0]?.data;
  return data?.plan
    ? {
        ...data.plan,
        ...(Array.isArray(data.changedTaskIds)
          ? { contributionTaskIds: data.changedTaskIds }
          : {}),
      }
    : null;
}
export async function scopeFor(db: Pool | PoolClient, session: string) {
  const r = await db.query(
    "SELECT id,COALESCE(profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton)) AS owner,project FROM nora_runtime.sessions WHERE id=$1",
    [session],
  );
  const s = r.rows[0];
  if (!s) throw new DomainError("NOT_FOUND", "Conversation introuvable.");
  const project = s.project;
  return {
    owner: s.owner ?? null,
    kind: project ? ("project" as const) : ("conversation" as const),
    key: project ? JSON.stringify([project.accountId, project.id]) : session,
  };
}
export async function listWorkPlans(
  db: Pool | PoolClient,
  session: string,
  before?: string,
) {
  const scope = await scopeFor(db, session);
  const r = await db.query(
    `SELECT id,plan FROM nora_runtime.work_plans
    WHERE profile_id IS NOT DISTINCT FROM $1::uuid AND scope_kind=$2 AND scope_key=$3
    AND ($4::uuid IS NULL OR (created_at,id)<(SELECT created_at,id FROM nora_runtime.work_plans WHERE id=$4 AND profile_id IS NOT DISTINCT FROM $1::uuid AND scope_kind=$2 AND scope_key=$3))
    ORDER BY created_at DESC,id DESC LIMIT 21`,
    [scope.owner, scope.kind, scope.key, before ?? null],
  );
  const linked =
    (
      await db.query(
        "SELECT work_plan_id FROM nora_runtime.missions WHERE session_id=$1 AND status IN ('queued','running') ORDER BY created_at DESC,id DESC LIMIT 1",
        [session],
      )
    ).rows[0]?.work_plan_id ?? null;
  const current =
    (
      await db.query(
        `SELECT plan FROM nora_runtime.work_plans WHERE profile_id IS NOT DISTINCT FROM $1::uuid AND scope_kind=$2 AND scope_key=$3
    AND (id=$4::uuid OR EXISTS(SELECT 1 FROM jsonb_array_elements(plan->'tasks') t WHERE t->>'status' NOT IN ('done','cancelled')))
    ORDER BY (id IS NOT DISTINCT FROM $4::uuid) DESC,updated_at DESC,id DESC LIMIT 1`,
        [scope.owner, scope.kind, scope.key, linked],
      )
    ).rows[0]?.plan ?? null;
  return {
    current,
    reason: current ? (linked === current.id ? "mission" : "updated") : null,
    items: r.rows.slice(0, 20).map((r) => r.plan as WorkPlan),
    next: r.rows.length > 20 ? (r.rows[19].id as string) : null,
  };
}
export async function currentWorkPlan(
  db: Pool | PoolClient,
  missionId: string,
): Promise<WorkPlan | null> {
  const r = await db.query(
    "SELECT session_id,work_plan_id FROM nora_runtime.missions WHERE id=$1",
    [missionId],
  );
  if (!r.rows[0]) throw new DomainError("NOT_FOUND", "Mission introuvable.");
  const s = await scopeFor(db, r.rows[0].session_id);
  const p = await db.query(
    `SELECT plan FROM nora_runtime.work_plans WHERE profile_id IS NOT DISTINCT FROM $1::uuid AND scope_kind=$2 AND scope_key=$3
    AND (id=$4::uuid OR ($4::uuid IS NULL AND EXISTS(SELECT 1 FROM jsonb_array_elements(plan->'tasks') t WHERE t->>'status' NOT IN ('done','cancelled'))))
    ORDER BY updated_at DESC,id DESC LIMIT 1`,
    [s.owner, s.kind, s.key, r.rows[0].work_plan_id],
  );
  return p.rows[0]?.plan ?? null;
}
export async function workPlanHistory(
  db: Pool | PoolClient,
  session: string,
  planId: string,
  before?: number,
) {
  const scope = await scopeFor(db, session);
  const p = await db.query(
    "SELECT id FROM nora_runtime.work_plans WHERE id=$1 AND profile_id IS NOT DISTINCT FROM $2::uuid AND scope_kind=$3 AND scope_key=$4",
    [planId, scope.owner, scope.kind, scope.key],
  );
  if (!p.rowCount)
    throw new DomainError("NOT_FOUND", "Plan introuvable dans ce contexte.");
  const r = await db.query(
    `SELECT revision,mission_id,plan,created_at FROM nora_runtime.work_plan_revisions WHERE plan_id=$1 AND ($2::integer IS NULL OR revision<$2) ORDER BY revision DESC LIMIT 21`,
    [planId, before ?? null],
  );
  return {
    items: r.rows.slice(0, 20).map((r) => ({
      revision: r.revision,
      missionId: r.mission_id,
      plan: r.plan as WorkPlan,
      createdAt: new Date(r.created_at).toISOString(),
    })),
    next: r.rows.length > 20 ? (r.rows[19].revision as number) : null,
  };
}
export async function updateWorkPlan(
  pool: Pool,
  mission: Mission,
  revision: number,
  input: WorkPlanInput,
  planId?: string,
  amend = false,
) {
  return transaction(pool, async (db) => {
    const r = await db.query(
      "SELECT session_id,work_plan_id FROM nora_runtime.missions WHERE id=$1 AND status='running' AND attempt=$2 AND lease_until>now() AND NOT cancel_requested AND delegation_parent IS NULL FOR UPDATE",
      [mission.id, mission.attempt],
    );
    if (!r.rowCount)
      throw new DomainError(
        "LEASE_LOST",
        "Seule la coordinatrice active peut actualiser le plan.",
      );
    const scope = await scopeFor(db, r.rows[0].session_id);
    const target = planId ?? r.rows[0].work_plan_id;
    if (r.rows[0].work_plan_id && target !== r.rows[0].work_plan_id)
      throw new DomainError(
        "CONFLICT",
        "Cette demande est déjà rattachée à un plan. Poursuis l’autre plan dans une autre demande.",
      );
    let current: WorkPlan | null = null;
    let id = target ?? randomUUID();
    if (target) {
      const p = await db.query(
        "SELECT plan FROM nora_runtime.work_plans WHERE id=$1 AND profile_id IS NOT DISTINCT FROM $2::uuid AND scope_kind=$3 AND scope_key=$4 FOR UPDATE",
        [target, scope.owner, scope.kind, scope.key],
      );
      if (!p.rowCount)
        throw new DomainError(
          "NOT_FOUND",
          "Plan introuvable dans ce contexte.",
        );
      current = p.rows[0].plan;
    } else {
      // Old mission journals stay unchanged. Adoption requires that mission's revision.
      const legacy = await readWorkPlan(db, mission.id);
      if (legacy && revision > 0) current = legacy;
    }
    const computed = nextWorkPlan(current, revision, input, amend);
    const next: WorkPlan = { ...computed, id, scope: scope.kind };
    if (!target) {
      await db.query(
        "INSERT INTO nora_runtime.work_plans(id,profile_id,scope_kind,scope_key,plan) VALUES($1,$2,$3,$4,$5)",
        [id, scope.owner, scope.kind, scope.key, JSON.stringify(next)],
      );
      if (current && computed !== current)
        await db.query(
          "INSERT INTO nora_runtime.work_plan_revisions(plan_id,revision,mission_id,plan) VALUES($1,$2,$3,$4)",
          [
            id,
            current.revision,
            mission.id,
            JSON.stringify({ ...current, id, scope: scope.kind }),
          ],
        );
    } else if (computed !== current)
      await db.query(
        "UPDATE nora_runtime.work_plans SET plan=$2,updated_at=now() WHERE id=$1",
        [id, JSON.stringify(next)],
      );
    await db.query(
      "UPDATE nora_runtime.missions SET work_plan_id=$2 WHERE id=$1",
      [mission.id, id],
    );
    if (!target || computed !== current)
      await db.query(
        "INSERT INTO nora_runtime.work_plan_revisions(plan_id,revision,mission_id,plan) VALUES($1,$2,$3,$4)",
        [id, next.revision, mission.id, JSON.stringify(next)],
      );
    const previous = await readWorkPlan(db, mission.id);
    if (previous?.id !== next.id || previous?.revision !== next.revision) {
      const changedTaskIds =
        computed === current
          ? []
          : next.tasks
              .filter((t) => {
                const old = current?.tasks.find((x) => x.id === t.id);
                return (
                  !old ||
                  old.title !== t.title ||
                  old.expected !== t.expected ||
                  old.status !== t.status ||
                  old.result !== t.result
                );
              })
              .map((t) => t.id);
      await event(db, mission.id, "work.planUpdated", {
        plan: next,
        changedTaskIds,
      });
    }
    return next;
  });
}
