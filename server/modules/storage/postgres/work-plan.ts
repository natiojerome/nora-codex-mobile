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
  return r.rows[0]?.data?.plan ?? null;
}
export async function updateWorkPlan(
  pool: Pool,
  mission: Mission,
  revision: number,
  input: WorkPlanInput,
) {
  return transaction(pool, async (db) => {
    const r = await db.query(
      "SELECT id FROM nora_runtime.missions WHERE id=$1 AND status='running' AND attempt=$2 AND lease_until>now() AND NOT cancel_requested AND delegation_parent IS NULL FOR UPDATE",
      [mission.id, mission.attempt],
    );
    if (!r.rowCount)
      throw new DomainError(
        "LEASE_LOST",
        "Seule la coordinatrice active peut actualiser le plan.",
      );
    const current = await readWorkPlan(db, mission.id),
      next = nextWorkPlan(current, revision, input);
    if (next !== current)
      await event(db, mission.id, "work.planUpdated", { plan: next });
    return next;
  });
}
