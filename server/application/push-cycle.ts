import type { PushSender } from "../contracts/notifications.js";
import type { Notifications } from "../contracts/notifications.js";
export async function runPushCycle(
  queue: Pick<Notifications, "claim" | "ready" | "finish">,
  sender: PushSender,
  validBrowser: (hash: string, owner: string) => Promise<boolean>,
) {
  let sent = 0;
  for (const job of await queue.claim()) {
    try {
      if (!(await validBrowser(job.browserHash, job.owner))) {
        await queue.finish(job.id, job.token, "stale");
        continue;
      }
      if (!(await queue.ready(job.id, job.token))) {
        await queue.finish(job.id, job.token, "skipped");
        continue;
      }
      const result = await sender.send(job);
      await queue.finish(job.id, job.token, result.outcome, result.retryAfter);
      if (result.outcome === "accepted") sent++;
    } catch {
      /* Unknown result keeps its lease; bounded retry and SW tag deduplication. */
    }
  }
  return sent;
}
