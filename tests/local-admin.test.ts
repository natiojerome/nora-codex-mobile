import { toolArgumentsValidator } from "../server/modules/tool-validation/ajv/index.js";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  AdminTransactions,
  AdminFailure,
  adminHash,
  serveAdminSocket,
  adminRequest,
  type AdminDriver,
} from "@nora/admin-core";
import { LocalAdministration } from "../server/modules/mcp-connections/local-administration.js";
const owner = randomUUID();
function fixture() {
  let value = 0,
    writes = 0,
    mode = "normal";
  const driver: AdminDriver = {
    read: async () => ({ value }),
    view: (s) => s as Record<string, unknown>,
    target: async (_s, c) => ({
      value:
        (c as { value: number; upstreamPort?: number }).upstreamPort ??
        (c as { value: number }).value,
    }),
    write: async (_before, after) => {
      writes++;
      if (mode === "before") throw Error();
      value = mode === "mixed" ? 999 : (after as { value: number }).value;
      if (mode === "after" || mode === "mixed") throw Error();
    },
  };
  return {
    driver,
    get value() {
      return value;
    },
    get writes() {
      return writes;
    },
    set mode(s: string) {
      mode = s;
    },
    set value(v: number) {
      value = v;
    },
  };
}
async function folder() {
  return mkdtemp(path.join(os.tmpdir(), "nora-admin-"));
}
test("Durable operations: CAS, concurrent requests, stable replay, divergent replay and guarded rollback", async () => {
  const dir = await folder(),
    f = fixture(),
    t = new AdminTransactions(dir);
  const exec = (method: Parameters<typeof t.execute>[3], args: unknown) =>
    t.execute(owner, "caddy", f.driver, method, args);
  try {
    const initial = await exec("admin_read", {}),
      operationId = randomUUID(),
      args = {
        operationId,
        expectedRevision: initial.revision,
        change: { value: 1 },
      };
    assert.equal(
      (
        await exec("admin_plan", {
          expectedRevision: initial.revision,
          change: { value: 1 },
        })
      ).executable,
      true,
    );
    assert.equal(f.writes, 0);
    const results = await Promise.allSettled([
      exec("admin_apply", args),
      exec("admin_apply", {
        ...args,
        operationId: randomUUID(),
        change: { value: 2 },
      }),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(f.writes, 1);
    assert.equal(
      (
        await new AdminTransactions(dir).execute(
          owner,
          "caddy",
          f.driver,
          "admin_apply",
          args,
        )
      ).status,
      "succeeded",
    );
    assert.equal(f.writes, 1);
    await assert.rejects(
      () => exec("admin_apply", { ...args, change: { value: 8 } }),
      (e) => e instanceof AdminFailure && e.code === "CONFLICT",
    );
    f.value = 3;
    await assert.rejects(
      () =>
        exec("admin_rollback", {
          operationId: randomUUID(),
          targetOperationId: operationId,
          expectedRevision: adminHash({ value: 3 }),
        }),
      (e) => e instanceof AdminFailure && e.code === "CONFLICT",
    );
    f.value = 1;
    assert.equal(
      (
        await exec("admin_rollback", {
          operationId: randomUUID(),
          targetOperationId: operationId,
          expectedRevision: adminHash({ value: 1 }),
        })
      ).status,
      "succeeded",
    );
    assert.equal(f.value, 0);
    await assert.rejects(
      () =>
        t.execute(randomUUID(), "caddy", f.driver, "admin_operation_get", {
          operationId,
        }),
      (e) => e instanceof AdminFailure && e.code === "NOT_FOUND",
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("Lost response: before effect, after effect and mixed outcomes reconcile without replaying", async () => {
  for (const [mode, status] of [
    ["before", "not_applied"],
    ["after", "succeeded"],
    ["mixed", "outcome_unknown"],
  ] as const) {
    const dir = await folder(),
      f = fixture(),
      t = new AdminTransactions(dir),
      operationId = randomUUID(),
      args = {
        operationId,
        expectedRevision: adminHash({ value: 0 }),
        change: { value: 1 },
      };
    f.mode = mode;
    try {
      assert.equal(
        (await t.execute(owner, "ufw", f.driver, "admin_apply", args)).status,
        status,
      );
      assert.equal(
        (
          await new AdminTransactions(dir).execute(
            owner,
            "ufw",
            f.driver,
            "admin_operation_get",
            { operationId },
          )
        ).status,
        status,
      );
      assert.equal(f.writes, 1);
      if (mode === "mixed") {
        await assert.rejects(
          () =>
            t.execute(owner, "ufw", f.driver, "admin_apply", {
              operationId: randomUUID(),
              expectedRevision: adminHash({ value: 999 }),
              change: { value: 4 },
            }),
          (e) => e instanceof AdminFailure && e.code === "OUTCOME_UNKNOWN",
        );
        f.value = 1;
        assert.equal(
          (
            await t.execute(owner, "ufw", f.driver, "admin_operation_get", {
              operationId,
            })
          ).status,
          "succeeded",
        );
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
});
test("Private transport and real stdio broker: ownership, schemas, readonly policy, digest and actual write", async () => {
  const dir = await folder(),
    socket = path.join(dir, "control.sock"),
    token = "synthetic-".repeat(8),
    file = path.join(dir, "client.json"),
    f = fixture(),
    t = new AdminTransactions(path.join(dir, "journal"));
  await writeFile(file, JSON.stringify({ format: 1, owner, token, socket }), {
    mode: 0o600,
  });
  const server = await serveAdminSocket(
    socket,
    token,
    (r, m, a) => t.execute(owner, r, f.driver, m, a),
    async () => ({
      ready: true,
      resources: { caddy: true, ufw: true, automations: true },
    }),
  );
  const config = { format: 1 as const, owner, token, socket };
  try {
    await assert.rejects(() =>
      serveAdminSocket(socket, token, async () => ({})),
    );
    await assert.rejects(
      () =>
        adminRequest({ ...config, token: "wrong" }, "caddy", "admin_read", {}),
      (e) => e instanceof AdminFailure && e.code === "DENIED",
    );
    const broker = new LocalAdministration(
        () => owner,
        toolArgumentsValidator(),
        file,
      ),
      foreign = new LocalAdministration(
        () => randomUUID(),
        toolArgumentsValidator(),
        file,
      );
    assert(
      (await foreign.inventory()).items.every(
        (s) => s.status === "not_authorized" && !s.exposed,
      ),
    );
    const context = { projectId: null, policy: "workspace-write" as const };
    const all = await broker.catalog(context);
    assert.equal(all.length, 15);
    assert.equal(
      (await broker.catalog({ ...context, policy: "read-only" })).length,
      9,
    );
    const tool = all.find((t) => t.name === "local_caddy_admin_apply")!,
      operationId = randomUUID();
    const input = {
      ...tool,
      context,
      callId: "test",
      arguments: {
        operationId,
        expectedRevision: adminHash({ value: 0 }),
        change: {
          action: "upsert",
          id: randomUUID(),
          domain: "managed.example.test",
          upstreamPort: 8080,
        },
      },
    };
    await assert.rejects(() => broker.call({ ...input, digest: "wrong" }));
    await assert.rejects(() =>
      broker.call({ ...input, context: { ...context, policy: "read-only" } }),
    );
    const invalid = await broker.call({
      ...input,
      arguments: {
        ...input.arguments,
        change: { ...input.arguments.change, shell: "bad" },
      },
    });
    assert.equal(invalid.isError, true);
    assert.equal(f.writes, 0);
    assert.equal((await broker.call(input)).status, "succeeded");
    assert.equal(f.value, 8080);
    assert.equal((await broker.call(input)).status, "succeeded");
    assert.equal(f.writes, 1);
    const taskTool = all.find(
      (t) => t.name === "local_automations_admin_apply",
    )!;
    const invalidSchedule = await broker.call({
      ...taskTool,
      context,
      callId: "invalid-schedule",
      arguments: {
        operationId: randomUUID(),
        expectedRevision: adminHash({ value: 8080 }),
        change: {
          action: "upsert",
          id: randomUUID(),
          definition: {
            name: "Fixture",
            prompt: "Fixture",
            sessionId: randomUUID(),
            schedule: {
              frequency: "daily",
              time: "09:00",
              timezone: "Bogus/Zone",
            },
            action: { kind: "script", scriptId: "workspace-summary" },
            active: false,
            archived: false,
            notify: false,
          },
        },
      },
    });
    assert.equal(invalidSchedule.isError, true);
    assert.equal((invalidSchedule.error as { code: string }).code, "INVALID");
    assert.equal(f.writes, 1);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(dir, { recursive: true, force: true });
  }
});

test("A restarted daemon reconciles a durable pending journal without issuing another write", async () => {
  const dir = await folder(),
    f = fixture(),
    t = new AdminTransactions(dir),
    operationId = randomUUID();
  const args = {
    operationId,
    expectedRevision: adminHash({ value: 0 }),
    change: { value: 1 },
  };
  try {
    await t.execute(owner, "caddy", f.driver, "admin_apply", args);
    const file = path.join(dir, "caddy", owner, operationId + ".json"),
      receipt = JSON.parse(await readFile(file, "utf8"));
    receipt.status = "pending";
    delete receipt.completedAt;
    await writeFile(file, JSON.stringify(receipt));
    const restarted = new AdminTransactions(dir);
    assert.equal(
      (
        await restarted.execute(
          owner,
          "caddy",
          f.driver,
          "admin_operation_get",
          { operationId },
        )
      ).status,
      "succeeded",
    );
    assert.equal(f.writes, 1);
    const unavailable = {
      ...f.driver,
      read: async () => {
        throw Error("offline");
      },
    };
    assert.equal(
      (
        await restarted.execute(
          owner,
          "caddy",
          unavailable,
          "admin_apply",
          args,
        )
      ).status,
      "succeeded",
    );
    assert.equal(f.writes, 1);
    receipt.before = { value: 42 };
    await writeFile(file, JSON.stringify(receipt));
    await assert.rejects(
      () =>
        restarted.execute(owner, "caddy", f.driver, "admin_operation_get", {
          operationId,
        }),
      (e) => e instanceof AdminFailure && e.code === "UNAVAILABLE",
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
