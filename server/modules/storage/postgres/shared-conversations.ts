import type { Pool, PoolClient } from "pg";
import { randomUUID } from "node:crypto";
import { DomainError } from "../../../contracts/mission.js";
import type {
  SharedClaim,
  SharedConversations,
  SharedStatus,
  SharedTransition,
} from "../../../contracts/shared-conversations.js";
import { transaction } from "./database.js";
const status = (r: Record<string, unknown> | undefined): SharedStatus => ({
  enabled: r?.enabled === true,
  remoteId: (r?.remote_id as string) ?? null,
  published: Number(r?.published ?? 0),
  lastPublishedAt: r?.last_published_at
    ? new Date(r.last_published_at as string).toISOString()
    : null,
  error: (r?.error as string) ?? null,
});
export class PostgresSharedConversations implements SharedConversations {
  constructor(private readonly pool: Pool) {}
  private async owner(db: PoolClient, sessionId: string, accountId: string) {
    const s = await db.query(
      "SELECT * FROM nora_runtime.sessions WHERE id=$1",
      [sessionId],
    );
    if (!s.rows[0])
      throw new DomainError("NOT_FOUND", "Conversation introuvable.");
    if (s.rows[0].project && s.rows[0].project.accountId !== accountId)
      throw new DomainError("CONFLICT", "Compte du projet différent.");
    return s.rows[0];
  }
  async read(sessionId: string, accountId: string) {
    return transaction(this.pool, async (db) => {
      await this.owner(db, sessionId, accountId);
      const { rows } = await db.query(
        "SELECT * FROM nora_runtime.shared_conversations WHERE session_id=$1",
        [sessionId],
      );
      if (rows[0] && rows[0].account_id !== accountId)
        throw new DomainError("CONFLICT", "Copie liée à un autre compte.");
      return status(rows[0]);
    });
  }
  async configure(sessionId: string, accountId: string, enabled: boolean) {
    await transaction(this.pool, async (db) => {
      const s = await this.owner(db, sessionId, accountId);
      if (enabled)
        await db.query(
          "INSERT INTO nora_runtime.shared_conversations(session_id,account_id,enabled,title,project_ref) VALUES($1,$2,true,$3,$4) ON CONFLICT(session_id) DO NOTHING",
          [
            sessionId,
            accountId,
            s.title,
            s.project
              ? JSON.stringify({ namespace: "nora-projects", id: s.project.id })
              : null,
          ],
        );
      const { rows } = await db.query(
        "SELECT account_id FROM nora_runtime.shared_conversations WHERE session_id=$1 FOR UPDATE",
        [sessionId],
      );
      if (rows[0] && rows[0].account_id !== accountId)
        throw new DomainError("CONFLICT", "Copie liée à un autre compte.");
      await db.query(
        "UPDATE nora_runtime.shared_conversations SET enabled=$2,next_at=now(),error=NULL,failures=0 WHERE session_id=$1",
        [sessionId, enabled],
      );
    });
    return this.read(sessionId, accountId);
  }
  async claim(): Promise<SharedClaim | null> {
    return transaction(this.pool, async (db) => {
      await db.query("SELECT pg_advisory_xact_lock(67422006)");
      if (
        (
          await db.query(
            "SELECT 1 FROM nora_runtime.shared_conversations WHERE lease_until>now() LIMIT 1",
          )
        ).rowCount
      )
        return null;
      const { rows } = await db.query(
        "SELECT * FROM nora_runtime.shared_conversations WHERE enabled AND next_at<=now() ORDER BY next_at,session_id LIMIT 1 FOR UPDATE SKIP LOCKED",
      );
      const b = rows[0];
      if (!b) return null;
      let job = (
        await db.query(
          "SELECT * FROM nora_runtime.shared_outbox WHERE session_id=$1 AND NOT done",
          [b.session_id],
        )
      ).rows[0];
      if (!job) {
        let method = "conversations_create",
          args: Record<string, unknown> = {
            title: b.title,
            operationId: randomUUID(),
            ...(b.project_ref ? { projectRef: b.project_ref } : {}),
          },
          missionId = null,
          answer = null,
          expected = 0;
        if (b.remote_id) {
          const m = (
            await db.query(
              "SELECT * FROM nora_runtime.missions m WHERE session_id=$1 AND status='succeeded' AND result IS NOT NULL AND NOT EXISTS(SELECT 1 FROM nora_runtime.shared_outbox o WHERE o.mission_id=m.id) ORDER BY created_at,id LIMIT 1",
              [b.session_id],
            )
          ).rows[0];
          if (!m) {
            await db.query(
              "UPDATE nora_runtime.shared_conversations SET next_at=now()+interval '10 seconds' WHERE session_id=$1",
              [b.session_id],
            );
            return null;
          }
          method = "conversations_append";
          missionId = m.id;
          answer = m.result;
          expected = b.last_sequence + 1;
          args = {
            conversationId: b.remote_id,
            operationId: randomUUID(),
            message: {
              role: "user",
              state: "completed",
              content: m.display_prompt ?? m.prompt,
              attachments: [],
            },
          };
        }
        job = (
          await db.query(
            "INSERT INTO nora_runtime.shared_outbox(id,session_id,mission_id,method,args,answer,expected_sequence) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
            [
              randomUUID(),
              b.session_id,
              missionId,
              method,
              JSON.stringify(args),
              answer,
              expected,
            ],
          )
        ).rows[0];
      }
      const token = randomUUID();
      await db.query(
        "UPDATE nora_runtime.shared_conversations SET lease_token=$2,lease_until=now()+interval '90 seconds' WHERE session_id=$1",
        [b.session_id, token],
      );
      return {
        sessionId: b.session_id,
        accountId: b.account_id,
        token,
        job: {
          id: job.id,
          method: job.method,
          args: job.args,
          answer: job.answer,
          expectedSequence: job.expected_sequence,
        },
      };
    });
  }
  private async fence(db: PoolClient, c: SharedClaim) {
    if (
      !(
        await db.query(
          "SELECT 1 FROM nora_runtime.shared_conversations WHERE session_id=$1 AND lease_token=$2 AND lease_until>now() FOR UPDATE",
          [c.sessionId, c.token],
        )
      ).rowCount
    )
      throw new DomainError(
        "LEASE_LOST",
        "Publication reprise par un autre worker.",
      );
  }
  async advance(c: SharedClaim, t: SharedTransition) {
    await transaction(this.pool, async (db) => {
      await this.fence(db, c);
      if (t.kind === "created") {
        await db.query(
          "UPDATE nora_runtime.shared_conversations SET remote_id=$2 WHERE session_id=$1",
          [c.sessionId, t.remoteId],
        );
        await db.query(
          "UPDATE nora_runtime.shared_outbox SET done=true WHERE id=$1",
          [c.job.id],
        );
      } else if (t.kind === "stage") {
        const expected =
          t.sequence === undefined ? c.job.expectedSequence : t.sequence + 1;
        await db.query(
          "UPDATE nora_runtime.shared_outbox SET method=$2,args=$3,expected_sequence=$4 WHERE id=$1",
          [c.job.id, t.method, JSON.stringify(t.args), expected],
        );
        if (t.sequence !== undefined)
          await db.query(
            "UPDATE nora_runtime.shared_conversations SET last_sequence=$2 WHERE session_id=$1",
            [c.sessionId, t.sequence],
          );
      } else {
        await db.query(
          "UPDATE nora_runtime.shared_outbox SET done=true WHERE id=$1",
          [c.job.id],
        );
        await db.query(
          "UPDATE nora_runtime.shared_conversations SET last_sequence=$2,published=published+1,last_published_at=now() WHERE session_id=$1",
          [c.sessionId, t.sequence],
        );
      }
      await db.query(
        "UPDATE nora_runtime.shared_conversations SET lease_token=NULL,lease_until=NULL,error=NULL,failures=0,next_at=now() WHERE session_id=$1",
        [c.sessionId],
      );
    });
  }
  async failed(c: SharedClaim, code: string) {
    const safe = [
      "DATA_CONNECTION_REQUIRED",
      "DATA_AUTH_REQUIRED",
      "DATA_UNAVAILABLE",
      "DATA_OUTCOME_UNKNOWN",
      "DATA_CONFLICT",
      "DATA_NOT_FOUND",
      "DATA_INVALID",
      "DATA_ARCHIVED",
      "REMOTE_CHANGED",
    ].includes(code)
      ? code
      : "DATA_OUTCOME_UNKNOWN";
    const fatal = [
      "REMOTE_CHANGED",
      "DATA_NOT_FOUND",
      "DATA_INVALID",
      "DATA_ARCHIVED",
    ].includes(safe);
    await transaction(this.pool, async (db) => {
      await this.fence(db, c);
      await db.query(
        "UPDATE nora_runtime.shared_conversations SET error=$2,failures=least(failures+1,10),next_at=CASE WHEN $3 THEN 'infinity'::timestamptz ELSE now()+least(300,10*power(2,least(failures,5)))*interval '1 second' END,lease_token=NULL,lease_until=NULL WHERE session_id=$1",
        [c.sessionId, safe, fatal],
      );
    });
  }
}
