import type { Pool } from "pg";
import { randomUUID } from "node:crypto";
import { transaction } from "./database.js";
import type {
  ConversationImports,
  ImportedHistory,
  ImportReceipt,
  ImportState,
} from "../../../contracts/conversation-import.js";
import { ImportFailure } from "../../../contracts/conversation-import.js";
export class PostgresConversationImports implements ConversationImports {
  constructor(private readonly pool: Pool) {}
  async hasRequest(key: string) {
    return !!(
      await this.pool.query(
        "SELECT 1 FROM nora_runtime.requests WHERE key=$1",
        [key],
      )
    ).rowCount;
  }
  async lookup(
    accountId: string,
    remoteId: string,
  ): Promise<ImportReceipt | null> {
    const { rows } = await this.pool.query(
      "SELECT s.id,s.deleted_at FROM nora_runtime.shared_conversations b JOIN nora_runtime.sessions s ON s.id=b.session_id WHERE b.account_id=$1 AND b.remote_id=$2",
      [accountId, remoteId],
    );
    return rows[0]
      ? { sessionId: rows[0].id, deleted: !!rows[0].deleted_at }
      : null;
  }
  async create(
    accountId: string,
    history: ImportedHistory,
    binding: Parameters<ConversationImports["create"]>[2],
    engine: Parameters<ConversationImports["create"]>[3],
  ) {
    return transaction(this.pool, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
        "import:" + accountId + ":" + history.remoteId,
      ]);
      const existing = await db.query(
        "SELECT s.id,s.deleted_at FROM nora_runtime.shared_conversations b JOIN nora_runtime.sessions s ON s.id=b.session_id WHERE b.account_id=$1 AND b.remote_id=$2",
        [accountId, history.remoteId],
      );
      if (existing.rows[0]) {
        if (existing.rows[0].deleted_at)
          throw new ImportFailure("IMPORT_TRASH");
        return { sessionId: existing.rows[0].id as string, deleted: false };
      }
      const id = randomUUID();
      await db.query(
        "INSERT INTO nora_runtime.sessions(id,workspace,title,project,engine,policy,profile_id) VALUES($1,$2,$3,$4,$5,'read-only',$6)",
        [
          id,
          binding.workspace,
          history.title,
          binding.project ? JSON.stringify(binding.project) : null,
          JSON.stringify(engine),
          accountId,
        ],
      );
      await db.query(
        "INSERT INTO nora_runtime.conversation_imports(session_id,account_id,remote_id,snapshot) VALUES($1,$2,$3,$4)",
        [id, accountId, history.remoteId, JSON.stringify(history)],
      );
      await db.query(
        "INSERT INTO nora_runtime.shared_conversations(session_id,account_id,enabled,automatic,title,project_ref,remote_id,last_sequence) VALUES($1,$2,true,true,$3,$4,$5,$6)",
        [
          id,
          accountId,
          history.title,
          history.projectRef ? JSON.stringify(history.projectRef) : null,
          history.remoteId,
          history.through,
        ],
      );
      return { sessionId: id, deleted: false };
    });
  }
  async read(sessionId: string): Promise<ImportedHistory | null> {
    return (
      (
        await this.pool.query(
          "SELECT snapshot FROM nora_runtime.conversation_imports WHERE session_id=$1",
          [sessionId],
        )
      ).rows[0]?.snapshot ?? null
    );
  }
  async state(
    sessionId: string,
    excludeMissionId?: string,
  ): Promise<ImportState | null> {
    const { rows } = await this.pool.query(
      `SELECT i.snapshot,b.last_sequence,b.title,b.project_ref,b.error,
    (b.lease_until>now() OR b.title IS DISTINCT FROM s.title OR (b.project_ref->>\'id\') IS DISTINCT FROM (s.project->>\'id\') OR EXISTS(SELECT 1 FROM nora_runtime.shared_outbox o WHERE o.session_id=i.session_id AND NOT o.done)
    OR EXISTS(SELECT 1 FROM nora_runtime.missions m WHERE m.session_id=i.session_id AND ($2::uuid IS NULL OR m.id<>$2) AND
      (m.status IN ('queued','running','needs_reconciliation') OR NOT EXISTS(SELECT 1 FROM nora_runtime.shared_outbox o WHERE o.mission_id=m.id AND o.part='user' AND o.done)
       OR m.status='succeeded' AND m.result IS NOT NULL AND NOT EXISTS(SELECT 1 FROM nora_runtime.shared_outbox o WHERE o.mission_id=m.id AND o.part='assistant' AND o.done)))) AS busy
    FROM nora_runtime.conversation_imports i JOIN nora_runtime.shared_conversations b ON b.session_id=i.session_id JOIN nora_runtime.sessions s ON s.id=i.session_id WHERE i.session_id=$1`,
      [sessionId, excludeMissionId ?? null],
    );
    return rows[0]
      ? {
          history: rows[0].snapshot,
          expectedSequence: rows[0].last_sequence,
          sourceTitle: rows[0].title,
          sourceProject: rows[0].project_ref ?? null,
          busy: !!rows[0].busy,
          error: rows[0].error ?? null,
        }
      : null;
  }
  async conflict(sessionId: string) {
    await this.pool.query(
      "UPDATE nora_runtime.shared_conversations SET error='REMOTE_CHANGED',next_at='infinity'::timestamptz WHERE session_id=$1",
      [sessionId],
    );
  }
}
