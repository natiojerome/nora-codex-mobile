import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm, rename, unlink } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import {
  AdminTransactions,
  AdminFailure,
  adminHash,
  type AdminDriver,
} from "@nora/admin-core";
import { LocalAdministration } from "../server/modules/mcp-connections/local-administration.js";
import { toolArgumentsValidator } from "../server/modules/tool-validation/ajv/index.js";
test("A lost Unix response after the effect reaches the harness as unknown; receipt reconciliation and replay never repeat it", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-admin-loss-")),
    socket = path.join(dir, "control.sock"),
    owner = randomUUID(),
    file = path.join(dir, "client.json"),
    tx = new AdminTransactions(path.join(dir, "journal"));
  let value = 0,
    writes = 0,
    drop = true;
  const driver: AdminDriver = {
    read: async () => ({ value }),
    view: (s) => s as Record<string, unknown>,
    target: async (_s, c) => ({
      value: (c as { upstreamPort: number }).upstreamPort,
    }),
    write: async (_s, target) => {
      value = (target as { value: number }).value;
      writes++;
    },
  };
  const server = http.createServer(async (req, res) => {
    if (req.url === "/v1/health") {
      res.end(
        JSON.stringify({
          ready: true,
          resources: { caddy: true, ufw: true, automations: true },
        }),
      );
      return;
    }
    let text = "";
    for await (const b of req) text += b;
    const input = JSON.parse(text),
      result = await tx.execute(
        owner,
        input.resource,
        driver,
        input.method,
        input.arguments,
      );
    if (drop && input.method === "admin_apply") {
      drop = false;
      req.socket.destroy();
      return;
    }
    res.end(JSON.stringify(result));
  });
  await new Promise<void>((r) => server.listen(socket, r));
  await writeFile(
    file,
    JSON.stringify({
      format: 1,
      owner,
      socket,
      token: "synthetic-fixture-".repeat(4),
    }),
    { mode: 0o600 },
  );
  try {
    const broker = new LocalAdministration(
        () => owner,
        toolArgumentsValidator(),
        file,
      ),
      context = { projectId: null, policy: "workspace-write" as const },
      tools = await broker.catalog(context),
      apply = tools.find((t) => t.name === "local_caddy_admin_apply")!,
      get = tools.find((t) => t.name === "local_caddy_admin_operation_get")!,
      operationId = randomUUID(),
      args = {
        operationId,
        expectedRevision: adminHash({ value: 0 }),
        change: {
          action: "upsert",
          id: randomUUID(),
          domain: "response-loss.example.test",
          upstreamPort: 8080,
        },
      },
      input = { ...apply, context, callId: "lost-response", arguments: args };
    await assert.rejects(
      () => broker.call(input),
      (e) => (e as { code?: string }).code === "OUTCOME_UNKNOWN",
    );
    assert.equal(writes, 1);
    assert.equal(
      (
        await broker.call({
          ...get,
          context,
          callId: "reconcile",
          arguments: { operationId },
        })
      ).status,
      "succeeded",
    );
    assert.equal((await broker.call(input)).status, "succeeded");
    assert.equal(writes, 1);
    assert.equal(value, 8080);
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
    await rm(dir, { recursive: true, force: true });
  }
});
test("Failure persisting the final receipt after the effect preserves the pending record and reports unknown", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-admin-journal-loss-")),
    owner = randomUUID(),
    folder = path.join(dir, "caddy", owner),
    moved = folder + ".retained",
    tx = new AdminTransactions(dir);
  let value = 0,
    writes = 0;
  const driver: AdminDriver = {
    read: async () => ({ value }),
    view: (s) => s as Record<string, unknown>,
    target: async () => ({ value: 1 }),
    write: async () => {
      value = 1;
      writes++;
      await rename(folder, moved);
      await writeFile(folder, "simulate-unwritable-journal");
    },
  };
  const operationId = randomUUID();
  try {
    try {
      await assert.rejects(
        () =>
          tx.execute(owner, "caddy", driver, "admin_apply", {
            operationId,
            expectedRevision: adminHash({ value: 0 }),
            change: { value: 1 },
          }),
        (e) => e instanceof AdminFailure && e.code === "OUTCOME_UNKNOWN",
      );
    } finally {
      await unlink(folder);
      await rename(moved, folder);
    }
    assert.equal(writes, 1);
    assert.equal(
      (
        await new AdminTransactions(dir).execute(
          owner,
          "caddy",
          driver,
          "admin_operation_get",
          { operationId },
        )
      ).status,
      "succeeded",
    );
    assert.equal(writes, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
