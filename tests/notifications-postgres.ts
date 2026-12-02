import type { Pool } from "pg";
import assert from "node:assert/strict";
import { createECDH, randomUUID } from "node:crypto";
import { PostgresNotifications } from "../server/modules/storage/postgres/notifications.js";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
import { createStore } from "../server/modules/storage/postgres/store.js";
import { Missions } from "../server/application/missions.js";
import { Worker } from "../server/application/worker.js";
import { codexCapabilities } from "../server/modules/engines/codex/engine.js";
import { buildApi } from "../server/interfaces/http/api.js";
export async function qualifyNotifications(
  pool: Pool,
  admin: Pool,
  directory: string,
) {
  const owner = randomUUID(),
    other = randomUUID(),
    scope = new RequestProfile(),
    scoped = profilePool(pool, scope),
    repo = new PostgresNotifications(scoped),
    dispatcher = new PostgresNotifications(pool),
    store = createStore(scoped, 1);
  const run = <T>(who: string, work: () => Promise<T>) =>
    new Promise<T>((resolve, reject) =>
      scope.run(who, () => void work().then(resolve, reject)),
    );
  const engine = {
      provider: "chatgpt" as const,
      model: "synthetic",
      effort: null,
    },
    session = randomUUID(),
    hash = "a".repeat(64),
    hash2 = "b".repeat(64);
  const service = new Missions(
    store,
    { resolve: async () => directory },
    { maxAttempts: 1, allowWorkspaceWrite: false },
    codexCapabilities,
  );
  await run(owner, () => store.createSession(session, "one", engine));
  const worker = new Worker(
    createStore(pool, 1),
    {
      capabilities: codexCapabilities,
      execute: async () => "Synthetic result",
    },
    { resolve: async () => directory },
    {
      capacity: 1,
      leaseSeconds: 60,
      heartbeatMs: 1000,
      missionTimeoutMs: 5000,
    },
  );
  const submit = () =>
    run(owner, () =>
      service.submit(randomUUID(), {
        sessionId: session,
        workspace: "one",
        prompt: "Synthetic notification proof",
        policy: "read-only",
        maxAttempts: 1,
      }),
    );
  const first = await submit();
  assert(await worker.once(new AbortController().signal));
  const list = await run(owner, () => repo.list(owner));
  assert.equal(list.items.length, 1);
  assert.equal(list.unread, 1);
  assert.equal(list.items[0]!.kind, "completed");
  assert.deepEqual(await dispatcher.claim(), []);
  const ec = createECDH("prime256v1");
  ec.generateKeys();
  const sub = {
    endpoint: "https://fcm.googleapis.com/fcm/send/isolated-fixture",
    keys: {
      p256dh: ec.getPublicKey().toString("base64url"),
      auth: Buffer.alloc(16, 1).toString("base64url"),
    },
  };
  const pref = await run(owner, () => repo.preferences(owner));
  assert.equal(pref.value.pushEnabled, false);
  await run(owner, () =>
    repo.subscribe(
      owner,
      hash,
      new Date(Date.now() + 86400000).toISOString(),
      sub,
      pref.version,
    ),
  );
  assert.equal(
    (await run(owner, () => repo.browser(owner, hash))).active,
    true,
  );
  assert.deepEqual(await dispatcher.claim(), []); // no backfill
  const second = await submit();
  assert(await worker.once(new AbortController().signal));
  const jobs = await Promise.all([dispatcher.claim(), dispatcher.claim()]);
  assert.equal(jobs.flat().length, 1);
  const job = jobs.flat()[0]!;
  assert.equal(job.owner, owner);
  assert(await dispatcher.ready(job.id, job.token));
  await dispatcher.finish(job.id, job.token, "accepted");
  await dispatcher.finish(job.id, job.token, "accepted");
  assert.equal((await run(owner, () => repo.list(owner))).items.length, 2);
  await run(owner, () => repo.seenThrough(owner, list.through));
  const newer = await run(owner, async () =>
    repo.get(owner, (await run(owner, () => repo.list(owner))).items[0]!.id),
  );
  assert.equal(newer.readAt, null);
  assert.deepEqual((await run(other, () => repo.list(owner))).items, []);
  await assert.rejects(
    run(other, () => repo.get(other, newer.id)),
    { code: "NOT_FOUND" },
  );
  const current = await run(owner, () => repo.preferences(owner));
  await run(owner, () =>
    repo.savePreferences(owner, current.version, {
      ...current.value,
      completed: false,
    }),
  );
  await assert.rejects(
    run(owner, () =>
      repo.savePreferences(owner, current.version, current.value),
    ),
    { code: "CONFLICT" },
  );
  await submit();
  assert(await worker.once(new AbortController().signal));
  assert.equal((await run(owner, () => repo.list(owner))).items.length, 2);
  // A transaction rollback cannot leave a notification.
  await admin.query("BEGIN");
  try {
    await admin.query(
      "UPDATE nora_runtime.missions SET status='failed',version=version+1 WHERE id=$1",
      [first.id],
    );
  } finally {
    await admin.query("ROLLBACK");
  }
  assert.equal((await run(owner, () => repo.list(owner))).items.length, 2);
  await admin.query(
    "UPDATE nora_runtime.missions SET status='needs_reconciliation',version=version+1 WHERE id=$1",
    [second.id],
  );
  const attention = (await run(owner, () => repo.list(owner))).items[0]!;
  assert.equal(attention.kind, "attention");
  await admin.query(
    "UPDATE nora_runtime.missions SET status='needs_reconciliation',version=version+1 WHERE id=$1",
    [second.id],
  );
  assert.equal((await run(owner, () => repo.list(owner))).items.length, 3);
  const attentionJob = (await dispatcher.claim())[0]!;
  assert(attentionJob);
  await run(owner, () => repo.seen(owner, attention.id));
  assert.equal(
    await dispatcher.ready(attentionJob.id, attentionJob.token),
    false,
  );
  await dispatcher.finish(attentionJob.id, attentionJob.token, "skipped");
  const op = randomUUID();
  assert.deepEqual(
    await run(owner, () => repo.test(owner, hash, op)),
    await run(owner, () => repo.test(owner, hash, op)),
  );
  await assert.rejects(
    run(owner, () => repo.test(owner, hash, randomUUID())),
    { code: "CONFLICT" },
  );
  let testJob = (await dispatcher.claim())[0]!;
  assert(testJob);
  await admin.query(
    "UPDATE nora_runtime.push_deliveries SET lease_until=now()-interval '1 second' WHERE id=$1",
    [testJob.id],
  );
  const replaced = (await dispatcher.claim())[0]!;
  assert(replaced);
  assert.notEqual(replaced.token, testJob.token);
  await assert.rejects(
    dispatcher.finish(testJob.id, testJob.token, "accepted"),
    { code: "CONFLICT" },
  );
  testJob = replaced;
  await dispatcher.finish(testJob.id, testJob.token, "retry", 10);
  assert(
    (
      await admin.query(
        "SELECT available_at>now() AS delayed FROM nora_runtime.push_deliveries WHERE id=$1",
        [testJob.id],
      )
    ).rows[0].delayed,
  );
  await admin.query(
    "UPDATE nora_runtime.push_deliveries SET available_at=now()-interval '1 second',attempt=4 WHERE id=$1",
    [testJob.id],
  );
  testJob = (await dispatcher.claim())[0]!;
  await dispatcher.finish(testJob.id, testJob.token, "retry");
  assert.equal(
    (
      await admin.query(
        "SELECT status FROM nora_runtime.push_deliveries WHERE id=$1",
        [testJob.id],
      )
    ).rows[0].status,
    "rejected",
  );
  // Endpoint replacement is idempotent and leaves only one active binding.
  const latest = await run(owner, () => repo.preferences(owner));
  await run(owner, () =>
    repo.subscribe(
      owner,
      hash2,
      new Date(Date.now() + 86400000).toISOString(),
      sub,
      latest.version,
    ),
  );
  assert.equal(
    (await run(owner, () => repo.browser(owner, hash))).active,
    false,
  );
  assert.equal(
    (await run(owner, () => repo.browser(owner, hash2))).active,
    true,
  );
  await assert.rejects(
    run(owner, () =>
      repo.subscribe(
        owner,
        hash,
        new Date(Date.now() + 86400000).toISOString(),
        { ...sub, endpoint: "https://127.0.0.1/admin" },
        latest.version + 1,
      ),
    ),
    { code: "INVALID" },
  );

  // Toggling off then on must not revive an older leased/pending message.
  const resumePref = await run(owner, () => repo.preferences(owner));
  await admin.query(
    "UPDATE nora_runtime.push_deliveries SET status='pending',available_at=now() WHERE id=$1",
    [testJob.id],
  );
  await run(owner, () => repo.unsubscribe(owner, hash2));
  await run(owner, () =>
    repo.subscribe(
      owner,
      hash2,
      new Date(Date.now() + 86400000).toISOString(),
      sub,
      resumePref.version,
    ),
  );
  assert.deepEqual(await dispatcher.claim(), []);
  const api = buildApi(service, {
    notifications: repo,
    profileScope: scope,
    token: "synthetic-notification-api-token-".repeat(2),
    bodyBytes: 1048576,
    pageSize: 100,
    health: async () => {},
  });
  try {
    assert.equal(
      (await api.inject({ method: "GET", url: "/v1/notifications" }))
        .statusCode,
      401,
    );
    const headers = {
      authorization: "Bearer " + "synthetic-notification-api-token-".repeat(2),
      "x-nora-profile": owner,
      "x-nora-browser-binding": hash2,
    };
    assert.equal(
      (await api.inject({ method: "GET", url: "/v1/push/browser", headers }))
        .statusCode,
      200,
    );
    const read = await api.inject({
      method: "GET",
      url: "/v1/push/browser",
      headers,
    });
    assert(!read.body.includes(sub.endpoint));
    assert(!read.body.includes(sub.keys.auth));
    assert.equal(
      (
        await api.inject({
          method: "POST",
          url: "/v1/push/outbox/claim",
          headers,
          payload: {},
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await api.inject({
          method: "PUT",
          url: "/v1/notifications/preferences",
          headers,
          payload: {
            expectedVersion: 99,
            value: { ...latest.value, evil: true },
          },
        })
      ).statusCode,
      400,
    );
  } finally {
    await api.close();
  }
}
