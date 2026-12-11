import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";

test("Execution recovery gateway requires explicit verification and preserves version/idempotence without starting another run", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-recovery-")),
    auth = new BrowserAuth(folder);
  await auth.init();
  const token = await auth.issue();
  const api = Fastify(),
    calls: { body: unknown; key: unknown }[] = [];
  api.post("/v1/missions/:id/reconcile", async (req) => {
    calls.push({ body: req.body, key: req.headers["idempotency-key"] });
    return { status: "cancelled" };
  });
  await api.listen({ host: "127.0.0.1", port: 0 });
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    apiOrigin:
      "http://127.0.0.1:" + (api.server.address() as { port: number }).port,
    apiToken: "q".repeat(40),
  });
  const id = randomUUID(),
    key = randomUUID(),
    headers = {
      origin: "https://nora.test",
      cookie: "__Host-nora-session=" + token,
      "idempotency-key": key,
    };
  try {
    const send = (payload: Record<string, unknown>, h = headers) =>
      app.inject({
        method: "POST",
        url: "/ui/missions/" + id + "/reconcile",
        headers: h,
        payload,
      });
    assert.equal((await send({ expectedVersion: 2 })).statusCode, 400);
    assert.equal(
      (await send({ expectedVersion: 2, effectsVerified: false })).statusCode,
      400,
    );
    assert.equal(
      (
        await send({
          expectedVersion: 2,
          effectsVerified: true,
          outcome: { status: "succeeded", result: "fake" },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await send(
          { expectedVersion: 2, effectsVerified: true },
          { ...headers, origin: "https://evil.test" },
        )
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await send(
          { expectedVersion: 2, effectsVerified: true },
          { ...headers, cookie: "" },
        )
      ).statusCode,
      401,
    );
    assert.equal(calls.length, 0);
    assert.equal(
      (await send({ expectedVersion: 2, effectsVerified: true })).statusCode,
      200,
    );
    assert.deepEqual(calls, [
      { body: { expectedVersion: 2, outcome: { status: "cancelled" } }, key },
    ]);
  } finally {
    await app.close();
    await api.close();
    await rm(folder, { recursive: true, force: true });
  }
});

test("Continuation gateway keeps the same mission and strict version/idempotence without asking effects verification", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-continue-http-")),
    auth = new BrowserAuth(folder);
  await auth.init();
  const token = await auth.issue();
  const api = Fastify(),
    calls: { url: string; body: unknown; key: unknown }[] = [];
  api.post("/v1/missions/:id/retry", async (req) => {
    calls.push({
      url: req.url,
      body: req.body,
      key: req.headers["idempotency-key"],
    });
    return { status: "queued" };
  });
  await api.listen({ host: "127.0.0.1", port: 0 });
  const app = buildBrowser({
      origin: "https://nora.test",
      auth,
      apiOrigin:
        "http://127.0.0.1:" + (api.server.address() as { port: number }).port,
      apiToken: "q".repeat(40),
    }),
    id = randomUUID(),
    key = randomUUID(),
    headers = {
      origin: "https://nora.test",
      cookie: "__Host-nora-session=" + token,
      "idempotency-key": key,
    };
  const send = (payload: Record<string, unknown>, h = headers) =>
    app.inject({
      method: "POST",
      url: "/ui/missions/" + id + "/continue",
      headers: h,
      payload,
    });
  try {
    assert.equal((await send({})).statusCode, 400);
    assert.equal(
      (await send({ expectedVersion: 2, effectsVerified: true })).statusCode,
      400,
    );
    assert.equal(
      (await send({ expectedVersion: 2, policy: "yolo" })).statusCode,
      400,
    );
    assert.equal(
      (
        await send(
          { expectedVersion: 2 },
          { ...headers, origin: "https://evil.test" },
        )
      ).statusCode,
      403,
    );
    assert.equal(
      (await send({ expectedVersion: 2 }, { ...headers, cookie: "" }))
        .statusCode,
      401,
    );
    assert.equal(calls.length, 0);
    assert.equal((await send({ expectedVersion: 2 })).statusCode, 200);
    assert.deepEqual(calls, [
      {
        url: "/v1/missions/" + id + "/retry",
        body: { expectedVersion: 2, resolution: "continue" },
        key,
      },
    ]);
  } finally {
    await app.close();
    await api.close();
    await rm(folder, { recursive: true, force: true });
  }
});
