import { runPublicationCycle } from "../application/publication-cycle.js";
import { setTimeout as delay } from "node:timers/promises";
import { loadConfig } from "./config.js";
import { composeWorker } from "./compose.js";
async function main() {
  const config = loadConfig(),
    data = await composeWorker(config),
    shutdown = new AbortController();
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => shutdown.abort());
  try {
    await Promise.all([
      ...Array.from({ length: config.NORA_CAPACITY }, async () => {
        while (!shutdown.signal.aborted) {
          try {
            if (!(await data.worker.once(shutdown.signal)))
              await delay(config.NORA_POLL_MS, undefined, {
                signal: shutdown.signal,
              });
          } catch {
            if (shutdown.signal.aborted) break;
            console.error('{"event":"worker_iteration_failed"}');
            await delay(config.NORA_POLL_MS, undefined, {
              signal: shutdown.signal,
            }).catch(() => {});
          }
        }
      }),
      (async () => {
        while (!shutdown.signal.aborted) {
          const published = await runPublicationCycle(
            data.sync,
            data.publication,
            (event, count) => {
              if (!shutdown.signal.aborted)
                console.error(JSON.stringify({ event, count }));
            },
          );
          await delay(published ? 250 : 2000, undefined, {
            signal: shutdown.signal,
          }).catch(() => {});
        }
      })(),
    ]);
  } finally {
    await data.pool.end();
  }
}
main().catch(() => {
  console.error('{"event":"worker_startup_failed"}');
  process.exitCode = 1;
});
