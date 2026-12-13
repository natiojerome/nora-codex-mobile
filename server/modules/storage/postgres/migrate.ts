import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import type { Pool } from "pg";
import { transaction } from "./database.js";
export async function migrate(pool: Pool) {
  return transaction(pool, async (db) => {
    await db.query(
      "SELECT pg_advisory_xact_lock(hashtextextended('nora-runtime-migrations-v1',0))",
    );
    await db.query("CREATE SCHEMA IF NOT EXISTS nora_runtime");
    await db.query(
      "CREATE TABLE IF NOT EXISTS nora_runtime.schema_migrations(name text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now())",
    );
    const folder = new URL("./migrations/", import.meta.url);
    const files = (await readdir(folder))
      .filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f))
      .sort();
    const { rows } = await db.query(
      "SELECT name,checksum FROM nora_runtime.schema_migrations ORDER BY name",
    );
    if (!files.length || rows.some((r, i) => r.name !== files[i]))
      throw new Error("Migration history does not match this release");
    const applied: string[] = [];
    for (const name of files) {
      const sql = await readFile(new URL(name, folder), "utf8"),
        checksum = createHash("sha256").update(sql).digest("hex");
      const previous = rows.find((r) => r.name === name);
      if (previous) {
        if (previous.checksum !== checksum)
          throw new Error("Applied migration checksum mismatch");
        continue;
      }
      await db.query(sql);
      await db.query(
        "INSERT INTO nora_runtime.schema_migrations(name,checksum) VALUES($1,$2)",
        [name, checksum],
      );
      applied.push(name);
    }
    return applied;
  });
}
export async function provisionRuntimeRole(pool: Pool, password: string) {
  await transaction(pool, async (db) => {
    const roles = await db.query(
      "SELECT rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname='nora_app'",
    );
    if (roles.rows[0] && Object.values(roles.rows[0]).some(Boolean))
      throw new Error("Unsafe runtime database role");
    if (!roles.rows.length)
      await db.query(
        "CREATE ROLE nora_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS",
      );
    const query = await db.query(
      "SELECT format('ALTER ROLE nora_app PASSWORD %L', $1::text) AS sql",
      [password],
    );
    await db.query(String(query.rows[0].sql));
    await db.query("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
    await db.query(
      "ALTER ROLE nora_app SET log_parameter_max_length_on_error=0",
    );
    await db.query("GRANT USAGE ON SCHEMA nora_runtime TO nora_app");
    await db.query(
      "GRANT SELECT,INSERT,UPDATE ON nora_runtime.notification_preferences,nora_runtime.notifications,nora_runtime.push_subscriptions,nora_runtime.push_deliveries TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT,UPDATE ON nora_runtime.webhook_sources,nora_runtime.webhook_daily,nora_runtime.webhook_receipts TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT,UPDATE ON nora_runtime.event_roots,nora_runtime.domain_events,nora_runtime.event_rules,nora_runtime.event_deliveries TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT,UPDATE ON nora_runtime.automations,nora_runtime.automation_runs TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT,UPDATE ON nora_runtime.routing_limits,nora_runtime.provider_cooldowns TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT ON nora_runtime.routing_reservations TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT,UPDATE ON nora_runtime.dev_team_settings TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT ON nora_runtime.dev_team_operations TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT ON nora_runtime.conversation_imports TO nora_app",
    );
    await db.query(
      "GRANT SELECT ON nora_runtime.profile_ui_cache_origin TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT,UPDATE ON nora_runtime.profile_ui TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT ON nora_runtime.profile_ui_deleted_prompts,nora_runtime.profile_ui_operations TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT ON nora_runtime.profile_legacy TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT,UPDATE ON nora_runtime.profile_settings TO nora_app",
    );
    await db.query(
      "GRANT SELECT,UPDATE(default_policy) ON nora_runtime.settings TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT,UPDATE ON nora_runtime.shared_conversations,nora_runtime.shared_outbox,nora_runtime.sessions,nora_runtime.missions,nora_runtime.attempts,nora_runtime.requests TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT ON nora_runtime.events,nora_runtime.work_plan_revisions TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT,UPDATE ON nora_runtime.work_plans TO nora_app",
    );
    await db.query(
      "GRANT SELECT,INSERT ON nora_runtime.context_summaries,nora_runtime.context_artifacts TO nora_app",
    );
    await db.query(
      "GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA nora_runtime TO nora_app",
    );
  });
}
