import { advanceDelegations } from "./delegation.js";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type {
  AttemptOutcome,
  Claim,
  EngineCheckpoint,
} from "../../../contracts/mission.js";
import { mayContinue, interruptionCodes } from "../../../core/continuation.js";
import { unknownExternalActions, missionCheckpoint } from "./interruption.js";
import { transaction, authority, event, missionRow } from "./database.js";
export class PostgresQueue {
  constructor(
    private readonly pool: Pool,
    private readonly retryDelayMs: number,
    private readonly maxAttempts = 3,
  ) {}
  async claim(
    worker: string,
    capacity: number,
    leaseSeconds: number,
  ): Promise<Claim | null> {
    return transaction(this.pool, async (db) => {
      // A short installation-wide gate makes capacity and workspace checks atomic across workers.
      const gate = await db.query(
        "SELECT pg_try_advisory_xact_lock(hashtextextended('nora-runtime-queue-v1',0)) AS locked",
      );
      if (!gate.rows[0].locked) return null;
      const expired = await db.query(
        "SELECT m.*,s.checkpoint FROM nora_runtime.missions m JOIN nora_runtime.sessions s ON s.id=m.session_id WHERE m.status='running' AND m.lease_until<=now() FOR UPDATE OF m",
      );
      for (const row of expired.rows) {
        const m = missionRow(row);
        const status = (await unknownExternalActions(db, m.id))
          ? "needs_reconciliation"
          : m.cancelRequested
            ? "cancelled"
            : mayContinue(
                  m,
                  m.attempt,
                  await missionCheckpoint(db, m.id, row.checkpoint ?? null),
                )
              ? "queued"
              : "failed";
        await db.query(
          "UPDATE nora_runtime.missions SET status=$2,worker_id=null,lease_token=null,lease_until=null,error_code='LEASE_EXPIRED',available_at=now(),version=version+1,updated_at=now() WHERE id=$1",
          [m.id, status],
        );
        await db.query(
          "UPDATE nora_runtime.attempts SET status='interrupted',error_code='LEASE_EXPIRED',finished_at=now() WHERE mission_id=$1 AND number=$2",
          [m.id, m.attempt],
        );
        await event(db, m.id, "attempt.leaseExpired", {
          attempt: m.attempt,
          nextStatus: status,
        });
      }
      await advanceDelegations(db);
      const count = await db.query(
        "SELECT count(*)::int AS n FROM nora_runtime.missions WHERE status='running'",
      );
      const limits = await db.query(
        "SELECT capacity FROM nora_runtime.settings WHERE singleton",
      );
      if (
        count.rows[0].n >= Math.min(capacity, Number(limits.rows[0].capacity))
      )
        return null;
      const { rows } = await db.query(
        "SELECT m.*,s.checkpoint,COALESCE(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton)) AS account_id FROM nora_runtime.missions m JOIN nora_runtime.sessions s ON s.id=m.session_id WHERE m.status='queued' AND NOT m.cancel_requested AND m.available_at<=now() AND (m.script_id IS NOT NULL OR NOT EXISTS(SELECT 1 FROM nora_runtime.provider_cooldowns cooldown WHERE cooldown.account_id=COALESCE(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton)) AND cooldown.provider=m.engine->>'provider' AND cooldown.until_at>now())) AND NOT EXISTS(SELECT 1 FROM nora_runtime.routing_limits lim WHERE lim.account_id=COALESCE(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton)) AND (m.script_id IS NULL AND COALESCE(m.engine->>'provider','unknown')<>'chatgpt' AND lim.api_attempts_per_day IS NOT NULL AND (SELECT count(*) FROM nora_runtime.routing_reservations res WHERE res.account_id=lim.account_id AND res.day=(now() AT TIME ZONE 'UTC')::date)>=lim.api_attempts_per_day OR m.specialist->>'paidRoute'='true' AND NOT lim.allow_paid_routing)) AND NOT EXISTS(SELECT 1 FROM nora_runtime.missions parent WHERE parent.session_id=m.session_id AND parent.id<>m.id AND parent.delegation_phase IS NOT NULL AND parent.status IN ('queued','running')) AND NOT EXISTS(SELECT 1 FROM nora_runtime.missions active WHERE (active.status='running' AND (active.policy='yolo' OR m.policy='yolo' OR active.workspace=m.workspace OR active.session_id=m.session_id) OR active.status='needs_reconciliation' AND (active.policy='yolo' OR m.policy='yolo' OR active.session_id=m.session_id OR active.workspace=m.workspace AND m.policy<>'read-only'))) ORDER BY m.available_at,m.created_at,m.id LIMIT 1 FOR UPDATE OF m",
        [],
      );
      if (!rows[0]) return null;
      const token = randomUUID(),
        id = String(rows[0].id);
      const claimed = await db.query(
        "UPDATE nora_runtime.missions SET status='running',max_attempts=CASE WHEN attempt=0 AND policy='read-only' THEN least($5::int,COALESCE((SELECT lim.read_only_attempts FROM nora_runtime.routing_limits lim WHERE lim.account_id=$6::uuid),max_attempts)) ELSE max_attempts END,attempt=attempt+1,worker_id=$2,lease_token=$3,lease_until=now()+$4*interval '1 second',error_code=null,version=version+1,updated_at=now() WHERE id=$1 RETURNING *",
        [
          id,
          worker,
          token,
          leaseSeconds,
          this.maxAttempts,
          rows[0].account_id ?? null,
        ],
      );
      const mission = missionRow(claimed.rows[0]);
      if (
        rows[0].account_id &&
        !mission.scriptId &&
        mission.engine?.provider !== "chatgpt"
      )
        await db.query(
          "INSERT INTO nora_runtime.routing_reservations(mission_id,attempt,account_id) VALUES($1,$2,$3)",
          [id, mission.attempt, rows[0].account_id],
        );
      await db.query(
        "INSERT INTO nora_runtime.attempts(mission_id,number,token,status,worker_id) VALUES($1,$2,$3,'running',$4)",
        [id, mission.attempt, token, worker],
      );
      await event(db, id, "attempt.started", { attempt: mission.attempt });
      return {
        mission,
        token,
        checkpoint:
          rows[0].attempt > 0
            ? await missionCheckpoint(
                db,
                id,
                rows[0].checkpoint as EngineCheckpoint | null,
              )
            : (rows[0].checkpoint as EngineCheckpoint | null),
      };
    });
  }
  async heartbeat(claim: Claim, leaseSeconds: number) {
    return transaction(this.pool, async (db) => {
      const m = await authority(db, claim);
      await db.query(
        "UPDATE nora_runtime.missions SET lease_until=now()+$2*interval '1 second' WHERE id=$1",
        [m.id, leaseSeconds],
      );
      return { cancelRequested: m.cancelRequested };
    });
  }
  async checkpoint(claim: Claim, value: EngineCheckpoint) {
    await transaction(this.pool, async (db) => {
      const m = await authority(db, claim);
      await db.query(
        "UPDATE nora_runtime.sessions SET checkpoint=$2 WHERE id=$1",
        [m.sessionId, JSON.stringify(value)],
      );
      await event(db, m.id, "attempt.checkpoint", { ...value });
    });
  }
  async record(claim: Claim, kind: string, data: Record<string, unknown>) {
    await transaction(this.pool, async (db) => {
      await authority(db, claim);
      await event(db, claim.mission.id, kind, data);
    });
  }
  async finish(claim: Claim, outcome: AttemptOutcome) {
    await transaction(this.pool, async (db) => {
      const m = await authority(db, claim);
      const requested = m.cancelRequested;
      const unknown = await unknownExternalActions(db, m.id);
      const checkpoint = await missionCheckpoint(
        db,
        m.id,
        (
          await db.query(
            "SELECT checkpoint FROM nora_runtime.sessions WHERE id=$1",
            [m.sessionId],
          )
        ).rows[0]?.checkpoint ?? null,
      );
      const initial = unknown
        ? "needs_reconciliation"
        : requested
          ? "cancelled"
          : outcome.status;
      const retry =
        initial === "failed" &&
        outcome.status !== "succeeded" &&
        interruptionCodes.has(outcome.errorCode) &&
        mayContinue(m, m.attempt, checkpoint);
      const status = retry ? "queued" : initial;
      await db.query(
        "UPDATE nora_runtime.missions SET status=$2,result=$3,error_code=$4,lease_until=null,lease_token=null,worker_id=null,available_at=now()+$5*interval '1 millisecond',version=version+1,updated_at=now() WHERE id=$1",
        [
          m.id,
          status,
          outcome.status === "succeeded" && status === "succeeded"
            ? outcome.result
            : null,
          unknown
            ? "EXTERNAL_TOOL_OUTCOME_UNKNOWN"
            : requested
              ? "CANCEL_REQUESTED"
              : outcome.status === "succeeded"
                ? null
                : outcome.errorCode,
          retry ? this.retryDelayMs : 0,
        ],
      );
      await db.query(
        "UPDATE nora_runtime.attempts SET status=$3,error_code=$4,finished_at=now() WHERE mission_id=$1 AND number=$2",
        [
          m.id,
          m.attempt,
          initial,
          outcome.status === "succeeded" ? null : outcome.errorCode,
        ],
      );
      if (m.scriptId && outcome.status === "succeeded" && !requested)
        await db.query(
          "UPDATE nora_runtime.sessions SET checkpoint=CASE WHEN checkpoint IS NULL THEN NULL ELSE jsonb_set(checkpoint,'{recoveryPending}','true'::jsonb) END WHERE id=$1",
          [m.sessionId],
        );
      await event(db, m.id, "attempt.finished", {
        attempt: m.attempt,
        status: initial,
        nextStatus: status,
      });
    });
  }
}
