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
  automatic: r?.automatic === true,
  publishedMessages:
    Number(r?.published_messages ?? 0) + Number(r?.imported_messages ?? 0),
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
    if (!s.rows[0] || s.rows[0].internal)
      throw new DomainError("NOT_FOUND", "Conversation introuvable.");
    if (s.rows[0].project && s.rows[0].project.accountId !== accountId)
      throw new DomainError("CONFLICT", "Compte du projet différent.");
    return s.rows[0];
  }
  async read(sessionId: string, accountId: string) {
    return transaction(this.pool, async (db) => {
      await this.owner(db, sessionId, accountId);
      const { rows } = await db.query(
        "SELECT b.*,COALESCE((SELECT (snapshot->>'through')::int FROM nora_runtime.conversation_imports WHERE session_id=b.session_id),0) AS imported_messages,(SELECT COALESCE(sum(CASE WHEN part='exchange' THEN 2 ELSE 1 END),0) FROM nora_runtime.shared_outbox o WHERE o.session_id=b.session_id AND o.done AND o.mission_id IS NOT NULL) AS published_messages FROM nora_runtime.shared_conversations b WHERE session_id=$1",
        [sessionId],
      );
      if (rows[0] && rows[0].account_id !== accountId)
        throw new DomainError("CONFLICT", "Copie liée à un autre compte.");
      const content = await db.query(
        "SELECT (EXISTS(SELECT 1 FROM nora_runtime.missions WHERE session_id=$1) OR EXISTS(SELECT 1 FROM nora_runtime.conversation_imports WHERE session_id=$1)) AS present",
        [sessionId],
      );
      return { ...status(rows[0]), draft: !content.rows[0].present };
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
        "SELECT account_id,automatic FROM nora_runtime.shared_conversations WHERE session_id=$1 FOR UPDATE",
        [sessionId],
      );
      if (rows[0] && rows[0].account_id !== accountId)
        throw new DomainError("CONFLICT", "Copie liée à un autre compte.");
      if (rows[0]?.automatic && !enabled)
        throw new DomainError(
          "INVALID",
          "La sauvegarde est automatique lorsque le compte Conversations est connecté.",
        );
      await db.query(
        "UPDATE nora_runtime.shared_conversations SET enabled=$2,next_at=now(),error=NULL,failures=0 WHERE session_id=$1",
        [sessionId, enabled],
      );
    });
    return this.read(sessionId, accountId);
  }
  async claim(): Promise<SharedClaim | null> {
    // An idle thread must not make ready work in another thread sleep for a poll interval.
    for (let scanned = 0; scanned < 32; scanned++) {
      const value = await this.nextClaim();
      if (value !== "idle") return value;
    }
    return null;
  }
  private async nextClaim(): Promise<SharedClaim | "idle" | null> {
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
        let part: SharedClaim["job"]["part"] = "exchange",
          metadata: SharedClaim["job"]["metadata"] | null = null;
        const local = await this.owner(db, b.session_id, b.account_id);
        const content = await db.query(
          "SELECT (EXISTS(SELECT 1 FROM nora_runtime.missions WHERE session_id=$1) OR EXISTS(SELECT 1 FROM nora_runtime.conversation_imports WHERE session_id=$1)) AS present",
          [b.session_id],
        );
        const shouldArchive =
          Boolean(local.deleted_at) || !content.rows[0].present;
        if (b.remote_id && shouldArchive !== b.locally_archived) {
          part = "lifecycle";
          method = "conversations_get";
          args = { id: b.remote_id };
          expected = b.last_sequence;
          metadata = {
            title: local.title,
            projectRef: local.project
              ? { namespace: "nora-projects", id: local.project.id }
              : null,
            emptyOnly: !local.deleted_at && !content.rows[0].present,
            status: shouldArchive ? "archived" : "active",
          };
        } else if (shouldArchive) {
          await db.query(
            "UPDATE nora_runtime.shared_conversations SET next_at=now()+interval '10 seconds' WHERE session_id=$1",
            [b.session_id],
          );
          return "idle" as const;
        } else if (b.remote_id && b.automatic) {
          const projectRef = local.project
            ? { namespace: "nora-projects", id: local.project.id }
            : null;
          expected = b.last_sequence;
          if (
            local.title !== b.title ||
            (b.project_ref?.id ?? null) !== (projectRef?.id ?? null) ||
            (b.project_ref?.namespace ?? null) !==
              (projectRef?.namespace ?? null)
          ) {
            part = "metadata";
            method = "conversations_get";
            args = { id: b.remote_id };
            metadata = { title: local.title, projectRef };
          } else {
            const candidates = await db.query(
              `SELECT * FROM (
              SELECT m.*, 'user'::text AS part, m.created_at AS message_at FROM nora_runtime.missions m WHERE m.session_id=$1
              AND (m.status NOT IN ('queued','running') OR NOT EXISTS(SELECT 1 FROM nora_runtime.conversation_imports WHERE session_id=m.session_id)) AND NOT EXISTS(SELECT 1 FROM nora_runtime.shared_outbox o WHERE o.mission_id=m.id AND o.part IN ('exchange','user'))
              UNION ALL
              SELECT m.*, 'assistant'::text AS part, m.updated_at AS message_at FROM nora_runtime.missions m WHERE m.session_id=$1 AND m.status='succeeded' AND m.result IS NOT NULL
              AND EXISTS(SELECT 1 FROM nora_runtime.shared_outbox o WHERE o.mission_id=m.id AND o.part='user' AND o.done)
              AND NOT EXISTS(SELECT 1 FROM nora_runtime.shared_outbox o WHERE o.mission_id=m.id AND o.part IN ('exchange','assistant'))
            ) messages ORDER BY message_at,created_at,id,part DESC LIMIT 1`,
              [b.session_id],
            );
            const m = candidates.rows[0];
            if (!m) {
              await db.query(
                "UPDATE nora_runtime.shared_conversations SET next_at=now()+interval '10 seconds' WHERE session_id=$1",
                [b.session_id],
              );
              return "idle" as const;
            }
            part = m.part;
            missionId = m.id;
            expected = b.last_sequence + 1;
            if (part === "user") {
              method = "conversations_append";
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
            } else {
              method = "conversations_turn_start";
              answer = m.result;
              args = {
                conversationId: b.remote_id,
                operationId: randomUUID(),
                leaseSeconds: 120,
              };
            }
          }
        } else if (b.remote_id) {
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
            return "idle" as const;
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
            "INSERT INTO nora_runtime.shared_outbox(id,session_id,mission_id,method,args,answer,expected_sequence,part,metadata) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *",
            [
              randomUUID(),
              b.session_id,
              missionId,
              method,
              JSON.stringify(args),
              answer,
              expected,
              part,
              metadata ? JSON.stringify(metadata) : null,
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
          part: job.part,
          ...(job.metadata ? { metadata: job.metadata } : {}),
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
      } else if (t.kind === "lifecycle") {
        await db.query(
          "UPDATE nora_runtime.shared_conversations SET locally_archived=$2 WHERE session_id=$1",
          [c.sessionId, t.archived],
        );
        await db.query(
          "UPDATE nora_runtime.shared_outbox SET done=true WHERE id=$1",
          [c.job.id],
        );
      } else if (t.kind === "metadata") {
        await db.query(
          "UPDATE nora_runtime.shared_conversations SET title=$2,project_ref=$3::jsonb WHERE session_id=$1",
          [
            c.sessionId,
            t.title,
            t.projectRef ? JSON.stringify(t.projectRef) : null,
          ],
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
        "UPDATE nora_runtime.shared_conversations SET lease_token=NULL,lease_until=NULL,error=NULL,failures=0,next_at=now()+$2*interval '1 second' WHERE session_id=$1",
        [c.sessionId, t.kind === "stage" ? (t.delaySeconds ?? 0) : 0],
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
