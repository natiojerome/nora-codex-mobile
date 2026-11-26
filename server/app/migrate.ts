import { Pool } from "pg";
import {
  migrate,
  provisionRuntimeRole,
} from "../modules/storage/postgres/migrate.js";
async function main() {
  const url =
    process.env.NORA_MIGRATION_DATABASE_URL ?? process.env.NORA_DATABASE_URL;
  if (!url) throw new Error("Migration database URL required");
  const pool = new Pool({
    connectionString: url,
    connectionTimeoutMillis: 5000,
    max: 1,
  });
  try {
    const applied = await migrate(pool);
    const capacity = Number(process.env.NORA_CAPACITY ?? 2);
    if (!Number.isSafeInteger(capacity) || capacity < 1)
      throw new Error("Invalid capacity");
    await pool.query(
      "UPDATE nora_runtime.settings SET capacity=$1 WHERE singleton",
      [capacity],
    );
    if (process.env.NORA_RUNTIME_DATABASE_PASSWORD)
      await provisionRuntimeRole(
        pool,
        process.env.NORA_RUNTIME_DATABASE_PASSWORD,
      );
    console.log(JSON.stringify({ applied }));
  } finally {
    await pool.end();
  }
}
main().catch(() => {
  console.error('{"event":"migration_failed"}');
  process.exitCode = 1;
});
