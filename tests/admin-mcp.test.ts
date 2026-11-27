import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, chmod, lstat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import {
  readSnapshot,
  serveObserver,
  failure,
  command,
} from "@nora/admin-core";
import { observer as firewall } from "@nora/firewall/observer";
import { plan as firewallPlan } from "@nora/firewall/plans";
import { observer as proxy } from "@nora/reverse-proxy/observer";
import { plan as proxyPlan } from "@nora/reverse-proxy/plans";

const ufw = () =>
  firewall(async (_program, args) =>
    args[0] === "status" ? "Status: inactive\n" : "ufw allow 22/tcp\n",
  );
const caddy = () =>
  proxy(async () =>
    JSON.stringify({
      apps: {
        http: {
          servers: {
            main: {
              routes: [
                {
                  match: [{ host: ["app.example.org"] }],
                  handle: [
                    {
                      handler: "reverse_proxy",
                      upstreams: [{ dial: "127.0.0.1:8787" }],
                    },
                  ],
                },
              ],
            },
          },
        },
      },
      secret: "must-not-leak",
    }),
  );

test("Observers use fixed commands, distinguish inactive rules and redact Caddy config", async () => {
  const seen: unknown[] = [];
  const snapshot = await firewall(async (program, args) => {
    seen.push([program, args]);
    return args[0] === "status" ? "Status: inactive\n" : "ufw allow 2222/tcp\n";
  }).snapshot();
  assert.equal(snapshot.active, false);
  assert.match(snapshot.configuredRules, /2222/);
  assert.equal(snapshot.exposureVerified, false);
  assert.deepEqual(seen, [
    ["/usr/sbin/ufw", ["status", "numbered"]],
    ["/usr/sbin/ufw", ["show", "added"]],
  ]);
  const p = await caddy().snapshot();
  assert.deepEqual(p.domains, ["app.example.org"]);
  assert.equal(p.runtimeVerified, false);
  assert.equal(JSON.stringify(p).includes("must-not-leak"), false);
  await assert.rejects(firewall(async () => "unexpected output").snapshot());
  await assert.rejects(proxy(async () => "not JSON").snapshot());
});

test("Drafts are non-executable and reject injection, wildcards and unknown parameters", async () => {
  const fw = await ufw().snapshot(),
    rp = await caddy().snapshot();
  const draft = firewallPlan(fw, {
    action: "allow",
    port: 443,
    protocol: "tcp",
  });
  assert.equal(draft.executable, false);
  assert.equal(draft.expectedState, fw.revision);
  assert.throws(() =>
    firewallPlan(fw, { action: "allow", port: "443; reboot", protocol: "tcp" }),
  );
  assert.throws(() =>
    firewallPlan(fw, {
      action: "allow",
      port: 443,
      protocol: "tcp",
      shell: "reboot",
    }),
  );
  for (const domain of [
    "*.example.org",
    "https://example.org",
    "x.org\n} execute {",
    "localhost",
    "example.org:80",
  ])
    assert.throws(() => proxyPlan(rp, { domain, upstreamPort: 8787 }));
  const p = proxyPlan(rp, { domain: "APP.example.org", upstreamPort: 8787 });
  assert.equal(p.executable, false);
  assert.match(p.change.caddyfilePreview, /app.example.org/);
  assert.throws(() =>
    proxyPlan(rp, { domain: "app.example.org", upstreamPort: 22 }),
  );
});

test("Command errors never expose credentials or raw diagnostics", async () => {
  await assert.rejects(
    command("/bin/sh", ["-c", "echo private-credential >&2; exit 3"]),
    (error) => {
      assert.equal(
        JSON.stringify(failure(error)).includes("private-credential"),
        false,
      );
      return true;
    },
  );
});

