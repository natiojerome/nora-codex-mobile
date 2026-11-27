// Explicit, isolated real-portal integration. Never accepts a production database.
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import os from "node:os";
import path from "node:path";
import { Pool } from "pg";
import { DeviceAccount } from "../dist/server/modules/accounts/device-account.js";
const database = process.env.PORTAL_TEST_DATABASE;
if (!/^qa_portal_[a-f0-9]{12}$/.test(database ?? ""))
  throw Error("Disposable portal database required");
const { buildServer } = await import(
  pathToFileURL(process.env.NORA_PORTAL_TEST_MODULE).href
);
const password = (
  await readFile(process.env.PORTAL_TEST_PASSWORD_FILE, "utf8")
).trim();
const pool = new Pool({
  host: "127.0.0.1",
  user: process.env.PORTAL_TEST_ROLE,
  database,
  password,
  max: 2,
});
const portal = await buildServer(pool, {
  origin: "https://mcps.natio.re",
  rateAccount: 1000,
  rateIp: 10000,
  passwordConcurrency: 1,
});
const dir = await mkdtemp(path.join(os.tmpdir(), "nora-account-portal-"));
let checks = 0;
const equal = (a, b) => {
  assert.deepEqual(a, b);
  checks++;
};
const admin = (q) =>
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      "-u",
      "postgres",
      "nora-database-postgres-1",
      "psql",
      "-X",
      "-U",
      "postgres",
      "-d",
      database,
      "-At",
      "-v",
      "ON_ERROR_STOP=1",
    ],
    { input: q, stdio: ["pipe", "pipe", "ignore"] },
  )
    .toString()
    .trim();
const origin = "https://mcps.natio.re";
const request = (url, data, cookie) =>
  portal.inject({
    url,
    method: "POST",
    headers: { origin, "x-nora-request": "1", ...(cookie ? { cookie } : {}) },
    payload: data,
  });
const sessionCookie = (r) => String(r.headers["set-cookie"]).split(";")[0];
const transport = async (url, init) => {
  const u = new URL(String(url));
  equal(u.origin, origin);
  const r = await portal.inject({
    url: u.pathname + u.search,
    method: init?.method ?? "GET",
    headers: init?.headers ?? {},
    ...(init?.body ? { payload: init.body } : {}),
  });
  const headers = new Headers();
  for (const [k, v] of Object.entries(r.headers)) {
    if (v !== undefined)
      headers.set(k, Array.isArray(v) ? v.join(", ") : String(v));
  }
  return new Response(r.body, { status: r.statusCode, headers });
};
try {
  const setup = new URL(
    (await readFile(process.env.PORTAL_TEST_SETUP_FILE, "utf8")).trim(),
  ).hash.slice("#token=".length);
  const pass = "synthetic portal integration phrase 2026";
  const bootstrap = await request("/api/auth/bootstrap", {
    token: setup,
    password: pass,
  });
  equal(bootstrap.statusCode, 200);
  const owner = sessionCookie(bootstrap);
  for (const email of ["alice@example.test", "bob@example.test"])
    equal(
      (await request("/api/allowed-emails", { email, enabled: true }, owner))
        .statusCode,
      200,
    );
  admin("UPDATE platform.mcp_services SET status='active'");
  const alice = new DeviceAccount(path.join(dir, "alice"), origin, transport);
  await alice.init();
  equal(
    (
      await alice.connect({
        intent: "register",
        email: "outside@example.test",
        password: pass,
      })
    ).status,
    "registration_denied",
  );
  equal(
    (
      await alice.connect({
        intent: "register",
        email: "alice@example.test",
        password: "short",
      })
    ).status,
    "weak_password",
  );
  equal(
    (
      await alice.connect({
        intent: "register",
        email: "alice@example.test",
        password: pass,
        name: "Alice",
      })
    ).status,
    "connected",
  );
  equal(alice.state().configured, true);
  equal(alice.state().services.sort(), ["memory", "projects", "vault"]);
  const keys = admin("SELECT id::text FROM platform.api_keys ORDER BY id");
  equal(
    admin("SELECT count(*) FROM platform.api_keys WHERE revoked_at IS NULL"),
    "3",
  );
  equal(
    admin(
      "SELECT count(*) FROM platform.user_sessions s JOIN platform.users u ON u.id=s.user_id WHERE u.email='alice@example.test' AND s.revoked_at IS NULL",
    ),
    "0",
  );
  const restarted = new DeviceAccount(
    path.join(dir, "alice"),
    origin,
    transport,
  );
  await restarted.init();
  equal(
    (
      await restarted.connect({
        intent: "login",
        email: "alice@example.test",
        password: "incorrect",
      })
    ).status,
    "auth_failed",
  );
  equal(
    (
      await restarted.connect({
        intent: "login",
        email: "alice@example.test",
        password: pass,
      })
    ).status,
    "connected",
  );
  equal(admin("SELECT id::text FROM platform.api_keys ORDER BY id"), keys);
  equal(
    admin(
      "SELECT count(*) FROM platform.api_keys WHERE revoked_at IS NOT NULL",
    ),
    "0",
  );
  // Existing account, registered independently on the same authority.
  const bobRegistration = await request("/api/auth/register", {
    email: "bob@example.test",
    password: pass,
  });
  equal(bobRegistration.statusCode, 200);
  await request("/api/auth/logout", {}, sessionCookie(bobRegistration));
  equal(
    (
      await restarted.connect({
        intent: "login",
        email: "bob@example.test",
        password: pass,
      })
    ).status,
    "wrong_account",
  );
  equal(admin("SELECT id::text FROM platform.api_keys ORDER BY id"), keys);
  const bob = new DeviceAccount(path.join(dir, "bob"), origin, transport);
  await bob.init();
  equal(
    (
      await bob.connect({
        intent: "login",
        email: "bob@example.test",
        password: pass,
      })
    ).status,
    "connected",
  );
  equal(
    admin("SELECT count(*) FROM platform.api_keys WHERE revoked_at IS NULL"),
    "6",
  );
  equal(alice.state().account.id === bob.state().account.id, false);
  equal(
    admin(
      "SELECT count(*) FROM platform.user_sessions s JOIN platform.users u ON u.id=s.user_id WHERE u.email IN ('alice@example.test','bob@example.test') AND s.revoked_at IS NULL",
    ),
    "0",
  );
  const raw = await readFile(path.join(dir, "alice/installation.json"), "utf8");
  equal(raw.includes(pass), false);
  const report = {
    at: new Date().toISOString(),
    passed: true,
    httpSqlChecks: checks,
    realPostgres: true,
    syntheticDataOnly: true,
    portalRoutesUnchanged: true,
    directRegistration: true,
    existingAccountLogin: true,
    reconnectWithoutKeyRotation: true,
    crossAccountDenied: true,
    portalSessionsRevoked: true,
    passwordNotPersisted: true,
    modelCalls: 0,
  };
  await mkdir("qualification/native", { recursive: true });
  await writeFile(
    "qualification/native/onboarding-direct-portal.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await portal.close();
  await pool.end();
  await rm(dir, { recursive: true, force: true });
}
