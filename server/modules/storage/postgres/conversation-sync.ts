import type { Pool } from "pg";
import type {
  ConversationSynchronization,
  ConversationSyncStatus,
} from "../../../contracts/conversation-sync.js";
import { transaction } from "./database.js";
export class PostgresConversationSync implements ConversationSynchronization {
  constructor(private readonly pool: Pool) {}
  async enroll(accountId: string, reconnect: boolean) {
    await transaction(this.pool, async (db) => {
      // Preserve every existing remote mapping and never adopt a foreign account/project.
      await db.query(
        `INSERT INTO nora_runtime.shared_conversations(session_id,account_id,enabled,automatic,title,project_ref)
        SELECT s.id,$1::uuid,true,true,s.title,CASE WHEN s.project IS NULL THEN NULL ELSE jsonb_build_object('namespace','nora-projects','id',s.project->>'id') END
        FROM nora_runtime.sessions s WHERE NOT s.internal AND COALESCE(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton),$1::uuid)=$1::uuid AND s.deleted_at IS NULL AND EXISTS(SELECT 1 FROM nora_runtime.missions m WHERE m.session_id=s.id) AND (s.project IS NULL OR s.project->>'accountId'=$1::uuid::text)
        ON CONFLICT(session_id) DO UPDATE SET automatic=true,enabled=true,next_at=now()
        WHERE shared_conversations.account_id=$1 AND NOT shared_conversations.automatic`,
        [accountId],
      );
      if (reconnect)
        await db.query(
          `UPDATE nora_runtime.shared_conversations SET next_at=now(),failures=0,error=NULL
        WHERE account_id=$1 AND automatic AND error IN ('DATA_CONNECTION_REQUIRED','DATA_AUTH_REQUIRED','DATA_UNAVAILABLE','DATA_OUTCOME_UNKNOWN') AND (lease_until IS NULL OR lease_until<=now())`,
          [accountId],
        );
    });
  }
  async status(accountId: string): Promise<ConversationSyncStatus> {
    const { rows } = await this.pool.query(
      `SELECT b.*, s.deleted_at, EXISTS(SELECT 1 FROM nora_runtime.conversation_imports i WHERE i.session_id=s.id) AS imported, (EXISTS(SELECT 1 FROM nora_runtime.missions m WHERE m.session_id=s.id) OR EXISTS(SELECT 1 FROM nora_runtime.conversation_imports i WHERE i.session_id=s.id)) AS has_messages, EXISTS(SELECT 1 FROM nora_runtime.shared_outbox o WHERE o.session_id=b.session_id AND NOT o.done) AS outbox_pending,
      (b.title IS DISTINCT FROM s.title OR (b.project_ref->>'id') IS DISTINCT FROM (s.project->>'id')) AS metadata_pending,
      (SELECT count(*) FROM nora_runtime.missions m
      WHERE m.session_id=b.session_id AND (NOT EXISTS(SELECT 1 FROM nora_runtime.shared_outbox o WHERE o.mission_id=m.id AND (o.part='exchange' OR o.part='user' AND o.done))
      OR m.status='succeeded' AND m.result IS NOT NULL AND NOT EXISTS(SELECT 1 FROM nora_runtime.shared_outbox o WHERE o.mission_id=m.id AND (o.part='exchange' OR o.part='assistant') AND o.done))) AS pending_messages
      FROM nora_runtime.shared_conversations b JOIN nora_runtime.sessions s ON s.id=b.session_id WHERE account_id=$1 ORDER BY session_id`,
      [accountId],
    );
    return {
      automatic: true,
      conversations: rows.filter((r) => !r.deleted_at && r.has_messages).length,
      pending: rows.filter(
        (r) =>
          (!r.deleted_at && r.has_messages && !r.remote_id) ||
          (r.remote_id &&
            Boolean(r.deleted_at || !r.has_messages) !== r.locally_archived) ||
          (!r.deleted_at && r.has_messages && Number(r.pending_messages) > 0) ||
          r.outbox_pending ||
          (!r.deleted_at && r.has_messages && r.metadata_pending) ||
          r.error,
      ).length,
      errors: rows.filter((r) => r.error).length,
      lastPublishedAt: rows.reduce<string | null>(
        (last, r) =>
          r.last_published_at &&
          (!last || new Date(r.last_published_at).toISOString() > last)
            ? new Date(r.last_published_at).toISOString()
            : last,
        null,
      ),
      bindings: rows.map((r) => ({
        sessionId: String(r.session_id),
        imported: !!r.imported,
        remoteId: r.remote_id as string | null,
        draft: !r.has_messages,
        deleted: Boolean(r.deleted_at),
      })),
    };
  }
}
