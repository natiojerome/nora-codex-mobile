import test from "node:test";
import assert from "node:assert/strict";
import { createECDH, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import {
  validatePushSubscription,
  pushRetryDelay,
} from "../server/core/push.js";
import {
  webPushSender,
  generateVAPIDKeys,
  generateRequestDetails,
} from "../server/modules/notifications/web-push.js";
import { runPushCycle } from "../server/application/push-cycle.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import type {
  PushJob,
  PushOutcome,
} from "../server/contracts/notifications.js";
export function fixtureSubscription(
  endpoint = "https://fcm.googleapis.com/fcm/send/synthetic",
) {
  const ec = createECDH("prime256v1");
  ec.generateKeys();
  return {
    endpoint,
    keys: {
      p256dh: ec.getPublicKey().toString("base64url"),
      auth: Buffer.alloc(16, 7).toString("base64url"),
    },
  };
}
test("Push validates only trusted services; actual RFC8291 encryption/VAPID contains no private content", () => {
  const sub = fixtureSubscription(),
    keys = generateVAPIDKeys();
  validatePushSubscription(sub);
  for (const endpoint of [
    "http://fcm.googleapis.com/x",
    "https://127.0.0.1/x",
    "https://fcm.googleapis.com.attacker.test/x",
    "https://user@fcm.googleapis.com/x",
    "https://web.push.apple.com:444/x",
    "https://updates.push.services.mozilla.com/x#secret",
  ])
    assert.throws(() => validatePushSubscription({ ...sub, endpoint }), {
      code: "INVALID",
    });
  const payload = JSON.stringify({ notificationId: randomUUID() }),
    details = generateRequestDetails(sub, payload, {
      vapidDetails: { subject: "https://nora.example", ...keys },
      contentEncoding: "aes128gcm",
      TTL: 300,
    });
  assert.equal(details.headers["Content-Encoding"], "aes128gcm");
  assert(details.headers.Authorization);
  assert(Buffer.isBuffer(details.body));
  assert(!details.body!.toString().includes(payload));
  assert.equal(pushRetryDelay(100, 99999), 3600);
  assert.equal(
    typeof webPushSender(keys, "https://nora.example").send,
    "function",
  );
});
test("Push cycle checks browser and latest preference/lease before sending; unknown outcomes do not ack", async () => {
  const job: PushJob = {
    id: randomUUID(),
    token: randomUUID(),
    owner: randomUUID(),
    browserHash: "a".repeat(64),
    notificationId: randomUUID(),
    subscription: fixtureSubscription(),
  };
  let sends = 0;
  const receipts: PushOutcome[] = [];
  const queue = {
    claim: async () => [job],
    ready: async () => true,
    finish: async (_id: string, _token: string, outcome: PushOutcome) => {
      receipts.push(outcome);
      return { ok: true as const };
    },
  };
  const sender = {
    send: async () => {
      sends++;
      return { outcome: "accepted" as const };
    },
  };
  await runPushCycle(queue, sender, async () => false);
  assert.equal(sends, 0);
  assert.equal(receipts.at(-1), "stale");
  await runPushCycle(
    { ...queue, ready: async () => false },
    sender,
    async () => true,
  );
  assert.equal(sends, 0);
  assert.equal(receipts.at(-1), "skipped");
  assert.equal(await runPushCycle(queue, sender, async () => true), 1);
  const before = receipts.length;
  await runPushCycle(
    queue,
    {
      send: async () => {
        throw Error("unknown");
      },
    },
    async () => true,
  );
  assert.equal(receipts.length, before);
});
test("Browser push binding never survives logout, expiry or another profile", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-push-auth-"));
  try {
    const auth = new BrowserAuth(folder);
    await auth.init();
    const owner = randomUUID(),
      token = await auth.issue(owner),
      binding = (await auth.binding(token))!;
    assert(await auth.validBinding(binding.hash, owner));
    assert(!(await auth.validBinding(binding.hash, randomUUID())));
    assert(!(await auth.validBinding("../" + binding.hash, owner)));
    const expiredToken = await auth.issue(owner),
      expired = (await auth.binding(expiredToken))!;
    await writeFile(
      path.join(folder, "sessions", expired.hash),
      JSON.stringify({ expiresAt: 0, accountId: owner }),
    );
    assert(!(await auth.validBinding(expired.hash, owner)));
    await auth.logout(token);
    assert(!(await auth.validBinding(binding.hash, owner)));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
test("Service worker shows generic tagged notifications and opens only a validated same-origin route", async () => {
  const listeners = new Map<string, (e: any) => void>(),
    shown: any[] = [],
    opened: string[] = [],
    waits: Promise<unknown>[] = [];
  const self = {
    location: { origin: "https://nora.example" },
    addEventListener: (name: string, fn: (e: any) => void) =>
      listeners.set(name, fn),
    registration: {
      showNotification: async (...value: any[]) => {
        shown.push(value);
      },
    },
    clients: {
      matchAll: async () => [],
      openWindow: async (url: string) => opened.push(url),
    },
  };
  const sw = await readFile("apps/web/sw.js", "utf8");
  assert(!sw.includes('addEventListener("fetch"'));
  vm.runInNewContext(sw, { self, URL, encodeURIComponent });
  const id = randomUUID();
  listeners.get("push")!({
    data: {
      json: () => ({ notificationId: id, prompt: "NEVER DISPLAY THIS" }),
    },
    waitUntil: (p: Promise<unknown>) => waits.push(p),
  });
  await Promise.all(waits);
  assert.equal(shown[0][0], "Nora");
  assert(!JSON.stringify(shown).includes("NEVER"));
  assert.equal(shown[0][1].tag, "nora-" + id);
  listeners.get("notificationclick")!({
    notification: { close: () => {}, data: { notificationId: id } },
    waitUntil: (p: Promise<unknown>) => waits.push(p),
  });
  await Promise.all(waits);
  assert.equal(
    opened[0],
    "https://nora.example/notifications?notification=" + id,
  );
  listeners.get("push")!({
    data: { json: () => ({ notificationId: "https://attacker.test/" }) },
    waitUntil: (p: Promise<unknown>) => waits.push(p),
  });
  assert.equal(shown.length, 1);
});
