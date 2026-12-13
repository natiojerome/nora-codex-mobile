import type { Pool, PoolClient } from "pg";
import { isDeepStrictEqual } from "node:util";
import { randomUUID } from "node:crypto";
import type { Mission } from "../../../contracts/mission.js";
import { DomainError } from "../../../contracts/mission.js";
import type {
  ContextArchive,
  ContextEntry,
  ContextSummary,
  ContextSummaryInput,
} from "../../../contracts/conversation-context.js";
import { transaction, event } from "./database.js";
const entries = `WITH anchor AS (SELECT m.session_id,m.created_at,m.id FROM nora_runtime.missions m JOIN nora_runtime.sessions s ON s.id=m.session_id WHERE m.id=$1 AND s.deleted_at IS NULL), entries AS (
 SELECT 'mission:'||m.id::text AS ref,m.created_at,m.status,m.prompt AS usr,COALESCE(m.result,'') AS assistant
 FROM nora_runtime.missions m JOIN anchor a ON a.session_id=m.session_id WHERE (m.created_at,m.id)<=(a.created_at,a.id)
 UNION ALL SELECT 'import:'||(x.ordinality-1)::text, (x.value->>'createdAt')::timestamptz,'imported',
 CASE WHEN x.value->>'role'='user' THEN x.value->>'content' ELSE '' END,
 CASE WHEN x.value->>'role'='assistant' THEN x.value->>'content' ELSE '' END
 FROM nora_runtime.conversation_imports i JOIN anchor a ON a.session_id=i.session_id,
 LATERAL jsonb_array_elements(i.snapshot->'messages') WITH ORDINALITY AS x
 WHERE x.value->>'role' IN ('user','assistant') AND x.value->>'state'='completed'
)`;
export class PostgresContextArchive implements ContextArchive {
  constructor(
    private readonly pool: Pool,
    private readonly mission: Pick<Mission, "id" | "sessionId" | "attempt">,
  ) {}
  private async scope(db: Pool | PoolClient = this.pool, write = false) {
    const r = await db.query(
      `SELECT s.id, EXISTS(SELECT 1 FROM nora_runtime.conversation_imports i WHERE i.session_id=s.id) AS imported FROM nora_runtime.sessions s JOIN nora_runtime.missions m ON m.session_id=s.id WHERE m.id=$1 AND s.id=$2 AND s.deleted_at IS NULL ${write ? "AND m.status='running' AND m.attempt=$3 AND m.lease_until>now() FOR UPDATE OF s,m" : ""}`,
      write
        ? [this.mission.id, this.mission.sessionId, this.mission.attempt]
        : [this.mission.id, this.mission.sessionId],
    );
    if (!r.rowCount)
      throw new DomainError(
        write ? "CONFLICT" : "NOT_FOUND",
        "Conversation inaccessible ou tentative inactive.",
      );
    return !!r.rows[0].imported;
  }
  async page(
    query = "",
    before?: string,
    artifacts = false,
    characters = 600,
    knownTotal?: number,
  ) {
    const imported = await this.scope();
    // Native recent history can stop after eleven rows. Mixed timelines and search retain the complete union.
    const native =
      !query &&
      !artifacts &&
      !imported &&
      (!before ||
        /^mission:[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(before));
    const r = native
      ? await this.pool.query(
          `WITH anchor AS MATERIALIZED (
         SELECT m.session_id,m.created_at,m.id FROM nora_runtime.missions m
         JOIN nora_runtime.sessions s ON s.id=m.session_id WHERE m.id=$1 AND s.deleted_at IS NULL
       ), recent AS (
         SELECT m.id,m.created_at,m.prompt,m.result,m.status FROM nora_runtime.missions m
         WHERE m.session_id=(SELECT session_id FROM anchor)
         AND (m.created_at,m.id)<=(SELECT created_at,id FROM anchor)
         AND ($2::uuid IS NULL OR (m.created_at,m.id)<(
           SELECT b.created_at,b.id FROM nora_runtime.missions b
           WHERE b.id=$2 AND b.session_id=(SELECT session_id FROM anchor) AND (b.created_at,b.id)<=(SELECT created_at,id FROM anchor)))
         ORDER BY m.created_at DESC,m.id DESC LIMIT 11
       )
       SELECT 'mission:'||id::text AS ref,status,left(prompt,$3) AS usr,left(coalesce(result,''),$3) AS assistant,
          length(prompt)>$3 OR length(coalesce(result,''))>$3 AS excerpted,
          coalesce($4::integer,(SELECT count(*)::integer FROM nora_runtime.missions t
           WHERE t.session_id=(SELECT session_id FROM anchor) AND (t.created_at,t.id)<=(SELECT created_at,id FROM anchor))) AS total
       FROM recent ORDER BY created_at DESC,id DESC`,
          [
            this.mission.id,
            before?.slice(8) ?? null,
            characters,
            knownTotal ?? null,
          ],
        )
      : await this.pool.query(
          entries.replace("entries AS (", "chat_entries AS (") +
            `, entries AS (SELECT * FROM chat_entries WHERE NOT $4 UNION ALL SELECT 'artifact:'||t.id::text,t.created_at,'tool_result','',t.body FROM nora_runtime.context_artifacts t JOIN anchor a ON t.session_id=a.session_id JOIN nora_runtime.missions m ON m.id=t.mission_id WHERE $4 AND (m.created_at,m.id)<=(a.created_at,a.id)) SELECT ref,status,substring(usr FROM greatest(1,strpos(lower(usr),lower($2))-200) FOR $5) AS usr,substring(assistant FROM greatest(1,strpos(lower(assistant),lower($2))-200) FOR $5) AS assistant,length(usr)>$5 OR length(assistant)>$5 AS excerpted,
    coalesce($6::integer,(SELECT count(*)::integer FROM entries WHERE $2='' OR strpos(lower(usr||E'\n'||assistant),lower($2))>0)) AS total
    FROM entries WHERE ($2='' OR strpos(lower(usr||E'\n'||assistant),lower($2))>0)
    AND ($3::text IS NULL OR (created_at,ref)<(SELECT created_at,ref FROM entries WHERE ref=$3))
    ORDER BY created_at DESC,ref DESC LIMIT 11`,
          [
            this.mission.id,
            query,
            before ?? null,
            artifacts,
            characters,
            knownTotal ?? null,
          ],
        );
    return {
      items: r.rows.slice(0, 10).map(
        (x) =>
          ({
            ref: x.ref,
            status: x.status,
            user: x.usr,
            assistant: x.assistant,
            ...(x.excerpted ? { excerpted: true } : {}),
          }) as ContextEntry,
      ),
      next: r.rows.length > 10 ? (r.rows[9].ref as string) : null,
      total: r.rows[0]?.total ?? 0,
    };
  }
  private async source(db: Pool | PoolClient, ref: string): Promise<string> {
    const r = ref.startsWith("artifact:")
      ? await db.query(
          "SELECT t.body AS text FROM nora_runtime.context_artifacts t JOIN nora_runtime.missions m ON m.id=t.mission_id JOIN nora_runtime.missions a ON a.id=$3 WHERE t.session_id=$1 AND t.id::text=$2 AND (m.created_at,m.id)<=(a.created_at,a.id)",
          [this.mission.sessionId, ref.slice(9), this.mission.id],
        )
      : await db.query(
          entries +
            " SELECT usr||E'\n'||assistant AS text FROM entries WHERE ref=$2",
          [this.mission.id, ref],
        );
    if (!r.rows[0])
      throw new DomainError(
        "NOT_FOUND",
        "Source introuvable dans cette conversation.",
      );
    return r.rows[0].text as string;
  }
  async read(ref: string, offset = 0) {
    await this.scope();
    const text = await this.source(this.pool, ref),
      end = Math.min(text.length, offset + 12000);
    return {
      ref,
      text: text.slice(offset, end),
      nextOffset: end < text.length ? end : null,
      totalCharacters: text.length,
    };
  }
  async summary(revision?: number): Promise<ContextSummary | null> {
    await this.scope();
    const r = await this.pool.query(
      "SELECT c.revision,c.mission_id,c.content FROM nora_runtime.context_summaries c JOIN nora_runtime.missions m ON m.id=c.mission_id JOIN nora_runtime.missions a ON a.id=$3 WHERE c.session_id=$1 AND ($2::integer IS NULL OR c.revision=$2) AND (m.created_at,m.id)<=(a.created_at,a.id) ORDER BY c.revision DESC LIMIT 1",
      [this.mission.sessionId, revision ?? null, this.mission.id],
    );
    return r.rows[0]
      ? {
          revision: r.rows[0].revision,
          missionId: r.rows[0].mission_id,
          content: r.rows[0].content,
        }
      : null;
  }
  async save(
    expectedRevision: number,
    content: ContextSummaryInput,
  ): Promise<ContextSummary> {
    return transaction(this.pool, async (db) => {
      await this.scope(db, true);
      const r = await db.query(
        "SELECT revision,mission_id,content FROM nora_runtime.context_summaries WHERE session_id=$1 ORDER BY revision DESC LIMIT 1",
        [this.mission.sessionId],
      );
      const old = r.rows[0];
      // Same expected version and exact content is an idempotent retry, not a second revision.
      if (
        old?.revision === expectedRevision + 1 &&
        old.mission_id === this.mission.id &&
        isDeepStrictEqual(old.content, content)
      )
        return {
          revision: old.revision,
          missionId: old.mission_id,
          content: old.content,
        };
      if ((old?.revision ?? 0) !== expectedRevision)
        throw new DomainError(
          "CONFLICT",
          "La synthèse a changé. Relire sa révision.",
        );
      const sources = new Map<string, string>();
      for (const notes of Object.values(content)) {
        if (!Array.isArray(notes)) continue;
        for (const note of notes)
          for (const source of note.sources) {
            let text = sources.get(source.ref);
            if (text === undefined) {
              text = await this.source(db, source.ref);
              sources.set(source.ref, text);
            }
            if (!text.includes(source.quote))
              throw new DomainError(
                "INVALID",
                "La citation ne figure pas dans sa source.",
              );
          }
      }
      const revision = expectedRevision + 1;
      await db.query(
        "INSERT INTO nora_runtime.context_summaries(session_id,revision,mission_id,content) VALUES($1,$2,$3,$4)",
        [
          this.mission.sessionId,
          revision,
          this.mission.id,
          JSON.stringify(content),
        ],
      );
      await event(db, this.mission.id, "context.summarySaved", { revision });
      return { revision, missionId: this.mission.id, content };
    });
  }
  async artifact(key: string, text: string) {
    if (text.length > 4000000)
      throw new DomainError(
        "INVALID",
        "Sortie trop volumineuse pour les archives.",
      );
    return transaction(this.pool, async (db) => {
      await this.scope(db, true);
      const id = randomUUID();
      const r = await db.query(
        "INSERT INTO nora_runtime.context_artifacts(id,session_id,mission_id,key,body) VALUES($1,$2,$3,$4,$5) ON CONFLICT(mission_id,key) DO NOTHING RETURNING id",
        [id, this.mission.sessionId, this.mission.id, key, text],
      );
      if (r.rowCount) return "artifact:" + id;
      const old = await db.query(
        "SELECT id,body FROM nora_runtime.context_artifacts WHERE mission_id=$1 AND key=$2",
        [this.mission.id, key],
      );
      if (old.rows[0]?.body !== text)
        throw new DomainError(
          "CONFLICT",
          "Une autre sortie est déjà enregistrée pour cet appel.",
        );
      return "artifact:" + old.rows[0].id;
    });
  }
}
