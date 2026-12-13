import type { Pool } from "pg";
import { randomUUID } from "node:crypto";
import type {
  Automations,
  Automation,
  AutomationDraft,
  AutomationRun,
  AutomationOutbox,
  PendingAutomation,
} from "../../../contracts/automations.js";
import { DomainError } from "../../../contracts/mission.js";
import { nextOccurrence, validateAutomation } from "../../../core/schedule.js";
import { transaction } from "./database.js";
const iso = (v: unknown) => new Date(v as string).toISOString();
function task(row: Record<string, unknown>): Automation {
  return {
    ...(row.definition as AutomationDraft),
    id: String(row.id),
    version: Number(row.version),
    workspace: String(row.workspace),
    nextAt: row.next_at ? iso(row.next_at) : null,
    unread: Number(row.unread ?? 0),
  };
}
export class PostgresAutomations implements Automations, AutomationOutbox {
  constructor(private readonly pool: Pool) {}
  async list(owner: string) {
    const r = await this.pool.query(
      "SELECT a.*,(SELECT count(*)::int FROM nora_runtime.automation_runs r JOIN nora_runtime.missions m ON m.id=r.mission_id WHERE r.task_id=a.id AND r.seen_at IS NULL AND (r.definition->>'notify')::boolean AND m.status NOT IN('queued','running')) AS unread FROM nora_runtime.automations a WHERE a.account_id=$1 ORDER BY a.archived,a.updated_at DESC,a.id LIMIT 50",
      [owner],
    );
    return r.rows.map(task);
  }
  async get(owner: string, id: string, before?: string) {
    const r = await this.pool.query(
      "SELECT * FROM nora_runtime.automations WHERE id=$1 AND account_id=$2",
      [id, owner],
    );
    if (!r.rows[0]) throw new DomainError("NOT_FOUND", "Tâche introuvable.");
    const runs = await this.pool.query(
      "SELECT r.*,m.status AS mission_status,m.result,m.error_code FROM nora_runtime.automation_runs r LEFT JOIN nora_runtime.missions m ON m.id=r.mission_id WHERE r.task_id=$1 AND r.account_id=$2 AND ($3::uuid IS NULL OR (r.created_at,r.id)<(SELECT created_at,id FROM nora_runtime.automation_runs WHERE id=$3 AND task_id=$1 AND account_id=$2)) ORDER BY r.created_at DESC,r.id DESC LIMIT 51",
      [id, owner, before ?? null],
    );
    const selected = task(r.rows[0]);
    if (
      selected.schedule &&
      selected.nextAt &&
      selected.active &&
      !selected.archived
    ) {
      const second = nextOccurrence(
        selected.schedule,
        new Date(selected.nextAt),
      );
      selected.upcoming = [
        selected.nextAt,
        second,
        nextOccurrence(selected.schedule, new Date(second)),
      ];
    }
    return {
      task: selected,
      next: runs.rows.length > 50 ? runs.rows[49].id : null,
      runs: runs.rows.slice(0, 50).map((r) => ({
        id: r.id,
        taskId: r.task_id,
        version: r.version,
        scheduledAt: iso(r.scheduled_at),
        status: r.mission_status ?? r.status,
        reason: r.reason,
        missionId: r.mission_id,
        result: r.result ?? null,
        errorCode: r.error_code ?? null,
        createdAt: iso(r.created_at),
        seenAt: r.seen_at ? iso(r.seen_at) : null,
      })) as AutomationRun[],
    };
  }
  async put(
    owner: string,
    id: string,
    version: number,
    value: AutomationDraft,
  ) {
    validateAutomation(value);
    return transaction(this.pool, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "automation-profile:" + owner,
      ]);
      const old = await db.query(
        "SELECT * FROM nora_runtime.automations WHERE id=$1 FOR UPDATE",
        [id],
      );
      if (old.rows[0] && old.rows[0].account_id !== owner)
        throw new DomainError("NOT_FOUND", "Tâche introuvable.");
      if ((old.rows[0]?.version ?? 0) !== version)
        throw new DomainError(
          "CONFLICT",
          "La tâche a changé. Relis-la avant d’enregistrer.",
        );
      // UUID creation is the operation key; an uncertain creation is read back, never duplicated.
      if (
        !old.rows[0] &&
        (
          await db.query(
            "SELECT count(*)::int AS n FROM nora_runtime.automations WHERE account_id=$1",
            [owner],
          )
        ).rows[0].n >= 50
      )
        throw new DomainError("CONFLICT", "Limite de 50 tâches atteinte.");
      const s = await db.query(
        "SELECT workspace FROM nora_runtime.sessions WHERE id=$1 AND NOT internal AND deleted_at IS NULL AND COALESCE(profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton))=$2",
        [value.sessionId, owner],
      );
      const oldTask = old.rows[0];
      const sameTarget = oldTask?.definition.sessionId === value.sessionId;
      const disabling =
        !!oldTask && sameTarget && (!value.active || value.archived);
      if (
        s.rows[0] &&
        oldTask &&
        sameTarget &&
        s.rows[0].workspace !== oldTask.workspace &&
        !disabling
      )
        throw new DomainError(
          "CONFLICT",
          "Le dossier du fil a changé. Choisis un autre fil ou recrée cette tâche.",
        );
      if (!s.rows[0] && !disabling)
        throw new DomainError(
          "NOT_FOUND",
          "Choisis une conversation existante de ce profil.",
        );
      const definition = {
        ...value,
        name: value.name.trim(),
        prompt: value.prompt.trim(),
      };
      const next = value.schedule
        ? nextOccurrence(value.schedule, new Date())
        : null;
      const r = await db.query(
        "INSERT INTO nora_runtime.automations(id,account_id,version,definition,workspace,next_at,active,archived) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(id) DO UPDATE SET version=EXCLUDED.version,definition=EXCLUDED.definition,workspace=EXCLUDED.workspace,next_at=EXCLUDED.next_at,active=EXCLUDED.active,archived=EXCLUDED.archived,updated_at=now() RETURNING *",
        [
          id,
          owner,
          version + 1,
          JSON.stringify(definition),
          disabling ? oldTask.workspace : s.rows[0].workspace,
          next,
          value.active,
          value.archived,
        ],
      );
      // Reconfiguring or pausing must not dispatch an old outbox snapshot later.
      await db.query(
        "UPDATE nora_runtime.automation_runs SET status='skipped',reason='DEFINITION_CHANGED' WHERE task_id=$1 AND status='pending'",
        [id],
      );
      return task(r.rows[0]);
    });
  }
  async run(owner: string, id: string, key: string) {
    return transaction(this.pool, async (db) => {
      const r = await db.query(
          "SELECT * FROM nora_runtime.automations WHERE id=$1 AND account_id=$2 FOR UPDATE",
          [id, owner],
        ),
        a = r.rows[0];
      if (!a) throw new DomainError("NOT_FOUND", "Tâche introuvable.");
      const old = await db.query(
        "SELECT id FROM nora_runtime.automation_runs WHERE task_id=$1 AND manual_key=$2",
        [id, key],
      );
      if (old.rows[0]) return { id: String(old.rows[0].id) };
      if (a.archived)
        throw new DomainError(
          "CONFLICT",
          "Restaure la tâche avant de l’exécuter.",
        );
      const busy = await db.query(
        "SELECT 1 FROM nora_runtime.automation_runs r LEFT JOIN nora_runtime.missions m ON m.id=r.mission_id WHERE r.task_id=$1 AND (r.status='pending' OR m.status IN('queued','running','needs_reconciliation')) LIMIT 1",
        [id],
      );
      if (busy.rowCount)
        throw new DomainError(
          "CONFLICT",
          "Une occurrence est déjà en cours ou à vérifier.",
        );
      const run = randomUUID();
      await db.query(
        "INSERT INTO nora_runtime.automation_runs(id,task_id,account_id,version,definition,scheduled_at,status,manual_key) VALUES($1,$2,$3,$4,$5,now(),'pending',$6)",
        [
          run,
          id,
          owner,
          a.version,
          JSON.stringify({ ...a.definition, workspace: a.workspace }),
          key,
        ],
      );
      return { id: run };
    });
  }
  async seen(owner: string, id: string, allForTask = false) {
    if (allForTask) {
      const task = await this.pool.query(
        "SELECT id FROM nora_runtime.automations WHERE id=$1 AND account_id=$2",
        [id, owner],
      );
      if (!task.rowCount)
        throw new DomainError("NOT_FOUND", "Tâche introuvable.");
      await this.pool.query(
        "UPDATE nora_runtime.automation_runs SET seen_at=COALESCE(seen_at,now()) WHERE task_id=$1 AND account_id=$2",
        [id, owner],
      );
      return { ok: true as const };
    }
    const r = await this.pool.query(
      "UPDATE nora_runtime.automation_runs SET seen_at=COALESCE(seen_at,now()) WHERE id=$1 AND account_id=$2 RETURNING id",
      [id, owner],
    );
    if (!r.rowCount)
      throw new DomainError("NOT_FOUND", "Occurrence introuvable.");
    return { ok: true as const };
  }
  async tick(now = new Date()) {
    return transaction(this.pool, async (db) => {
      const gate = await db.query(
        "SELECT pg_try_advisory_xact_lock(hashtextextended('nora-automations-clock-v1',0)) AS locked",
      );
      if (!gate.rows[0].locked) return 0;
      const due = await db.query(
        "SELECT * FROM nora_runtime.automations WHERE active AND NOT archived AND next_at<=$1 ORDER BY next_at,id LIMIT 20 FOR UPDATE SKIP LOCKED",
        [now],
      );
      for (const a of due.rows) {
        const busy = await db.query(
          "SELECT 1 FROM nora_runtime.automation_runs r LEFT JOIN nora_runtime.missions m ON m.id=r.mission_id WHERE r.task_id=$1 AND (r.status='pending' OR m.status IN('queued','running','needs_reconciliation')) LIMIT 1",
          [a.id],
        );
        const expired =
          now.getTime() - new Date(a.next_at).getTime() > 86400000;
        const skip = expired || !!busy.rowCount;
        await db.query(
          "INSERT INTO nora_runtime.automation_runs(id,task_id,account_id,version,definition,scheduled_at,status,reason) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING",
          [
            randomUUID(),
            a.id,
            a.account_id,
            a.version,
            JSON.stringify({ ...a.definition, workspace: a.workspace }),
            a.next_at,
            skip ? "skipped" : "pending",
            expired ? "MISSED_TOO_OLD" : busy.rowCount ? "OVERLAP" : null,
          ],
        );
        await db.query(
          "UPDATE nora_runtime.automations SET next_at=$2 WHERE id=$1",
          [a.id, nextOccurrence(a.definition.schedule, now)],
        );
      }
      return due.rowCount ?? 0;
    });
  }
  async pending(): Promise<PendingAutomation[]> {
    return transaction(this.pool, async (db) => {
      const r = await db.query(
        "SELECT id,account_id,task_id,definition FROM nora_runtime.automation_runs WHERE status='pending' ORDER BY dispatch_checked_at,created_at,id LIMIT 20 FOR UPDATE SKIP LOCKED",
      );
      if (r.rows.length)
        await db.query(
          "UPDATE nora_runtime.automation_runs SET dispatch_checked_at=clock_timestamp() WHERE id=ANY($1::uuid[])",
          [r.rows.map((row) => row.id)],
        );
      return r.rows.map((row) => ({
        id: row.id,
        owner: row.account_id,
        taskId: row.task_id,
        definition: row.definition,
      }));
    });
  }
  async block(id: string, code: string) {
    await this.pool.query(
      "UPDATE nora_runtime.automation_runs SET status='blocked',reason=$2 WHERE id=$1 AND status='pending'",
      [id, code],
    );
  }
}
