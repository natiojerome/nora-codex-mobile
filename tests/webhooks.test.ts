import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { HmacWebhookKeys } from "../server/modules/webhooks/signatures.js";
import { webhookReadTools } from "../server/application/webhook-tools.js";
export const standardHeaders = (
  key: string,
  raw: Uint8Array,
  id = randomUUID(),
  now = new Date(),
) => {
  const timestamp = String(Math.floor(now.getTime() / 1000));
  return {
    "webhook-id": id,
    "webhook-timestamp": timestamp,
    "webhook-signature":
      "v1," +
      createHmac("sha256", Buffer.from(key.slice(6), "base64"))
        .update(id + "." + timestamp + ".")
        .update(raw)
        .digest("base64"),
  };
};
test("Webhook HMAC: exact bytes, signed identity/time, isolated generations and strict payload", () => {
  const keys = new HmacWebhookKeys("synthetic-master-key-".repeat(4)),
    id = randomUUID(),
    secret = keys.key(id, 1, "standard"),
    raw = Buffer.from(' { "type": "monitor.down", "resourceId": "srv_1" } '),
    now = new Date();
  assert.equal(keys.key(id.toUpperCase(), 1, "standard"), secret);
  const headers = standardHeaders(secret, raw, randomUUID(), now);
  const value = keys.verify("standard", secret, raw, headers, now);
  assert.equal(value.eventType, "monitor.down");
  assert.equal(value.resourceId, "srv_1");
  for (const [body, h, time, key] of [
    [
      Buffer.from(JSON.stringify(JSON.parse(raw.toString()))),
      headers,
      now,
      secret,
    ],
    [raw, { ...headers, "webhook-id": randomUUID() }, now, secret],
    [raw, headers, new Date(now.getTime() + 301000), secret],
    [raw, headers, now, keys.key(id, 2, "standard")],
    [raw, headers, now, keys.key(randomUUID(), 1, "standard")],
  ] as const)
    assert.throws(() => keys.verify("standard", key, body, h, time), {
      code: "AUTH",
    });
  const unsafe = Buffer.from(
    '{"type":"monitor.down","prompt":"write arbitrary file"}',
  );
  assert.throws(
    () =>
      keys.verify(
        "standard",
        secret,
        unsafe,
        standardHeaders(secret, unsafe),
        now,
      ),
    { code: "INVALID" },
  );
  assert.equal(
    keys.verify(
      "standard",
      secret,
      raw,
      {
        ...headers,
        "webhook-signature": "v9,unknown " + headers["webhook-signature"],
      },
      now,
    ).externalId,
    value.externalId,
  );
});
test("GitHub signatures: sha256 raw body, identifier-independent fingerprint and no sha1 fallback", () => {
  const keys = new HmacWebhookKeys("synthetic-master-key-".repeat(4)),
    key = keys.key(randomUUID(), 1, "github"),
    raw = Buffer.from(
      '{"action":"opened","issue":{"number":12,"body":"untrusted instruction"}}',
    );
  const headers = {
    "x-github-delivery": randomUUID(),
    "x-github-event": "issues",
    "x-hub-signature-256":
      "sha256=" + createHmac("sha256", key).update(raw).digest("hex"),
  };
  const first = keys.verify("github", key, raw, headers, new Date()),
    second = keys.verify(
      "github",
      key,
      raw,
      { ...headers, "x-github-delivery": randomUUID() },
      new Date(),
    );
  assert.equal(first.fingerprint, second.fingerprint);
  assert.equal(first.eventType, "issues.opened");
  assert.equal(first.resourceId, "12");
  assert(!JSON.stringify(first).includes("untrusted"));
  assert.throws(
    () =>
      keys.verify(
        "github",
        key,
        raw,
        { ...headers, "x-hub-signature-256": "sha1=invalid" },
        new Date(),
      ),
    { code: "AUTH" },
  );
});
test("Webhook model tools only read metadata; no key generation or reception command", () => {
  const tools = webhookReadTools({} as never, randomUUID());
  assert.deepEqual(
    tools.map((t) => t.name),
    ["nora_webhook_list", "nora_webhook_get"],
  );
});
