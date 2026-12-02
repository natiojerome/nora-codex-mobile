import type { Pool } from "pg";
import { randomUUID } from "node:crypto";
import type {
  DomainEvent,
  EventRule,
  EventRuleDraft,
  EventRules,
  EventRouter,
  EventDelivery,
} from "../../../contracts/event-rules.js";
import { DomainError } from "../../../contracts/mission.js";
import {
  validateEventRule,
  eventRefusal,
  eventPrompt,
} from "../../../core/internal-events.js";
import { transaction } from "./database.js";
const iso = (v: unknown) => new Date(v as string).toISOString();
function rule(r: Record<string, unknown>): EventRule {
  return {
    ...(r.definition as EventRuleDraft),
    id: String(r.id),
    version: Number(r.version),
    armedAt: iso(r.armed_at),
    lastTriggeredAt: r.last_triggered_at ? iso(r.last_triggered_at) : null,
  };
}
function envelope(r: Record<string, unknown>): DomainEvent {
  return {
    specversion: "1.0",
    id: String(r.id),
    source: r.webhook_source_id ? "urn:nora:webhooks" : "urn:nora:missions",
    type: (r.webhook_source_id
      ? "nora.webhook.received"
      : "nora.mission." + r.status) as DomainEvent["type"],
    subject: String(r.webhook_source_id ?? r.mission_id),
    time: iso(r.created_at),
    datacontenttype: "application/json",
    data: {
      missionId: r.mission_id ? String(r.mission_id) : null,
      sessionId: r.session_id ? String(r.session_id) : null,
      taskId: r.task_id ? String(r.task_id) : null,
      status: r.status as DomainEvent["data"]["status"],
      attempt: Number(r.attempt),
      rootId: String(r.root_id),
      taskPath: r.task_path as string[],
      ...(r.webhook_source_id
        ? {
            webhook: {
              sourceId: String(r.webhook_source_id),
              eventType: String(r.webhook_type),
              resourceId: r.webhook_resource_id as string | null,
            },
          }
        : {}),
    },
  };
}
export class PostgresEventRules implements EventRules, EventRouter {
  constructor(private readonly pool: Pool) {}
  async list(owner: string) {
    return (
      await this.pool.query(
        "SELECT * FROM nora_runtime.event_rules WHERE account_id=$1 ORDER BY (definition->>'archived')::boolean,armed_at DESC,id LIMIT 50",
        [owner],
      )
    ).rows.map(rule);
  }
  async get(owner: string, id: string) {
    const r = await this.pool.query(
      "SELECT * FROM nora_runtime.event_rules WHERE id=$1 AND account_id=$2",
      [id, owner],
    );
    if (!r.rows[0]) throw new DomainError("NOT_FOUND", "Règle introuvable.");
    const history = await this.pool.query(
      "SELECT e.*,d.rule_version,d.status AS delivery_status,d.reason,d.run_id,d.created_at AS delivery_at,COALESCE(m.status,r.status) AS run_status FROM nora_runtime.event_deliveries d JOIN nora_runtime.domain_events e ON e.id=d.event_id LEFT JOIN nora_runtime.automation_runs r ON r.id=d.run_id LEFT JOIN nora_runtime.missions m ON m.id=r.mission_id WHERE d.rule_id=$1 AND d.account_id=$2 ORDER BY d.created_at DESC,d.event_id DESC LIMIT 50",
      [id, owner],
    );
    return {
      rule: rule(r.rows[0]),
      deliveries: history.rows.map((r) => ({
        event: envelope(r),
        ruleVersion: r.rule_version,
        status: r.delivery_status,
        reason: r.reason,
        runId: r.run_id,
        runStatus: r.run_status,
        createdAt: iso(r.delivery_at),
      })) as EventDelivery[],
    };
  }
  async put(owner: string, id: string, version: number, value: EventRuleDraft) {
    validateEventRule(value);
    if (value.source.kind === "task" && value.source.id === value.targetTaskId)
      throw new DomainError(
        "INVALID",
        "La source et la cible doivent être différentes.",
      );
    return transaction(this.pool, async (db) => {
      await db.query(
        "SELECT pg_advisory_xact_lock(hashtextextended('nora-events-v1',0))",
      );
      const old = (
        await db.query(
          "SELECT * FROM nora_runtime.event_rules WHERE id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (old && old.account_id !== owner)
        throw new DomainError("NOT_FOUND", "Règle introuvable.");
      if ((old?.version ?? 0) !== version)
        throw new DomainError(
          "CONFLICT",
          "La règle a changé. Relis-la avant d’enregistrer.",
        );
      if (
        !old &&
        (
          await db.query(
            "SELECT count(*)::int AS n FROM nora_runtime.event_rules WHERE account_id=$1",
            [owner],
          )
        ).rows[0].n >= 50
      )
        throw new DomainError("CONFLICT", "Limite de 50 règles atteinte.");
      const disabling =
        !!old &&
        (!value.active || value.archived) &&
        old.definition.source.kind === value.source.kind &&
        old.definition.source.id === value.source.id &&
        old.definition.targetTaskId === value.targetTaskId;
      const target = (
        await db.query(
          "SELECT id FROM nora_runtime.automations WHERE id=$1 AND account_id=$2 AND NOT archived",
          [value.targetTaskId, owner],
        )
      ).rows[0];
      const source =
        value.source.kind === "webhook"
          ? (
              await db.query(
                "SELECT id FROM nora_runtime.webhook_sources WHERE id=$1 AND account_id=$2 AND NOT (definition->>'archived')::boolean",
                [value.source.id, owner],
              )
            ).rows[0]
          : value.source.kind === "task"
            ? (
                await db.query(
                  "SELECT id FROM nora_runtime.automations WHERE id=$1 AND account_id=$2 AND NOT archived",
                  [value.source.id, owner],
                )
              ).rows[0]
            : (
                await db.query(
                  "SELECT id FROM nora_runtime.sessions WHERE id=$1 AND NOT internal AND deleted_at IS NULL AND COALESCE(profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton))=$2",
                  [value.source.id, owner],
                )
              ).rows[0];
      if ((!target || !source) && !disabling)
        throw new DomainError(
          "NOT_FOUND",
          "Choisis une source et une tâche de ce profil.",
        );
      const r = await db.query(
        "INSERT INTO nora_runtime.event_rules(id,account_id,version,definition) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET version=EXCLUDED.version,definition=EXCLUDED.definition,armed_at=clock_timestamp(),last_triggered_at=NULL RETURNING *",
        [id, owner, version + 1, JSON.stringify(value)],
      );
      await db.query(
        "UPDATE nora_runtime.automation_runs SET status='skipped',reason='RULE_CHANGED' WHERE event_rule_id=$1 AND status='pending'",
        [id],
      );
      return rule(r.rows[0]);
    });
  }
  async route(now = new Date()) {
    return transaction(this.pool, async (db) => {
      const gate = await db.query(
        "SELECT pg_try_advisory_xact_lock(hashtextextended('nora-events-v1',0)) AS locked",
      );
      if (!gate.rows[0].locked) return 0;
      const events = await db.query(
        "SELECT * FROM nora_runtime.domain_events WHERE processed_at IS NULL ORDER BY created_at,id LIMIT 10 FOR UPDATE SKIP LOCKED",
      );
      for (const e of events.rows) {
        const rules = await db.query(
          "SELECT * FROM nora_runtime.event_rules WHERE account_id=$1 AND (definition->>'active')::boolean AND NOT (definition->>'archived')::boolean AND armed_at<=(SELECT created_at FROM nora_runtime.domain_events WHERE id=$2) ORDER BY id FOR UPDATE",
          [e.account_id, e.id],
        );
        for (const r of rules.rows) {
          const d = r.definition as EventRuleDraft;
          if (
            d.status !== e.status ||
            (d.source.kind === "webhook"
              ? d.source.id !== e.webhook_source_id
              : d.source.kind === "task"
                ? d.source.id !== e.task_id
                : d.source.id !== e.session_id)
          )
            continue;
          if (
            (
              await db.query(
                "SELECT 1 FROM nora_runtime.event_deliveries WHERE event_id=$1 AND rule_id=$2",
                [e.id, r.id],
              )
            ).rowCount
          )
            continue;
          const target = (
            await db.query(
              "SELECT * FROM nora_runtime.automations WHERE id=$1 AND account_id=$2 FOR UPDATE",
              [d.targetTaskId, e.account_id],
            )
          ).rows[0];
          const root = (
            await db.query(
              "SELECT runs FROM nora_runtime.event_roots WHERE id=$1 FOR UPDATE",
              [e.root_id],
            )
          ).rows[0];
          const busy = !!(
            await db.query(
              "SELECT 1 FROM nora_runtime.automation_runs r LEFT JOIN nora_runtime.missions m ON m.id=r.mission_id WHERE r.task_id=$1 AND (r.status='pending' OR m.status IN('queued','running','needs_reconciliation')) LIMIT 1",
              [d.targetTaskId],
            )
          ).rowCount;
          let reason: string | null = eventRefusal({
            target: d.targetTaskId,
            path: e.task_path,
            rootCount: root.runs,
            ageMs: now.getTime() - new Date(e.created_at).getTime(),
            cooldown:
              !!r.last_triggered_at &&
              now.getTime() - new Date(r.last_triggered_at).getTime() <
                d.cooldownSeconds * 1000,
            targetEnabled: !!target && target.active && !target.archived,
            busy,
          });
          if (e.webhook_source_id) {
            const source = (
              await db.query(
                "SELECT version,definition FROM nora_runtime.webhook_sources WHERE id=$1",
                [e.webhook_source_id],
              )
            ).rows[0];
            if (
              !source ||
              source.version !== e.webhook_version ||
              !source.definition.active ||
              source.definition.archived
            )
              reason = "SOURCE_CHANGED";
          }
          if (
            !reason &&
            (
              await db.query(
                "SELECT 1 FROM nora_runtime.automation_runs WHERE causal_root_id=$1 AND task_id=$2 LIMIT 1",
                [e.root_id, d.targetTaskId],
              )
            ).rowCount
          )
            reason = "ROOT_TARGET_ALREADY_RUN";
          let runId: string | null = null;
          if (!reason) {
            runId = randomUUID();
            const ev = envelope(e);
            const frozen = {
              ...target.definition,
              workspace: target.workspace,
              prompt: eventPrompt(target.definition.prompt, ev),
            };
            const inserted = await db.query(
              "INSERT INTO nora_runtime.automation_runs(id,task_id,account_id,version,definition,scheduled_at,status,source_event_id,event_rule_id,event_rule_version,task_path,causal_root_id) VALUES($1,$2,$3,$4,$5,$6,'pending',$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING RETURNING id",
              [
                runId,
                target.id,
                e.account_id,
                target.version,
                JSON.stringify(frozen),
                e.created_at,
                e.id,
                r.id,
                r.version,
                e.task_path,
                e.root_id,
              ],
            );
            if (!inserted.rowCount) {
              reason = "ROOT_TARGET_ALREADY_RUN";
              runId = null;
            } else {
              await db.query(
                "UPDATE nora_runtime.event_roots SET runs=runs+1 WHERE id=$1",
                [e.root_id],
              );
              await db.query(
                "UPDATE nora_runtime.event_rules SET last_triggered_at=$2 WHERE id=$1",
                [r.id, now],
              );
            }
          }
          await db.query(
            "INSERT INTO nora_runtime.event_deliveries(event_id,rule_id,account_id,rule_version,status,reason,run_id) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING",
            [
              e.id,
              r.id,
              e.account_id,
              r.version,
              reason ? "ignored" : "enqueued",
              reason,
              runId,
            ],
          );
        }
        await db.query(
          "UPDATE nora_runtime.domain_events SET processed_at=$2 WHERE id=$1",
          [e.id, now],
        );
      }
      return events.rowCount ?? 0;
    });
  }
}
