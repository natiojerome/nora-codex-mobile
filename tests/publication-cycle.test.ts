import test from "node:test";
import assert from "node:assert/strict";
import { runPublicationCycle } from "../server/application/publication-cycle.js";
test("Publication cycle: discovery failure does not starve queued messages, errors remain reported", async () => {
  const events: { event: string; count: number }[] = [];
  let calls = 0;
  const report = (event: string, count: number) =>
    events.push({ event, count });
  const publication = {
    once: async () => {
      calls++;
      return true;
    },
  };
  assert.equal(
    await runPublicationCycle(
      {
        once: async () => {
          throw Error("synthetic private discovery failure");
        },
      },
      publication,
      report,
    ),
    true,
  );
  assert.equal(calls, 1);
  assert.deepEqual(events, [
    { event: "profile_sync_discovery_failed", count: 1 },
  ]);
  await runPublicationCycle(
    { once: async () => ({ failed: 2 }) },
    publication,
    report,
  );
  assert.equal(calls, 2);
  assert.deepEqual(events.at(-1), { event: "profile_sync_failed", count: 2 });
  assert.equal(
    await runPublicationCycle(
      { once: async () => ({ failed: 0 }) },
      {
        once: async () => {
          throw Error("synthetic publication failure");
        },
      },
      report,
    ),
    false,
  );
  assert.deepEqual(events.at(-1), {
    event: "shared_publication_iteration_failed",
    count: 1,
  });
  assert(!JSON.stringify(events).includes("private"));
});
