import type { Pool } from "pg";
import type { ConversationLifecycle } from "../../../contracts/conversation-lifecycle.js";
import { DomainError } from "../../../contracts/mission.js";
import { transaction } from "./database.js";
export class PostgresConversationLifecycle implements ConversationLifecycle {
  constructor(private readonly pool: Pool) {}
  async change(id: string, accountId: string, deleted: boolean) {
    return transaction(this.pool, async (db) => {
      const { rows } = await db.query(
        "SELECT * FROM nora_runtime.sessions WHERE id=$1 FOR UPDATE",
        [id],
      );
      const s = rows[0];
      if (!s || s.internal)
        throw new DomainError("NOT_FOUND", "Conversation introuvable.");
      const binding = await db.query(
        "SELECT account_id FROM nora_runtime.shared_conversations WHERE session_id=$1",
        [id],
      );
      if (
        (s.project && s.project.accountId !== accountId) ||
        (binding.rows[0] && binding.rows[0].account_id !== accountId)
      )
        throw new DomainError(
          "CONFLICT",
          "Cette conversation appartient à un autre compte.",
        );
      if (Boolean(s.deleted_at) !== deleted) {
        const active = await db.query(
          "SELECT 1 FROM nora_runtime.missions m LEFT JOIN nora_runtime.missions parent ON parent.id=m.delegation_parent WHERE (m.session_id=$1 OR parent.session_id=$1) AND m.status IN ('queued','running','needs_reconciliation') LIMIT 1",
          [id],
        );
        if (active.rowCount)
          throw new DomainError(
            "CONFLICT",
            "Termine ou vérifie la demande en cours avant de supprimer ce fil.",
          );
        await db.query(
          "UPDATE nora_runtime.sessions SET deleted_at=CASE WHEN $2 THEN now() ELSE NULL END,updated_at=now() WHERE id=$1",
          [id, deleted],
        );
        await db.query(
          "UPDATE nora_runtime.shared_conversations SET enabled=true,next_at=now(),error=NULL,failures=0 WHERE session_id=$1 AND account_id=$2",
          [id, accountId],
        );
      }
      const saved = await db.query(
        "SELECT deleted_at FROM nora_runtime.sessions WHERE id=$1",
        [id],
      );
      return {
        id,
        deletedAt: saved.rows[0].deleted_at
          ? new Date(saved.rows[0].deleted_at).toISOString()
          : null,
      };
    });
  }
}
