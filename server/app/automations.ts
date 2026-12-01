import { setTimeout as delay } from "node:timers/promises";
import { loadConfig } from "./config.js";
import { composeData } from "./compose.js";
import { runAutomationCycle } from "../application/automation-cycle.js";
async function main() {
  const data = composeData(loadConfig()),
    stop = new AbortController();
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => stop.abort());
  try {
    while (!stop.signal.aborted) {
      try {
        await data.eventRules.route();
        await runAutomationCycle(
          data.automations,
          (owner, key, input) =>
            new Promise((resolve, reject) =>
              data.profiles.run(owner, () => {
                void data.missions.submit(key, input).then(resolve, reject);
              }),
            ),
        );
      } catch {
        console.error('{"event":"automation_cycle_failed"}');
      }
      await delay(15000, undefined, { signal: stop.signal }).catch(() => {});
    }
  } finally {
    await data.pool.end();
  }
}
main().catch(() => {
  console.error('{"event":"automation_startup_failed"}');
  process.exitCode = 1;
});
