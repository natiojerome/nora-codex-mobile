import type { Pool } from "pg";
import {
  DomainError,
  type Conversation,
  type EngineSelection,
  type ExecutionPolicy,
} from "../../../contracts/mission.js";
import { transaction } from "./database.js";
function row(r: Record<string, unknown>): Conversation {
  return {
    imported: (r.imported ?? null) as NonNullable<
      Conversation["imported"]
    > | null,
    policy: (r.policy ?? null) as ExecutionPolicy | null,
    id: String(r.id),
    workspace: String(r.workspace),
    project: (r.project ?? null) as Conversation["project"],
    title: String(r.title),
    engine: r.engine as EngineSelection | null,
    createdAt: new Date(r.created_at as string).toISOString(),
    updatedAt: new Date(r.updated_at as string).toISOString(),
  };
}
export class PostgresSessions {
  constructor(private readonly pool: Pool) {}
  async executionPolicy(): Promise<ExecutionPolicy> {
    const scoped = await this.pool.query(
      "SELECT nullif(current_setting('nora.profile',true),'') AS id",
    );
    if (scoped.rows[0].id) {
      const result = await this.pool.query(
        "SELECT COALESCE((SELECT default_policy FROM nora_runtime.profile_settings WHERE account_id=$1),CASE WHEN $1=(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton) THEN (SELECT default_policy FROM nora_runtime.settings WHERE singleton) ELSE 'read-only' END) AS policy",
        [scoped.rows[0].id],
      );
      return result.rows[0].policy;
    }

    return (
      await this.pool.query(
        "SELECT default_policy FROM nora_runtime.settings WHERE singleton",
      )
    ).rows[0].default_policy;
  }
  async setExecutionPolicy(policy: ExecutionPolicy) {
    const scoped = await this.pool.query(
      "SELECT nullif(current_setting('nora.profile',true),'') AS id",
    );
    if (scoped.rows[0].id) {
      await this.pool.query(
        "INSERT INTO nora_runtime.profile_settings(account_id,default_policy) VALUES($1,$2) ON CONFLICT(account_id) DO UPDATE SET default_policy=$2",
        [scoped.rows[0].id, policy],
      );
      return policy;
    }

    await this.pool.query(
      "UPDATE nora_runtime.settings SET default_policy=$1 WHERE singleton",
      [policy],
    );
    return policy;
  }
  async create(
    id: string,
    workspace: string,
    engine?: EngineSelection,
    project?: import("../../../contracts/project-workspaces.js").ProjectContext,
  ) {
    return transaction(this.pool, async (db) => {
      await db.query(
        "INSERT INTO nora_runtime.sessions(id,workspace,engine,project) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING",
        [
          id,
          workspace,
          engine ? JSON.stringify(engine) : null,
          project ? JSON.stringify(project) : null,
        ],
      );
      const result = await db.query(
        "SELECT s.*, (SELECT snapshot FROM nora_runtime.conversation_imports i WHERE i.session_id=s.id) AS imported FROM nora_runtime.sessions s WHERE id=$1",
        [id],
      );
      if (
        !result.rows[0] ||
        result.rows[0].deleted_at ||
        result.rows[0].internal
      )
        throw new DomainError("NOT_FOUND", "Conversation supprimée.");
      if (
        result.rows[0].workspace !== workspace ||
        (result.rows[0].project?.id ?? null) !== (project?.id ?? null) ||
        (result.rows[0].project?.accountId ?? null) !==
          (project?.accountId ?? null)
      )
        throw new DomainError(
          "CONFLICT",
          "Une conversation ne peut pas changer de workspace.",
        );
      return row(result.rows[0]);
    });
  }
  async get(id: string) {
    const { rows } = await this.pool.query(
      "SELECT s.*, (SELECT snapshot FROM nora_runtime.conversation_imports i WHERE i.session_id=s.id) AS imported FROM nora_runtime.sessions s WHERE id=$1 AND NOT internal AND deleted_at IS NULL",
      [id],
    );
    if (!rows[0])
      throw new DomainError("NOT_FOUND", "Conversation introuvable.");
    return row(rows[0]);
  }
  async update(
    id: string,
    patch: {
      title?: string;
      engine?: EngineSelection;
      policy?: ExecutionPolicy | null;
      binding?: {
        workspace: string;
        project: import("../../../contracts/project-workspaces.js").ProjectContext;
      };
    },
  ) {
    if (patch.binding)
      return transaction(this.pool, async (db) => {
        const { rows } = await db.query(
          "SELECT s.*, (SELECT snapshot FROM nora_runtime.conversation_imports i WHERE i.session_id=s.id) AS imported FROM nora_runtime.sessions s WHERE id=$1 FOR UPDATE",
          [id],
        );
        const current = rows[0];
        if (!current || current.deleted_at || current.internal)
          throw new DomainError("NOT_FOUND", "Conversation introuvable.");
        const { workspace, project } = patch.binding!;
        if (
          current.project?.id === project.id &&
          current.project?.accountId === project.accountId &&
          current.workspace === workspace
        )
          return row(current);
        if (current.project)
          throw new DomainError(
            "CONFLICT",
            "Cette conversation appartient déjà à un projet.",
          );
        const active = await db.query(
          "SELECT 1 FROM nora_runtime.missions WHERE (session_id=$1 OR delegation_parent IN (SELECT id FROM nora_runtime.missions WHERE session_id=$1)) AND status IN ('queued','running','needs_reconciliation') LIMIT 1",
          [id],
        );
        if (active.rowCount)
          throw new DomainError(
            "CONFLICT",
            "Termine ou vérifie la demande en cours avant d’associer ce fil.",
          );
        const saved = await db.query(
          "UPDATE nora_runtime.sessions SET workspace=$2,project=$3::jsonb,checkpoint=CASE WHEN checkpoint IS NULL THEN NULL ELSE checkpoint || '{\"recoveryPending\":true}'::jsonb END,updated_at=now() WHERE id=$1 AND NOT internal AND deleted_at IS NULL RETURNING *, (SELECT snapshot FROM nora_runtime.conversation_imports i WHERE i.session_id=nora_runtime.sessions.id) AS imported",
          [id, workspace, JSON.stringify(project)],
        );
        return row(saved.rows[0]);
      });
    const { rows } = await this.pool.query(
      "UPDATE nora_runtime.sessions SET title=COALESCE($2,title),engine=COALESCE($3::jsonb,engine),policy=CASE WHEN $4 THEN $5 ELSE policy END,updated_at=now() WHERE id=$1 AND NOT internal AND deleted_at IS NULL RETURNING *, (SELECT snapshot FROM nora_runtime.conversation_imports i WHERE i.session_id=nora_runtime.sessions.id) AS imported",
      [
        id,
        patch.title ?? null,
        patch.engine ? JSON.stringify(patch.engine) : null,
        patch.policy !== undefined,
        patch.policy ?? null,
      ],
    );
    if (!rows[0])
      throw new DomainError("NOT_FOUND", "Conversation introuvable.");
    return row(rows[0]);
  }
  async list(
    after: string | undefined,
    limit: number,
    projectId?: string,
    trash = false,
    archived?: boolean,
  ) {
    if (after && projectId) {
      const cursor = await this.get(after);
      if (cursor.project?.id !== projectId)
        throw new DomainError(
          "INVALID",
          "Ce curseur appartient à un autre projet.",
        );
    }
    const { rows } = await this.pool.query(
      `SELECT s.*,COALESCE(u.archived,false) AS archived,COALESCE(m.display_prompt,m.prompt,s.title) AS prompt FROM nora_runtime.sessions s LEFT JOIN LATERAL(SELECT id,display_prompt,prompt FROM nora_runtime.missions WHERE session_id=s.id ORDER BY created_at DESC,id DESC LIMIT 1)m ON true LEFT JOIN LATERAL(SELECT coalesce(data->'archived' ? s.id::text,false) AS archived FROM nora_runtime.profile_ui WHERE account_id=coalesce(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton)))u ON true WHERE NOT s.internal AND (($4::boolean AND s.deleted_at IS NOT NULL) OR (NOT $4::boolean AND s.deleted_at IS NULL AND ($5::boolean IS NOT NULL OR coalesce(u.archived,false) OR m.id IS NOT NULL OR EXISTS(SELECT 1 FROM nora_runtime.conversation_imports i WHERE i.session_id=s.id)))) AND ($4::boolean OR $5::boolean IS NULL OR COALESCE(u.archived,false)=$5) AND ($3::uuid IS NULL OR s.project->>'id'=$3::text) AND ($1::uuid IS NULL OR (s.updated_at,s.id)<(SELECT updated_at,id FROM nora_runtime.sessions WHERE id=$1)) ORDER BY s.updated_at DESC,s.id DESC LIMIT $2`,
      [after ?? null, limit + 1, projectId ?? null, trash, archived ?? null],
    );
    return {
      items: rows.slice(0, limit).map((r) => ({
        id: String(r.id),
        archived: Boolean(r.archived),
        deletedAt: r.deleted_at ? new Date(r.deleted_at).toISOString() : null,
        workspace: String(r.workspace),
        project: (r.project ?? null) as Conversation["project"],
        title: String(r.title),
        prompt: String(r.prompt),
        engine: r.engine as EngineSelection | null,
        updatedAt: new Date(r.updated_at).toISOString(),
      })),
      nextAfter: rows.length > limit ? String(rows[limit - 1].id) : null,
    };
  }
}