test("Unix observers reject writes, unsafe socket ownership and existing sockets", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-admin-")),
    socket = path.join(folder, "observer.sock");
  const server = await serveObserver(socket, ufw());
  try {
    assert.equal((await lstat(socket)).mode & 0o777, 0o660);
    assert.equal(
      ((await readSnapshot(socket)) as { active: boolean }).active,
      false,
    );
    const status = await new Promise<number>((resolve, reject) => {
      const r = http.request(
        { socketPath: socket, path: "/v1/snapshot", method: "POST" },
        (res) => {
          res.resume();
          res.once("end", () => resolve(res.statusCode!));
        },
      );
      r.once("error", reject);
      r.end();
    });
    assert.equal(status, 404);
    if (process.getuid?.() === 0) {
      await promisify(execFile)(
        process.execPath,
        [
          "-e",
          "const r=require('http').get({socketPath:process.argv[1],path:'/v1/snapshot'},()=>process.exit(1));r.on('error',e=>process.exit(e.code==='EACCES'?0:1));",
          socket,
        ],
        { uid: 65534, gid: 65534, env: {}, timeout: 3000 },
      );
    }
    await assert.rejects(serveObserver(socket, ufw()));
    assert.equal(
      ((await readSnapshot(socket)) as { active: boolean }).active,
      false,
    );
    await chmod(folder, 0o777);
    await assert.rejects(
      serveObserver(path.join(folder, "unsafe.sock"), ufw()),
    );
  } finally {
    await server.close();
    await rm(folder, { recursive: true, force: true });
  }
});

for (const mode of ["legacy", "modern"] as const)
  for (const target of [
    {
      folder: "firewall",
      env: "NORA_FIREWALL_SOCKET",
      status: "firewall_status",
      plan: "firewall_plan",
      input: { action: "allow", port: 443, protocol: "tcp" },
      observer: ufw,
    },
    {
      folder: "reverse-proxy",
      env: "NORA_PROXY_SOCKET",
      status: "proxy_status",
      plan: "proxy_plan",
      input: { domain: "app.example.org", upstreamPort: 8787 },
      observer: caddy,
    },
  ])
    test(`Real SDK stdio ${mode}: ${target.folder} exposes only its own read and preview tools`, async () => {
      const folder = await mkdtemp(path.join(os.tmpdir(), "nora-mcp-")),
        socket = path.join(folder, "observer.sock");
      const server = await serveObserver(socket, target.observer());
      const transport = new StdioClientTransport({
        command: process.execPath,
        args: [path.resolve("mcps", target.folder, "dist/main.js")],
        env: { [target.env]: socket },
        stderr: "pipe",
      });
      const client = new Client(
        {
          name: "nora-admin-qualification",
          version: "0.1.0",
        },
        {
          versionNegotiation: {
            mode: mode === "legacy" ? "legacy" : { pin: "2026-07-28" },
          },
        },
      );
      try {
        await client.connect(transport);
        const tools = await client.listTools();
        assert.deepEqual(
          tools.tools.map((t) => t.name).sort(),
          [target.plan, target.status].sort(),
        );
        const result = await client.callTool({
          name: target.status,
          arguments: {},
        });
        assert.notEqual(result.isError, true);
        assert.deepEqual(
          z
            .object({ capabilities: z.unknown() })
            .parse(result.structuredContent).capabilities,
          { apply: false, rollback: false },
        );
        const draft = await client.callTool({
          name: target.plan,
          arguments: target.input,
        });
        assert.notEqual(draft.isError, true);
        assert.equal(
          z.object({ executable: z.boolean() }).parse(draft.structuredContent)
            .executable,
          false,
        );
        const invalid = await client.callTool({
          name: target.plan,
          arguments: { ...target.input, unknown: true },
        });
        assert.equal(invalid.isError, true);
        await server.close();
        const unavailable = await client.callTool({
          name: target.status,
          arguments: {},
        });
        assert.equal(unavailable.isError, true);
        assert.match(JSON.stringify(unavailable.content), /UNAVAILABLE/);
      } finally {
        await client.close();
        await server.close();
        await rm(folder, { recursive: true, force: true });
      }
    });
