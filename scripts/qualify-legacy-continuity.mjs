// Explicit single-turn compatibility test, scoped to the synthetic conversation created by continuity-live.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
if (process.getuid?.() !== 0 || !process.argv.includes("--live"))
  throw Error("Root and explicit --live required");
const proof = JSON.parse(
  await readFile("qualification/ui/continuity/live.json", "utf8"),
);
assert(proof.passed && proof.synthetic && proof.missionPosts === 2);
const profile = JSON.parse(
  await readFile("/etc/nora/engine/runtime.json", "utf8"),
);
assert.equal(profile.provider, "chatgpt", "No paid-provider fallback");
const token = (await readFile("/etc/nora/web-api-token", "utf8")).trim(),
  pool = new Pool({ connectionString: process.env.NORA_DATABASE_URL, max: 1 });
async function call(path, method = "GET", body, key) {
  const r = await fetch("http://127.0.0.1:8787/v1" + path, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!r.ok) throw Error("Qualification API rejected " + r.status);
  return r.json();
}
try {
  const session = await call("/sessions/" + proof.sessionId);
  assert.equal(session.engine.provider, "chatgpt");
  const history = await call("/missions?sessionId=" + proof.sessionId);
  assert.equal(
    history.items.length,
    2,
    "Only the isolated two-turn synthetic conversation may be modified",
  );
  const first = [...history.items].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  )[0];
  assert(first.prompt.startsWith("Test technique de continuité Nora."));
  const code = /code (\d{6})/i.exec(first.prompt)?.[1];
  assert(code);
  const before = (
    await pool.query(
      "SELECT checkpoint FROM nora_runtime.sessions WHERE id=$1 AND NOT EXISTS(SELECT 1 FROM nora_runtime.missions WHERE session_id=$1 AND status IN ('queued','running'))",
      [proof.sessionId],
    )
  ).rows[0]?.checkpoint;
  assert(before?.permissionProfile);
  // Remove only this test record's compatibility metadata. Native configuration and sandbox never change.
  await pool.query(
    "UPDATE nora_runtime.sessions SET checkpoint=checkpoint-'permissionProfile' WHERE id=$1",
    [proof.sessionId],
  );
  const created = await call(
    "/missions",
    "POST",
    {
      workspace: session.workspace,
      sessionId: session.id,
      prompt:
        "Quel code avions-nous retenu ? Réponds uniquement avec ce code. Aucun outil.",
      policy: "read-only",
      maxAttempts: 1,
    },
    randomUUID(),
  );
  let current = created;
  const start = Date.now();
  while (
    ["queued", "running"].includes(current.status) &&
    Date.now() - start < 120000
  ) {
    await new Promise((r) => setTimeout(r, 1000));
    current = await call("/missions/" + created.id);
  }
  if (["queued", "running"].includes(current.status))
    await call("/missions/" + created.id + "/cancel", "POST", {});
  assert.equal(current.status, "succeeded");
  assert.equal(current.result.trim(), code);
  const events = (await call("/missions/" + created.id + "/events")).items;
  const restored = events.find((e) => e.kind === "engine.historyRestored");
  assert.equal(restored?.data.exchanges, 2);
  assert.equal(restored?.data.truncated, false);
  const after = (
    await pool.query(
      "SELECT checkpoint FROM nora_runtime.sessions WHERE id=$1",
      [proof.sessionId],
    )
  ).rows[0].checkpoint;
  assert.equal(after.permissionProfile, "nora_read_only");
  assert.notEqual(after.threadId, before.threadId);
  assert.equal(after.recoveryPending, undefined);
  const report = {
    at: new Date().toISOString(),
    passed: true,
    synthetic: true,
    sessionId: session.id,
    missionId: created.id,
    realChatgptTurns: 1,
    paidApiCalls: 0,
    sameConversation: true,
    newProtectedNativeThread: true,
    permissions: after.permissionProfile,
    restoredExchanges: 2,
    truncated: false,
    codeRetained: true,
  };
  await writeFile(
    "qualification/native/legacy-continuity.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await pool.end();
}
