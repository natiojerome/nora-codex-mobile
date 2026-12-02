import type { Pool } from "pg";
import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import { PostgresWebhooks } from "../server/modules/storage/postgres/webhooks.js";
import { PostgresAutomations } from "../server/modules/storage/postgres/automations.js";
import { PostgresEventRules } from "../server/modules/storage/postgres/event-rules.js";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
import { HmacWebhookKeys } from "../server/modules/webhooks/signatures.js";
import { createStore } from "../server/modules/storage/postgres/store.js";
import { Missions } from "../server/application/missions.js";
import { runAutomationCycle } from "../server/application/automation-cycle.js";
import { Worker } from "../server/application/worker.js";
import { executeAutomationScript } from "../server/modules/automation-scripts/workspace-summary.js";
import { codexCapabilities } from "../server/modules/engines/codex/engine.js";
import { buildApi } from "../server/interfaces/http/api.js";
export async function qualifyWebhooks(
  pool: Pool,
  admin: Pool,
  directory: string,
) {
  const owner = randomUUID(),
    other = randomUUID(),
    scope = new RequestProfile(),
    scoped = profilePool(pool, scope),
    keys = new HmacWebhookKeys("synthetic-webhook-master-key".repeat(4)),
    hooks = new PostgresWebhooks(scoped, keys),
    receiver = new PostgresWebhooks(pool, keys),
    rules = new PostgresEventRules(scoped),
    router = new PostgresEventRules(pool),
    tasks = new PostgresAutomations(scoped),
    clock = new PostgresAutomations(pool),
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
    task = randomUUID(),
    id = randomUUID(),
    ruleId = randomUUID();
  const service = new Missions(
    store,
    { resolve: async () => directory },
    { maxAttempts: 1, allowWorkspaceWrite: false },
    codexCapabilities,
  );
  await run(owner, () => store.createSession(session, "one", engine));
  await run(owner, () =>
    tasks.put(owner, task, 0, {
      name: "Webhook script target",
      prompt: "Synthetic readonly script",
      sessionId: session,
      schedule: null,
      action: { kind: "script", scriptId: "workspace-summary" },
      active: true,
      archived: false,
      notify: false,
    }),
  );
  const draft = {
    name: "Synthetic webhook",
    protocol: "standard" as const,
    eventType: "monitor.down",
    active: false,
    archived: false,
  };
  const metadataOnly = new PostgresWebhooks(scoped);
  assert.deepEqual(await run(owner, () => metadataOnly.list(owner)), []);
  await assert.rejects(
    run(owner, () => metadataOnly.rotate(owner, id, 1, randomUUID())),
    { code: "UNAVAILABLE" },
  );
  const first = await run(owner, () => hooks.put(owner, id, 0, draft));
  assert.equal(first.keyVersion, 0);
  const op = randomUUID(),
    credential = await run(owner, () =>
      hooks.rotate(owner, id, first.version, op),
    );
  assert.deepEqual(
    await run(owner, () => hooks.rotate(owner, id, first.version, op)),
    credential,
  );
  await assert.rejects(
    run(other, () => hooks.rotate(other, id, first.version, op)),
    { code: "NOT_FOUND" },
  );
  const active = await run(owner, () =>
    hooks.put(owner, id, credential.source.version, { ...draft, active: true }),
  );
  assert.deepEqual(await run(other, () => hooks.list(other)), []);
  await assert.rejects(
    run(other, () =>
      hooks.put(other, id, active.version, { ...draft, active: true }),
    ),
    { code: "NOT_FOUND" },
  );
  await run(owner, () =>
    rules.put(owner, ruleId, 0, {
      name: "Incoming webhook",
      source: { kind: "webhook", id },
      status: "succeeded",
      targetTaskId: task,
      cooldownSeconds: 60,
      active: true,
      archived: false,
    }),
  );
  const raw = Buffer.from(' { "type":"monitor.down", "resourceId":"srv_12" } '),
    external = randomUUID(),
    timestamp = String(Math.floor(Date.now() / 1000));
  const headers = {
    "webhook-id": external,
    "webhook-timestamp": timestamp,
    "webhook-signature":
      "v1," +
      createHmac("sha256", Buffer.from(credential.secret.slice(6), "base64"))
        .update(external + "." + timestamp + ".")
        .update(raw)
        .digest("base64"),
  };
  const api = buildApi(service, {
    webhooks: hooks,
    eventRules: rules,
    profileScope: scope,
    token: "synthetic-api-token-".repeat(3),
    bodyBytes: 1048576,
    pageSize: 100,
    health: async () => {},
  });
  try {
    assert.equal(
      (await api.inject({ method: "GET", url: "/v1/webhooks" })).statusCode,
      401,
    );
    const bad = await api.inject({
      method: "POST",
      url: "/hooks/" + id,
      headers: {
        "content-type": "application/json",
        ...headers,
        "webhook-signature": "v1,bad",
      },
      payload: raw,
    });
    assert.equal(bad.statusCode, 401);
    const rejected = await api.inject({
      method: "POST",
      url: "/hooks/" + id,
      headers: {
        "content-type": "application/json",
        ...headers,
        "x-nora-profile": other,
      },
      payload: raw,
    });
    assert.equal(rejected.statusCode, 400);
    const big = await api.inject({
      method: "POST",
      url: "/hooks/" + id,
      headers: { "content-type": "application/json", ...headers },
      payload: Buffer.alloc(32769, 32),
    });
    assert.equal(big.statusCode, 413);
    const [a, b] = await Promise.all([
      api.inject({
        method: "POST",
        url: "/hooks/" + id,
        headers: { "content-type": "application/json", ...headers },
        payload: raw,
      }),
      api.inject({
        method: "POST",
        url: "/hooks/" + id,
        headers: { "content-type": "application/json", ...headers },
        payload: raw,
      }),
    ]);
    assert.deepEqual([a.statusCode, b.statusCode].sort(), [200, 202]);
    assert.equal(a.json().eventId, b.json().eventId);
    assert.equal(
      (await run(owner, () => hooks.get(owner, id))).receipts.length,
      1,
    );
    const ev = (
      await admin.query(
        "SELECT * FROM nora_runtime.domain_events WHERE webhook_source_id=$1",
        [id],
      )
    ).rows[0];
    assert.equal(ev.mission_id, null);
    assert.equal(ev.webhook_resource_id, "srv_12");
    await Promise.all([router.route(), router.route()]);
    const history = await run(owner, () => rules.get(owner, ruleId));
    assert.equal(history.deliveries.length, 1);
    assert.equal(history.deliveries[0]!.event.type, "nora.webhook.received");
    assert(!JSON.stringify(history).includes(credential.secret));
    await runAutomationCycle(clock, (account, key, input) =>
      run(account, () => service.submit(key, input)),
    );
    let modelCalls = 0;
    const worker = new Worker(
      createStore(pool, 1),
      {
        capabilities: codexCapabilities,
        execute: async (input) => {
          if (input.mission.scriptId) return executeAutomationScript(input);
          modelCalls++;
          return "forbidden";
        },
      },
      { resolve: async () => directory },
      {
        capacity: 1,
        leaseSeconds: 60,
        heartbeatMs: 1000,
        missionTimeoutMs: 5000,
      },
    );
    assert(await worker.once(new AbortController().signal));
    assert.equal(
      (await run(owner, () => tasks.get(owner, task))).runs[0]!.status,
      "succeeded",
    );
    assert.equal(modelCalls, 0);
    // Same identity with a different signed body is a conflict, never a second event.
    const changed = Buffer.from('{"type":"monitor.down","resourceId":"other"}'),
      changedHeaders = {
        ...headers,
        "webhook-signature":
          "v1," +
          createHmac(
            "sha256",
            Buffer.from(credential.secret.slice(6), "base64"),
          )
            .update(external + "." + timestamp + ".")
            .update(changed)
            .digest("base64"),
      };
    await assert.rejects(receiver.receive(id, changed, changedHeaders), {
      code: "CONFLICT",
    });

    await admin.query(
      "UPDATE nora_runtime.event_rules SET last_triggered_at=NULL WHERE id=$1",
      [ruleId],
    );
    const pendingId = randomUUID(),
      pendingHeaders = {
        ...headers,
        "webhook-id": pendingId,
        "webhook-signature":
          "v1," +
          createHmac(
            "sha256",
            Buffer.from(credential.secret.slice(6), "base64"),
          )
            .update(pendingId + "." + timestamp + ".")
            .update(raw)
            .digest("base64"),
      };
    await receiver.receive(id, raw, pendingHeaders);
    await router.route();
    assert.equal(
      (
        await admin.query(
          "SELECT count(*)::int AS n FROM nora_runtime.automation_runs WHERE task_id=$1 AND status='pending'",
          [task],
        )
      ).rows[0].n,
      1,
    );
    // Source rotation invalidates old signatures, is idempotent and pauses reception.
    const rotated = await run(owner, () =>
      hooks.rotate(owner, id, active.version, randomUUID()),
    );
    assert.equal(rotated.source.active, false);
    assert.equal(
      (
        await admin.query(
          "SELECT count(*)::int AS n FROM nora_runtime.automation_runs WHERE task_id=$1 AND status='skipped' AND reason='SOURCE_CHANGED'",
          [task],
        )
      ).rows[0].n,
      1,
    );
    await assert.rejects(receiver.receive(id, raw, headers), { code: "AUTH" });
    const newerHeaders = {
      ...headers,
      "webhook-signature":
        "v1," +
        createHmac("sha256", Buffer.from(rotated.secret.slice(6), "base64"))
          .update(external + "." + timestamp + ".")
          .update(raw)
          .digest("base64"),
    };
    await assert.rejects(receiver.receive(id, raw, newerHeaders), {
      code: "DISABLED",
    });
    const resumed = await run(owner, () =>
      hooks.put(owner, id, rotated.source.version, { ...draft, active: true }),
    );
    // Valid other type gets a receipt without an outbox event.
    const ignoreBody = Buffer.from('{"type":"other.event"}'),
      ignoreId = randomUUID(),
      ignoreHeaders = {
        ...newerHeaders,
        "webhook-id": ignoreId,
        "webhook-signature":
          "v1," +
          createHmac("sha256", Buffer.from(rotated.secret.slice(6), "base64"))
            .update(ignoreId + "." + timestamp + ".")
            .update(ignoreBody)
            .digest("base64"),
      };
    assert.equal(
      (await receiver.receive(id, ignoreBody, ignoreHeaders)).status,
      "ignored",
    );
    await admin.query(
      "UPDATE nora_runtime.webhook_sources SET minute=date_trunc('minute',now()),minute_count=60 WHERE id=$1",
      [id],
    );
    await assert.rejects(receiver.receive(id, ignoreBody, ignoreHeaders), {
      code: "RATE_LIMIT",
    });
    await admin.query(
      "UPDATE nora_runtime.webhook_sources SET minute_count=0 WHERE id=$1",
      [id],
    );
    await admin.query(
      "UPDATE nora_runtime.webhook_daily SET count=1000 WHERE account_id=$1",
      [owner],
    );
    const more = Buffer.from('{"type":"monitor.down"}'),
      moreId = randomUUID(),
      moreHeaders = {
        ...newerHeaders,
        "webhook-id": moreId,
        "webhook-signature":
          "v1," +
          createHmac("sha256", Buffer.from(rotated.secret.slice(6), "base64"))
            .update(moreId + "." + timestamp + ".")
            .update(more)
            .digest("base64"),
      };
    await assert.rejects(receiver.receive(id, more, moreHeaders), {
      code: "RATE_LIMIT",
    });
    // RLS applies even if the caller asks the repository for the foreign owner.
    assert.deepEqual(await run(other, () => hooks.list(owner)), []);
    await assert.rejects(
      run(other, () =>
        scoped.query(
          "INSERT INTO nora_runtime.webhook_daily(account_id,day,count) VALUES($1,current_date,0)",
          [owner],
        ),
      ),
    );
    await assert.rejects(
      run(owner, () =>
        hooks.put(owner, id, resumed.version - 1, { ...draft, active: false }),
      ),
      { code: "CONFLICT" },
    );
  } finally {
    await api.close();
  }
  // GitHub body replay with changed delivery ID remains a single durable receipt.
  const ghid = randomUUID(),
    ghDraft = {
      ...draft,
      protocol: "github" as const,
      eventType: "issues.opened",
    };
  const gh = await run(owner, () => hooks.put(owner, ghid, 0, ghDraft)),
    ghkey = await run(owner, () =>
      hooks.rotate(owner, ghid, gh.version, randomUUID()),
    );
  await run(owner, () =>
    hooks.put(owner, ghid, ghkey.source.version, { ...ghDraft, active: true }),
  );
  await admin.query(
    "UPDATE nora_runtime.webhook_daily SET count=0 WHERE account_id=$1",
    [owner],
  );
  const body = Buffer.from(
      '{"action":"opened","issue":{"number":1,"body":"never persist this"}}',
    ),
    ghheaders = {
      "x-github-delivery": randomUUID(),
      "x-github-event": "issues",
      "x-hub-signature-256":
        "sha256=" +
        createHmac("sha256", ghkey.secret).update(body).digest("hex"),
    };
  const ghfirst = await receiver.receive(ghid, body, ghheaders),
    ghsecond = await receiver.receive(ghid, body, {
      ...ghheaders,
      "x-github-delivery": randomUUID(),
    });
  assert.equal(ghfirst.receiptId, ghsecond.receiptId);
  assert(ghsecond.duplicate);
  assert(
    !JSON.stringify(await run(owner, () => hooks.get(owner, ghid))).includes(
      "never persist",
    ),
  );
}
