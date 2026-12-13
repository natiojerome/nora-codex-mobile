import type { Pool } from "pg";
import type { Lookup, Overview } from "../../../contracts/overview.js";
import { missionRow, transaction } from "./database.js";
import { scopeFor } from "./work-plan.js";

export function overview(pool: Pool, health: Overview["health"]): Overview {
  return {
    health,
    receipt: (key) =>
      transaction(pool, async (db) => {
        const guard = await db.query(
          "SELECT pg_try_advisory_xact_lock(hashtextextended($1,0)) AS held",
          ["request:" + key],
        );
        if (!guard.rows[0].held) return { status: "processing" as const };
        const row = (
          await db.query(
            `SELECT m.* FROM nora_runtime.requests r JOIN nora_runtime.missions m ON m.id=r.mission_id JOIN nora_runtime.sessions s ON s.id=m.session_id WHERE r.key=$1 AND NOT s.internal AND s.deleted_at IS NULL`,
            [key],
          )
        ).rows[0];
        return row
          ? { status: "accepted" as const, mission: missionRow(row) }
          : { status: "unknown" as const };
      }),
    async revision(session) {
      const scope = await scopeFor(pool, session);
      const r = await pool.query(
        `WITH visible AS (SELECT m.id,m.version,m.updated_at FROM nora_runtime.missions m JOIN nora_runtime.sessions s ON s.id=m.session_id WHERE s.id=$1 AND s.deleted_at IS NULL AND NOT s.internal ORDER BY m.created_at DESC,m.id DESC LIMIT 50)
 SELECT md5(jsonb_build_array(
 (SELECT jsonb_agg(jsonb_build_array(v.id,v.version,v.updated_at,(SELECT e.sequence FROM nora_runtime.events e WHERE e.mission_id=v.id ORDER BY sequence DESC LIMIT 1)) ORDER BY v.id) FROM visible v),
 (SELECT max(updated_at) FROM nora_runtime.missions WHERE delegation_parent IN(SELECT id FROM visible)),
 (SELECT max(updated_at) FROM nora_runtime.work_plans WHERE profile_id IS NOT DISTINCT FROM $2::uuid AND scope_kind=$3 AND scope_key=$4)
 )::text) AS revision`,
        [session, scope.owner, scope.kind, scope.key],
      );
      return { revision: r.rows[0].revision };
    },
    async find(q: Lookup) {
      const r = await pool.query(
        `WITH threads AS (
 SELECT s.id,s.title,s.project->>'name' AS project,coalesce(u.data->'archived' ? s.id::text,false) AS archived
 FROM nora_runtime.sessions s LEFT JOIN nora_runtime.profile_ui u ON u.account_id=coalesce(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton))
 WHERE NOT s.internal AND s.deleted_at IS NULL AND ($1='' OR s.project->>'id'=$1 OR strpos(lower(s.project->>'name'),lower($1))>0)
 ), blocked AS (
 SELECT DISTINCT ON (latest.mission_id) latest.mission_id, task->>'title' AS title
 FROM nora_runtime.work_plans p
 JOIN LATERAL (SELECT mission_id FROM nora_runtime.work_plan_revisions rev WHERE rev.plan_id=p.id ORDER BY revision DESC LIMIT 1) latest ON true
 CROSS JOIN LATERAL jsonb_array_elements(p.plan->'tasks') task
 WHERE $2='today' AND task->>'status'='blocked' ORDER BY latest.mission_id,p.updated_at DESC,task->>'id'
 ), entries AS (
 SELECT s.*,m.id::text AS ref,m.created_at AS at,CASE WHEN b.mission_id IS NOT NULL AND m.status NOT IN ('needs_reconciliation','queued','running') THEN 'blocked' ELSE m.status::text END AS status,coalesce(b.title,m.display_prompt,m.prompt) AS prompt,coalesce(m.result,'') AS answer,
 CASE WHEN $2='today' THEN b.mission_id IS NOT NULL OR m.status='needs_reconciliation' OR ((m.status='failed' OR (m.status='succeeded' AND strpos(m.result,repeat(chr(96),3)||'nora-ui')>0)) AND NOT EXISTS (SELECT 1 FROM nora_runtime.missions n WHERE n.session_id=s.id AND (n.created_at,n.id)>(m.created_at,m.id))) ELSE false END AS attention
 FROM threads s JOIN nora_runtime.missions m ON s.id=m.session_id LEFT JOIN blocked b ON b.mission_id=m.id
 UNION ALL SELECT s.*,'import-'||s.id::text||'-'||x.ordinality::text,(x.value->>'createdAt')::timestamptz,'imported',x.value->>'content','',false
 FROM threads s JOIN nora_runtime.conversation_imports i ON i.session_id=s.id,LATERAL jsonb_array_elements(i.snapshot->'messages') WITH ORDINALITY AS x
 WHERE $2='search' AND x.value->>'state'='completed' AND x.value->>'role' IN ('user','assistant')
 ), matches AS (
 SELECT *,row_number() OVER(ORDER BY attention DESC,at DESC,ref DESC) AS pos,
 count(*) FILTER(WHERE attention) OVER()::int AS pending,count(*) FILTER(WHERE status IN ('queued','running')) OVER()::int AS busy
 FROM entries WHERE ($3='' OR strpos(lower(concat_ws(' ',title,prompt,answer,project)),lower($3))>0)
 AND ($4='' OR status=$4) AND ($5::timestamptz IS NULL OR at>=$5) AND ($6::timestamptz IS NULL OR at<$6)
 AND ($7='' OR strpos(lower(concat_ws(' ',prompt,answer)),lower($7))>0)
 AND ($8='' OR archived=($8='yes'))
 AND ($2<>'files' OR (status='succeeded' AND (strpos(answer,'](/projects/')>0 OR strpos(answer,'](https://')>0)))
 ) SELECT id AS "sessionId",title,project,archived,ref,at,status,left(prompt,180) AS prompt,
 CASE WHEN $2='files' THEN left(answer,60000) ELSE substring(answer FROM greatest(1,strpos(lower(answer),lower($3))-45) FOR 180) END AS answer, attention,pending,busy
 FROM matches WHERE $9='' OR pos>(SELECT pos FROM matches WHERE ref=$9) ORDER BY pos LIMIT 21`,
        [
          q.project ?? "",
          q.mode,
          q.q ?? "",
          q.status ?? "",
          q.since ?? null,
          q.until ?? null,
          q.file ?? "",
          q.archive ?? "",
          q.before ?? "",
        ],
      );
      return {
        items: r.rows.slice(0, 20),
        next: r.rows.length > 20 ? r.rows[19].ref : null,
        pending: r.rows[0]?.pending ?? 0,
        busy: r.rows[0]?.busy ?? 0,
      };
    },
  };
}
