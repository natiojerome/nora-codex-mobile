import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import http from "node:http";
import https from "node:https";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
if (process.env.NORA_ADMIN_ISOLATED !== "1")
  throw Error(
    "Requires an isolated filesystem and network namespace; never run against host UFW",
  );
const base = pathToFileURL(
  process.cwd() + "/dist/native-admin/node_modules/@nora/",
);
const { AdminTransactions, adminHash, command } = await import(
  new URL("admin-core/dist/index.js", base)
);
const { CaddyAdminDriver } = await import(
  new URL("reverse-proxy/dist/administration.js", base)
);
const { UfwAdminDriver } = await import(
  new URL("firewall/dist/administration.js", base)
);
const dir = await mkdtemp("/tmp/nora-admin-native-"),
  sites = dir + "/sites",
  socket = dir + "/caddy.sock";
await mkdir(sites);
const file = dir + "/Caddyfile";
await writeFile(
  file,
  `{\n https_port 10443\n admin unix/${socket}\n local_certs\n skip_install_trust\n auto_https disable_redirects\n}\nbaseline.test {\n reverse_proxy 127.0.0.1:19081\n}\nimport ${sites}/*.caddy\n`,
);
const backend = http.createServer((_q, r) => r.end("native-admin-backend"));
await new Promise((r) => backend.listen(19081, "127.0.0.1", r));
let caddy;
const wait = async (work) => {
  let last;
  for (let i = 0; i < 100; i++) {
    try {
      return await work();
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw last;
};
const get = (domain) =>
  new Promise((resolve, reject) => {
    const q = https.get(
      {
        hostname: "127.0.0.1",
        port: 10443,
        servername: domain,
        headers: { Host: domain },
        rejectUnauthorized: false,
      },
      (r) => {
        let body = "";
        r.on("data", (b) => (body += b));
        r.on("end", () =>
          r.statusCode === 200
            ? resolve(body)
            : reject(Error("http " + r.statusCode)),
        );
      },
    );
    q.on("error", reject);
    q.setTimeout(1500, () => q.destroy(Error("timeout")));
  });
async function start() {
  caddy = spawn(
    "/usr/bin/caddy",
    ["run", "--config", file, "--adapter", "caddyfile"],
    {
      stdio: ["ignore", "ignore", "pipe"],
      env: {
        ...process.env,
        XDG_DATA_HOME: dir + "/data",
        XDG_CONFIG_HOME: dir + "/config",
      },
    },
  );
  let err = "";
  caddy.stderr.on("data", (b) => (err += b));
  try {
    await wait(() => get("baseline.test"));
  } catch (e) {
    throw Error(String(e) + " " + err);
  }
}
async function stop() {
  if (caddy?.exitCode === null) {
    caddy.kill("SIGTERM");
    await once(caddy, "exit");
  }
}
const owner = randomUUID(),
  tx = new AdminTransactions(dir + "/journal"),
  c = new CaddyAdminDriver({
    socket,
    serverId: "srv0",
    directory: sites,
    allowedUpstreamPorts: [19081, 19082],
  }),
  u = new UfwAdminDriver({
    protectedPorts: [22, 80, 443, 8787, 8788],
    ipv6: true,
  });
async function execute(resource, driver, method, args) {
  return tx.execute(owner, resource, driver, method, args);
}
try {
  await start();
  const initial = await c.read(),
    revision = adminHash(initial),
    id = randomUUID().toUpperCase(),
    operationId = randomUUID(),
    change = {
      action: "upsert",
      id,
      domain: "managed.test",
      upstreamPort: 19081,
    };
  await assert.rejects(() =>
    c.target(initial, { ...change, domain: "baseline.test" }),
  );
  await assert.rejects(() =>
    c.target(initial, { ...change, upstreamPort: 8787 }),
  );
  assert.equal(
    (
      await execute("caddy", c, "admin_apply", {
        operationId,
        expectedRevision: revision,
        change,
      })
    ).status,
    "succeeded",
  );
  assert.equal(await wait(() => get("managed.test")), "native-admin-backend");
  assert.equal(await get("baseline.test"), "native-admin-backend");
  let after = adminHash(await c.read());
  assert.equal(
    (
      await execute("caddy", c, "admin_apply", {
        operationId,
        expectedRevision: revision,
        change,
      })
    ).status,
    "succeeded",
  );
  await stop();
  await start();
  assert.equal(await wait(() => get("managed.test")), "native-admin-backend");
  assert.equal(
    adminHash(await c.read()),
    after,
    "Caddy restart must preserve semantic revision",
  );
  assert.equal(
    (
      await execute("caddy", c, "admin_rollback", {
        operationId: randomUUID(),
        targetOperationId: operationId,
        expectedRevision: after,
      })
    ).status,
    "succeeded",
  );
  assert.equal(adminHash(await c.read()), revision);
  assert.equal(await get("baseline.test"), "native-admin-backend");
  await command("/usr/sbin/ufw", [
    "allow",
    "19100/tcp",
    "comment",
    "unmanaged-fixture",
  ]);
  const beforeU = await u.read(),
    ur = adminHash(beforeU),
    uid = randomUUID(),
    uop = randomUUID(),
    uc = {
      action: "upsert",
      id: uid,
      port: 19081,
      protocol: "tcp",
      decision: "allow",
      source: "any",
    };
  await assert.rejects(() => u.target(beforeU, { ...uc, port: 22 }));
  await assert.rejects(() => u.target(beforeU, { ...uc, port: 19100 }));
  assert.equal(
    (
      await execute("ufw", u, "admin_apply", {
        operationId: uop,
        expectedRevision: ur,
        change: uc,
      })
    ).status,
    "succeeded",
  );
  let us = await u.read();
  assert.equal(us.rules.find((r) => r.id === uid).activeCopies, 2);
  await assert.rejects(() => u.target(us, { ...uc, id: randomUUID() }));
  const decisionOp = randomUUID();
  assert.equal(
    (
      await execute("ufw", u, "admin_apply", {
        operationId: decisionOp,
        expectedRevision: adminHash(us),
        change: { ...uc, decision: "deny" },
      })
    ).status,
    "succeeded",
  );
  assert.equal(
    (
      await execute("ufw", u, "admin_rollback", {
        operationId: randomUUID(),
        targetOperationId: decisionOp,
        expectedRevision: adminHash(await u.read()),
      })
    ).status,
    "succeeded",
  );
  us = await u.read();
  const hostOp = randomUUID();
  assert.equal(
    (
      await execute("ufw", u, "admin_apply", {
        operationId: hostOp,
        expectedRevision: adminHash(us),
        change: { ...uc, source: "192.0.2.9/32" },
      })
    ).status,
    "succeeded",
  );
  assert.equal(
    (await u.read()).rules.find((r) => r.id === uid).source,
    "192.0.2.9/32",
  );
  assert.equal(
    (
      await execute("ufw", u, "admin_rollback", {
        operationId: randomUUID(),
        targetOperationId: hostOp,
        expectedRevision: adminHash(await u.read()),
      })
    ).status,
    "succeeded",
  );
  us = await u.read();
  const updateOp = randomUUID();
  assert.equal(
    (
      await execute("ufw", u, "admin_apply", {
        operationId: updateOp,
        expectedRevision: adminHash(us),
        change: { ...uc, port: 19082, source: "192.0.2.9/24" },
      })
    ).status,
    "succeeded",
  );
  us = await u.read();
  assert.equal(us.rules.find((r) => r.id === uid).source, "192.0.2.0/24");
  assert.equal(
    (
      await execute("ufw", u, "admin_rollback", {
        operationId: randomUUID(),
        targetOperationId: updateOp,
        expectedRevision: adminHash(us),
      })
    ).status,
    "succeeded",
  );
  assert.equal(
    (
      await execute("ufw", u, "admin_rollback", {
        operationId: randomUUID(),
        targetOperationId: uop,
        expectedRevision: adminHash(await u.read()),
      })
    ).status,
    "succeeded",
  );
  assert.equal(adminHash(await u.read()), ur);
  console.log(
    JSON.stringify({
      passed: true,
      isolated: true,
      caddy: [
        "real-https",
        "preserved-baseline",
        "persistent-restart",
        "native-etag",
        "replay",
        "rollback",
        "protected-existing-domain",
        "protected-admin-port",
      ],
      ufw: [
        "real-kernel",
        "dual-stack",
        "normalize-cidr",
        "update",
        "rollback",
        "protected-ssh",
        "unmanaged-port-preserved",
        "managed-port-collision-denied",
        "action-update-in-place",
      ],
      modelCalls: 0,
    }),
  );
} finally {
  await stop();
  backend.close();
  await rm(dir, { recursive: true, force: true });
}
