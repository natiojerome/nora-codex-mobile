import {
  digest,
  prepareAppArmor,
  registryDue,
} from "../scripts/codex-update.mjs";
import { mkdtemp, writeFile, mkdir, rm, lstat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import {
  activateUpdate,
  inIdleWindow,
  withPausedWorker,
} from "../scripts/codex-update-core.mjs";
function db({ active = 0, locked = true, busy = false } = {}) {
  const calls = [];
  return {
    calls,
    query: async (sql) => {
      calls.push(sql);
      if (sql.startsWith("LOCK") && busy)
        throw Object.assign(Error(), { code: "55P03" });
      return { rows: [{ n: active, locked }] };
    },
  };
}
for (const kind of ["classic", "mobile"])
  test(kind + ": active work postpones without activation", async () => {
    const client = db({ active: 1 });
    let ran = false;
    const r = await inIdleWindow(kind, client, async () => {
      ran = true;
    });
    assert.equal(r.status, "pending_idle");
    assert.equal(ran, false);
    assert.equal(client.calls.at(-1), "ROLLBACK");
  });
test("Native voice/admission conflict and classic table conflict postpone safely", async () => {
  assert.equal(
    (await inIdleWindow("mobile", db({ locked: false }), () => assert.fail()))
      .status,
    "pending_idle",
  );
  assert.equal(
    (await inIdleWindow("classic", db({ busy: true }), () => assert.fail()))
      .status,
    "pending_idle",
  );
});
function operations(fail = false, lost = false) {
  const events = [];
  let checks = 0;
  return {
    events,
    idle: async (work) => {
      events.push("gate");
      const r = await work({
        assert: async () => {
          checks++;
          if (lost && checks >= 4) throw Error("connection lost");
        },
      });
      events.push("release");
      return r;
    },
    record: async (s) => events.push(s.status),
    point: async (v) => events.push("point:" + v.version),
    restart: async () => events.push("restart"),
    health: async (v, requireModel) => {
      events.push("health:" + v.version);
      if (requireModel && fail) throw Error();
      return { ready: true };
    },
  };
}
const candidate = { version: "0.177.4" },
  previous = { version: "0.167.0" };
test("Success remains guarded until health and durable result", async () => {
  const o = operations();
  const r = await activateUpdate(candidate, previous, o);
  assert.equal(r.status, "applied");
  assert(o.events.indexOf("applied") < o.events.indexOf("release"));
  assert.equal(o.events.filter((e) => e === "restart").length, 1);
});
test("Failed health restores previous engine under the same gate", async () => {
  const o = operations(true);
  const r = await activateUpdate(candidate, previous, o);
  assert.equal(r.status, "rolled_back");
  assert(o.events.indexOf("point:0.167.0") < o.events.indexOf("release"));
  assert(o.events.indexOf("health:0.167.0") < o.events.indexOf("release"));
  assert.equal(o.events.filter((e) => e === "restart").length, 2);
});
test("Lost guard never initiates a second restart or an unguarded rollback", async () => {
  const o = operations(false, true);
  const r = await activateUpdate(candidate, previous, o);
  assert.equal(r.status, "uncertain");
  assert.equal(o.events.filter((e) => e === "restart").length, 1);
  assert(!o.events.includes("point:0.167.0"));
});
test("Worker polling is resumed even after a maintenance failure", async () => {
  const events = [];
  await assert.rejects(() =>
    withPausedWorker(
      { assert: async () => events.push("guard") },
      {
        pause: async () => events.push("pause"),
        resume: async () => events.push("resume"),
      },
      async () => {
        events.push("work");
        throw Error();
      },
    ),
  );
  assert.deepEqual(events, ["guard", "pause", "work", "resume"]);
});
test(
  "Real PostgreSQL: table gate excludes a racing claim, active work defers, voice gate conflicts",
  { skip: !process.env.NORA_UPDATE_TEST_DATABASE_URL },
  async () => {
    const { Pool } = createRequire(import.meta.url)("pg"),
      pool = new Pool({
        connectionString: process.env.NORA_UPDATE_TEST_DATABASE_URL,
        max: 3,
      }),
      a = await pool.connect(),
      b = await pool.connect(),
      schema = "nora_update_" + randomUUID().replaceAll("-", "");
    try {
      assert.equal(
        (await a.query("SELECT current_database() AS name")).rows[0].name,
        "nora_test",
      );
      await a.query(`CREATE SCHEMA ${schema}`);
      for (const c of [a, b]) await c.query(`SET search_path TO ${schema}`);
      await a.query("CREATE TABLE nora_runs(id int,status text)");
      await a.query("INSERT INTO nora_runs VALUES(1,'queued')");
      let finished = false,
        pending;
      await inIdleWindow("classic", a, async (guard) => {
        await guard.assert();
        pending = b
          .query("UPDATE nora_runs SET status='running' WHERE id=1")
          .then(() => {
            finished = true;
          });
        await new Promise((r) => setTimeout(r, 80));
        assert.equal(finished, false);
        return { status: "observed" };
      });
      await pending;
      assert.equal(finished, true);
      assert.equal(
        (
          await inIdleWindow("classic", a, () =>
            assert.fail("Busy worker must not be changed"),
          )
        ).status,
        "pending_idle",
      );
      await b.query(
        "SELECT pg_advisory_lock(hashtextextended('nora-runtime-queue-v1',0))",
      );
      assert.equal(
        (await inIdleWindow("mobile", a, () => assert.fail())).status,
        "pending_idle",
      );
      await b.query(
        "SELECT pg_advisory_unlock(hashtextextended('nora-runtime-queue-v1',0))",
      );
    } finally {
      await a.query("ROLLBACK");
      await a.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      a.release();
      b.release();
      await pool.end();
    }
  },
);

test("Staging adapter hashes deterministically and hardens classic packages without an AppArmor dependency", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-update-adapter-"));
  try {
    await mkdir(dir + "/nested");
    await writeFile(dir + "/nested/file", "one", { mode: 0o777 });
    const initial = await digest(dir);
    assert.equal(await digest(dir), initial);
    await prepareAppArmor({ kind: "classic" }, dir, "0.177.4");
    assert.equal((await lstat(dir + "/nested/file")).mode & 0o022, 0);
    assert.equal(await digest(dir), initial);
    await writeFile(dir + "/nested/file", "two");
    assert.notEqual(await digest(dir), initial);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("Failed registry requests also wait a full day", () => {
  const now = Date.now();
  const s = {
    attemptedAt: new Date(now).toISOString(),
    checkedAt: new Date(now - 86400000).toISOString(),
    status: "check_failed",
  };
  assert.equal(registryDue(s, now + 86399999), false);
  assert.equal(registryDue(s, now + 86400000), true);
});
test("A private staging umask does not hide the public executable", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-public-"));
  try {
    await mkdir(path.join(dir, "bin"), { mode: 0o700 });
    const bin = path.join(dir, "bin", "codex");
    await writeFile(bin, "fixture", { mode: 0o700 });
    await prepareAppArmor({ kind: "classic" }, dir, "0.0.1");
    for (const p of [dir, path.join(dir, "bin"), bin])
      assert.equal((await lstat(p)).mode & 0o777, 0o755);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
