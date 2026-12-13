import { overview } from "../modules/storage/postgres/overview.js";
import { statfs, readFile } from "node:fs/promises";
import { HmacWebhookKeys } from "../modules/webhooks/signatures.js";
import { loadConfig, readPrivate } from "./config.js";
import { composeData } from "./compose.js";
import { buildApi } from "../interfaces/http/api.js";
async function main() {
  const config = loadConfig(),
    data = composeData(
      config,
      config.NORA_WEBHOOK_KEY_FILE
        ? new HmacWebhookKeys(await readPrivate(config.NORA_WEBHOOK_KEY_FILE))
        : undefined,
    );
  const api = buildApi(data.missions, {
    personas: data.personas,
    personaArchive: data.personaArchive,
    shared: data.shared,
    synchronization: data.synchronization,
    lifecycle: data.lifecycle,
    overview: overview(data.pool, async () => {
      await data.pool.query("SELECT 1");
      const fs = await statfs("/");
      const update = await readFile(
        "/var/lib/nora/codex-maintenance-summary.json",
        "utf8",
      )
        .then((s) => {
          const { status, appliedAt, checkedAt, attemptedAt, wanted, reason } =
            JSON.parse(s);
          return { status, appliedAt, checkedAt, attemptedAt, wanted, reason };
        })
        .catch(() => null);
      return {
        update,
        free: fs.bavail * fs.bsize,
        total: fs.blocks * fs.bsize,
        database: true,
      };
    }),
    profileScope: data.profiles,
    preferences: data.preferences,
    imports: data.imports,
    team: data.team,
    routingLimits: data.routingLimits,
    automations: data.automations,
    eventRules: data.eventRules,
    webhooks: data.webhooks,
    notifications: data.notifications,
    delegation: data.delegation,
    profileQuery: (sql, values) => data.pool.query(sql, values),
    token: await readPrivate(config.NORA_API_TOKEN_FILE),
    bodyBytes: config.NORA_API_BODY_BYTES,
    pageSize: config.NORA_PAGE_SIZE,
    health: async () => {
      await data.pool.query("SELECT 1");
    },
  });
  try {
    await api.listen({
      host: config.NORA_API_HOST,
      port: config.NORA_API_PORT,
    });
  } catch {
    await data.pool.end();
    throw new Error("API startup failed");
  }
  console.log(
    JSON.stringify({ event: "api_listening", port: config.NORA_API_PORT }),
  );
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => {
      void api.close().finally(() => data.pool.end());
    });
}
main().catch(() => {
  console.error('{"event":"api_startup_failed"}');
  process.exitCode = 1;
});
