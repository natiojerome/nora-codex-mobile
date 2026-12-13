// Closed maintenance coordinator. IO and process control stay in the adapter.
export async function inIdleWindow(kind, db, work) {
  await db.query("BEGIN");
  try {
    await db.query("SET LOCAL lock_timeout='300ms'");
    if (kind === "classic")
      await db.query("LOCK TABLE nora_runs IN SHARE MODE NOWAIT");
    else if (kind === "mobile") {
      const lock = await db.query(
        "SELECT pg_try_advisory_xact_lock(hashtextextended('nora-runtime-queue-v1',0)) AS locked",
      );
      if (!lock.rows[0].locked)
        return { status: "pending_idle", reason: "admission_busy" };
    } else throw Error("Unsupported runtime");
    const active = await db.query(
      kind === "classic"
        ? "SELECT count(*)::int AS n FROM nora_runs WHERE status IN ('running','cancelling')"
        : "SELECT count(*)::int AS n FROM nora_runtime.missions WHERE status='running'",
    );
    if (active.rows[0].n !== 0)
      return { status: "pending_idle", reason: "active_work" };
    const guard = { assert: () => db.query("SELECT 1") };
    return await work(guard);
  } catch (e) {
    if (e.code === "55P03")
      return { status: "pending_idle", reason: "admission_busy" };
    throw e;
  } finally {
    await db.query("ROLLBACK").catch(() => {});
  }
}
export async function activateUpdate(candidate, previous, ops) {
  return ops.idle(async (guard) => {
    await guard.assert();
    await ops.record({ status: "switching", candidate, previous });
    try {
      await guard.assert();
      await ops.point(candidate);
      await guard.assert();
      await ops.restart();
      const health = await ops.health(candidate, true);
      await guard.assert();
      await ops.record({ status: "applied", candidate, previous, health });
      return { status: "applied", version: candidate.version };
    } catch {
      // A lost guard may already have admitted work. Never restart again then.
      try {
        await guard.assert();
      } catch {
        await ops.record({ status: "uncertain", candidate, previous });
        return { status: "uncertain", version: candidate.version };
      }
      await ops.point(previous);
      await guard.assert();
      await ops.restart();
      const health = await ops.health(previous, false);
      await ops.record({
        status: "rolled_back",
        candidate,
        previous,
        health,
        failedVersion: candidate.version,
      });
      return { status: "rolled_back", version: candidate.version };
    }
  });
}
export async function withPausedWorker(guard, ops, work) {
  await guard.assert();
  await ops.pause();
  try {
    return await work(guard);
  } finally {
    await ops.resume();
  }
}
