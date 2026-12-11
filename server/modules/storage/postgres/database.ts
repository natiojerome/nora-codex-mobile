import type { Pool, PoolClient } from "pg";
import {
  DomainError,
  type Mission,
  type Claim,
} from "../../../contracts/mission.js";
export async function transaction<T>(
  pool: Pool,
  work: (db: PoolClient) => Promise<T>,
): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const value = await work(db);
    await db.query("COMMIT");
    return value;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
export function missionRow(row: Record<string, unknown>): Mission {
  return {
    ...(row.work_plan_id ? { workPlanId: String(row.work_plan_id) } : {}),
    ...(row.automation_run_id
      ? { automationRunId: String(row.automation_run_id) }
      : {}),
    ...(row.script_id
      ? { scriptId: row.script_id as "workspace-summary" }
      : {}),
    ...(row.persona
      ? { persona: row.persona as NonNullable<Mission["persona"]> }
      : {}),
    ...(row.delegation_phase
      ? {
          delegationPhase: row.delegation_phase as
            "planned" | "waiting" | "ready",
        }
      : {}),
    ...(row.delegation_parent
      ? { parentMissionId: String(row.delegation_parent) }
      : {}),
    id: String(row.id),
    sessionId: String(row.session_id),
    workspace: String(row.workspace),
    prompt: String(row.prompt),
    ...(row.engine
      ? { engine: row.engine as NonNullable<Mission["engine"]> }
      : {}),
    ...(row.display_prompt
      ? { displayPrompt: String(row.display_prompt) }
      : {}),
    policy: row.policy as Mission["policy"],
    maxAttempts: Number(row.max_attempts),
    attempt: Number(row.attempt),
    status: row.status as Mission["status"],
    version: Number(row.version),
    cancelRequested: row.cancel_requested === true,
    result: row.result === null ? null : String(row.result),
    errorCode: row.error_code === null ? null : String(row.error_code),
    createdAt: new Date(row.created_at as string).toISOString(),
    updatedAt: new Date(row.updated_at as string).toISOString(),
  };
}
export async function load(db: PoolClient, id: string, lock = false) {
  const { rows } = await db.query(
    "SELECT * FROM nora_runtime.missions WHERE id=$1" +
      (lock ? " FOR UPDATE" : ""),
    [id],
  );
  if (!rows[0]) throw new DomainError("NOT_FOUND", "Mission introuvable.");
  return missionRow(rows[0]);
}
export async function authority(db: PoolClient, claim: Claim) {
  const { rows } = await db.query(
    "SELECT * FROM nora_runtime.missions WHERE id=$1 AND status='running' AND lease_token=$2 AND lease_until>now() FOR UPDATE",
    [claim.mission.id, claim.token],
  );
  if (!rows[0])
    throw new DomainError(
      "LEASE_LOST",
      "Le worker ne possède plus cette tentative.",
    );
  return missionRow(rows[0]);
}
export async function event(
  db: PoolClient,
  id: string,
  kind: string,
  data: Record<string, unknown>,
) {
  await db.query(
    "INSERT INTO nora_runtime.events(mission_id,kind,data) VALUES($1,$2,$3)",
    [id, kind, JSON.stringify(data)],
  );
}
