import { unknownExternalActions } from "./interruption.js";
import { cascadeCancellation } from "./delegation.js";
import { createHash, randomUUID } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import {
  DomainError,
  type MissionSubmission,
  type ExecutionPolicy,
} from "../../../contracts/mission.js";
import { transaction, load, event, missionRow } from "./database.js";
export type TransactionPersonaResolver = (
  context: import("../../../contracts/personas.js").PersonaContext,
  db: Pick<PoolClient, "query">,
) => Promise<import("../../../contracts/personas.js").PersonaSnapshot>;
export class PostgresMissions {
  constructor(
    private readonly pool: Pool,
    private readonly persona?: TransactionPersonaResolver,
  ) {}
  async submit(
    key: string,
    fingerprint: string,
    input: MissionSubmission,
    allowedPolicies?: readonly ExecutionPolicy[],
  ) {
    return transaction(this.pool, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "request:" + key,
      ]);
      const receipt = await db.query(
        "SELECT * FROM nora_runtime.requests WHERE key=$1",
        [key],
      );
      if (receipt.rows[0]) {
        if (receipt.rows[0].fingerprint !== fingerprint)
          throw new DomainError(
            "CONFLICT",
            "La clé d’idempotence désigne une autre demande.",
          );
        const saved = await load(db, receipt.rows[0].mission_id);
        const parent = await db.query(
          "SELECT deleted_at FROM nora_runtime.sessions WHERE id=$1 FOR UPDATE",
          [saved.sessionId],
        );
        if (parent.rows[0]?.deleted_at)
          throw new DomainError("NOT_FOUND", "Conversation supprimée.");
        return saved;
      }
      if (input.scriptId && !input.automationRunId)
        throw new DomainError("INVALID", "Occurrence requise.");
      if (input.automationRunId) {
        const run = await db.query(
          "SELECT r.*,a.version AS current_version,a.archived FROM nora_runtime.automation_runs r JOIN nora_runtime.automations a ON a.id=r.task_id WHERE r.id=$1 FOR UPDATE OF a,r",
          [input.automationRunId],
        );
        const r = run.rows[0],
          d = r?.definition;
        if (
          !r ||
          r.status !== "pending" ||
          r.archived ||
          r.version !== r.current_version
        )
          throw new DomainError(
            "NOT_FOUND",
            "Occurrence désactivée ou remplacée.",
          );
        if (r.event_rule_id) {
          const rule = (
            await db.query(
              "SELECT version,definition FROM nora_runtime.event_rules WHERE id=$1",
              [r.event_rule_id],
            )
          ).rows[0];
          if (rule?.definition.source.kind === "webhook") {
            const source = (
              await db.query(
                "SELECT s.version,s.definition,e.webhook_version FROM nora_runtime.webhook_sources s JOIN nora_runtime.domain_events e ON e.webhook_source_id=s.id WHERE e.id=$1",
                [r.source_event_id],
              )
            ).rows[0];
            if (
              !source ||
              source.version !== source.webhook_version ||
              !source.definition.active ||
              source.definition.archived
            )
              throw new DomainError(
                "NOT_FOUND",
                "Source désactivée ou remplacée.",
              );
          }
          if (
            !rule ||
            rule.version !== r.event_rule_version ||
            !rule.definition.active ||
            rule.definition.archived
          )
            throw new DomainError(
              "NOT_FOUND",
              "Règle désactivée ou remplacée.",
            );
        }
        const action = d.action;
        if (
          input.sessionId !== d.sessionId ||
          input.workspace !== d.workspace ||
          input.prompt !== d.prompt ||
          input.policy !== "read-only" ||
          (action.kind === "script"
            ? input.scriptId !== action.scriptId || !!input.engine
            : !!input.scriptId ||
              JSON.stringify(input.engine) !== JSON.stringify(action.engine))
        )
          throw new DomainError("INVALID", "Snapshot d’occurrence invalide.");
      }
      const sessionId = input.sessionId ?? randomUUID();
      let effectiveEngine = input.engine;
      let policy = input.policy;
      let project = false;
      if (input.sessionId) {
        const sessions = await db.query(
          "SELECT workspace,engine,project,policy,deleted_at,internal FROM nora_runtime.sessions WHERE id=$1 FOR UPDATE",
          [sessionId],
        );
        if (
          !sessions.rows[0] ||
          sessions.rows[0].deleted_at ||
          sessions.rows[0].internal
        )
          throw new DomainError("NOT_FOUND", "Session Nora introuvable.");
        effectiveEngine ??= sessions.rows[0].engine ?? undefined;
        policy ??= sessions.rows[0].policy ?? undefined;
        project = !!sessions.rows[0].project;
        if (
          input.automationRunId &&
          (
            await db.query(
              "SELECT 1 FROM nora_runtime.missions WHERE session_id=$1 AND status IN('queued','running','needs_reconciliation') LIMIT 1",
              [sessionId],
            )
          ).rowCount
        )
          throw new DomainError(
            "CONFLICT",
            "Conversation occupée ; occurrence en attente.",
          );
        if (
          input.automationRunId &&
          sessions.rows[0].workspace !== input.workspace
        )
          throw new DomainError(
            "NOT_FOUND",
            "Le dossier du fil a changé. Modifie la tâche.",
          );
        if (sessions.rows[0].workspace !== input.workspace)
          throw new DomainError(
            "CONFLICT",
            "Une session ne peut pas changer de workspace.",
          );
      } else
        await db.query(
          "INSERT INTO nora_runtime.sessions(id,workspace) VALUES($1,$2)",
          [sessionId, input.workspace],
        );
      policy ??= (
        await db.query(
          "SELECT COALESCE((SELECT default_policy FROM nora_runtime.profile_settings WHERE account_id=nullif(current_setting('nora.profile',true),'')::uuid),CASE WHEN nullif(current_setting('nora.profile',true),'') IS NULL OR nullif(current_setting('nora.profile',true),'')::uuid=(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton) THEN (SELECT default_policy FROM nora_runtime.settings WHERE singleton) ELSE 'read-only' END) AS default_policy",
        )
      ).rows[0].default_policy as ExecutionPolicy;
      if (allowedPolicies && !allowedPolicies.includes(policy))
        throw new DomainError(
          "UNSUPPORTED",
          "Ce mode d’exécution n’est pas autorisé par l’installation.",
        );
      const persona = await this.persona?.(
        {
          workspace: input.workspace,
          sessionId,
          project,
        },
        db,
      );
      if (input.scriptId) effectiveEngine = undefined;
      const id = randomUUID();
      await db.query(
        "INSERT INTO nora_runtime.missions(id,session_id,workspace,prompt,policy,max_attempts,engine,display_prompt,persona,automation_run_id,script_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
        [
          id,
          sessionId,
          input.workspace,
          input.prompt,
          policy,
          input.maxAttempts,
          effectiveEngine ? JSON.stringify(effectiveEngine) : null,
          input.displayPrompt ?? null,
          persona ? JSON.stringify(persona) : null,
          input.automationRunId ?? null,
          input.scriptId ?? null,
        ],
      );
      await db.query(
        "UPDATE nora_runtime.sessions SET title=CASE WHEN title='Nouvelle conversation' THEN left($2,120) ELSE title END,engine=COALESCE($3::jsonb,engine),updated_at=now() WHERE id=$1",
        [
          sessionId,
          input.displayPrompt ?? input.prompt,
          effectiveEngine && !input.automationRunId
            ? JSON.stringify(effectiveEngine)
            : null,
        ],
      );
      await db.query(
        "INSERT INTO nora_runtime.requests(key,fingerprint,mission_id) VALUES($1,$2,$3)",
        [key, fingerprint, id],
      );
      if (input.automationRunId)
        await db.query(
          "UPDATE nora_runtime.automation_runs SET status='dispatched',mission_id=$2 WHERE id=$1",
          [input.automationRunId, id],
        );
      await event(db, id, "mission.created", {
        sessionId,
        workspace: input.workspace,
        policy,
        ...(persona
          ? { personaRevision: persona.revision, personaName: persona.name }
          : {}),
      });
      return load(db, id);
    });
  }
  get(id: string) {
    return transaction(this.pool, (db) => load(db, id));
  }
  async list(after: string | undefined, limit: number, sessionId?: string) {
    return transaction(this.pool, async (db) => {
      if (after) {
        const cursor = await load(db, after);
        if (sessionId && cursor.sessionId !== sessionId)
          throw new DomainError(
            "INVALID",
            "Ce curseur appartient à une autre conversation.",
          );
      }
      if (sessionId) {
        const session = await db.query(
          "SELECT id FROM nora_runtime.sessions WHERE id=$1 AND deleted_at IS NULL",
          [sessionId],
        );
        if (!session.rows[0])
          throw new DomainError("NOT_FOUND", "Conversation introuvable.");
      }
      const { rows } = await db.query(
        "SELECT m.* FROM nora_runtime.missions m JOIN nora_runtime.sessions s ON s.id=m.session_id WHERE s.deleted_at IS NULL AND NOT s.internal AND ($3::uuid IS NULL OR m.session_id=$3) AND ($1::uuid IS NULL OR (m.created_at,m.id)<(SELECT old.created_at,old.id FROM nora_runtime.missions old WHERE old.id=$1)) ORDER BY m.created_at DESC,m.id DESC LIMIT $2",
        [after ?? null, limit + 1, sessionId ?? null],
      );
      return {
        items: rows.slice(0, limit).map(missionRow),
        nextAfter: rows.length > limit ? String(rows[limit - 1].id) : null,
      };
    });
  }
  async events(id: string, after: number, limit: number) {
    return transaction(this.pool, async (db) => {
      await load(db, id);
      const { rows } = await db.query(
        "SELECT * FROM nora_runtime.events WHERE mission_id=$1 AND sequence>$2 ORDER BY sequence LIMIT $3",
        [id, after, limit + 1],
      );
      return {
        items: rows.slice(0, limit).map((r) => ({
          sequence: Number(r.sequence),
          kind: String(r.kind),
          data: r.data as Record<string, unknown>,
          createdAt: new Date(r.created_at).toISOString(),
        })),
        nextAfter:
          rows.length > limit ? Number(rows[limit - 1].sequence) : null,
      };
    });
  }
  async requestCancellation(id: string) {
    return transaction(this.pool, async (db) => {
      const m = await load(db, id, true);
      if (!["queued", "running"].includes(m.status)) return m;
      if (m.cancelRequested) return m;
      await cascadeCancellation(db, id);
      await db.query(
        "UPDATE nora_runtime.missions SET cancel_requested=true,status=CASE WHEN status='queued' THEN 'cancelled' ELSE status END,version=version+1,updated_at=now() WHERE id=$1",
        [id],
      );
      await event(db, id, "mission.cancelRequested", {});
      return load(db, id);
    });
  }
  async retry(
    id: string,
    version: number,
    key: string,
    resolution: "safe-replay" | "effects-accounted-for" | "continue",
  ) {
    return transaction(this.pool, async (db) => {
      const fingerprint = createHash("sha256")
        .update(JSON.stringify({ id, version, resolution }))
        .digest("hex");
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "request:" + key,
      ]);
      const receipt = await db.query(
        "SELECT * FROM nora_runtime.requests WHERE key=$1",
        [key],
      );
      if (receipt.rows[0]) {
        if (receipt.rows[0].fingerprint !== fingerprint)
          throw new DomainError("CONFLICT", "Clé d’opération déjà utilisée.");
        return load(db, id);
      }
      const m = await load(db, id, true);
      const session = await db.query(
        "SELECT workspace,deleted_at,internal FROM nora_runtime.sessions WHERE id=$1 FOR UPDATE",
        [m.sessionId],
      );
      if (session.rows[0]?.internal)
        throw new DomainError(
          "UNSUPPORTED",
          "Confie une nouvelle demande à Nora plutôt que relancer un spécialiste isolé.",
        );
      if (
        session.rows[0]?.deleted_at ||
        session.rows[0]?.workspace !== m.workspace
      )
        throw new DomainError(
          "CONFLICT",
          "Le fil a été associé à un projet. Envoie une nouvelle demande dans ce fil.",
        );

      if (m.version !== version)
        throw new DomainError(
          "CONFLICT",
          "La mission a changé. Relis son état.",
        );
      if (
        m.delegationPhase &&
        (
          await db.query(
            "SELECT 1 FROM nora_runtime.missions WHERE session_id=$1 AND id<>$2 AND delegation_phase IS NOT NULL AND status IN ('queued','running')",
            [m.sessionId, m.id],
          )
        ).rowCount
      )
        throw new DomainError(
          "CONFLICT",
          "Termine le lot actif de cette conversation avant de reprendre l’ancien.",
        );
      if (!["failed", "cancelled", "needs_reconciliation"].includes(m.status))
        throw new DomainError(
          "CONFLICT",
          "Cette mission ne peut pas être remise en file.",
        );
      if (
        resolution === "continue" &&
        (m.errorCode === "EXTERNAL_TOOL_OUTCOME_UNKNOWN" ||
          (await unknownExternalActions(db, id)))
      )
        throw new DomainError(
          "CONFLICT",
          "L’état d’une action externe doit être établi avant de continuer cette demande.",
        );
      if (
        m.status === "needs_reconciliation" &&
        resolution !== "effects-accounted-for" &&
        resolution !== "continue"
      )
        throw new DomainError(
          "CONFLICT",
          "Vérifie les effets de la tentative interrompue avant reprise.",
        );
      await db.query(
        "UPDATE nora_runtime.missions SET status='queued',cancel_requested=false,error_code=null,result=null,max_attempts=greatest(max_attempts,attempt+1),available_at=CASE WHEN delegation_phase='waiting' THEN 'infinity'::timestamptz ELSE now() END,version=version+1,updated_at=now() WHERE id=$1",
        [id],
      );
      await db.query(
        "INSERT INTO nora_runtime.requests(key,fingerprint,mission_id) VALUES($1,$2,$3)",
        [key, fingerprint, id],
      );
      await event(
        db,
        id,
        resolution === "continue"
          ? "mission.continuationRequested"
          : "mission.retryRequested",
        { resolution },
      );
      return load(db, id);
    });
  }
  async reconcile(
    id: string,
    version: number,
    key: string,
    outcome: { status: "succeeded"; result: string } | { status: "cancelled" },
  ) {
    return transaction(this.pool, async (db) => {
      const fingerprint = createHash("sha256")
        .update(JSON.stringify({ action: "reconcile", id, version, outcome }))
        .digest("hex");
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "request:" + key,
      ]);
      const receipt = await db.query(
        "SELECT * FROM nora_runtime.requests WHERE key=$1",
        [key],
      );
      if (receipt.rows[0]) {
        if (receipt.rows[0].fingerprint !== fingerprint)
          throw new DomainError("CONFLICT", "Clé d’opération déjà utilisée.");
        return load(db, id);
      }
      const m = await load(db, id, true);
      if (m.version !== version || m.status !== "needs_reconciliation")
        throw new DomainError(
          "CONFLICT",
          "Relis la mission avant de réconcilier son issue.",
        );
      await db.query(
        "UPDATE nora_runtime.missions SET status=$2,result=$3,error_code=null,version=version+1,updated_at=now() WHERE id=$1",
        [
          id,
          outcome.status,
          outcome.status === "succeeded" ? outcome.result : null,
        ],
      );
      await db.query(
        "INSERT INTO nora_runtime.requests(key,fingerprint,mission_id) VALUES($1,$2,$3)",
        [key, fingerprint, id],
      );
      await event(db, id, "mission.reconciled", {
        status: outcome.status,
        operatorVerified: true,
      });
      return load(db, id);
    });
  }
}
