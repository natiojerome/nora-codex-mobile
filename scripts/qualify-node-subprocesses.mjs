// Real sandbox command boundary, isolated home, no model request or credentials.
import {
  mkdtemp,
  mkdir,
  chmod,
  chown,
  writeFile,
  rm,
  readFile,
} from "node:fs/promises";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { CodexRpc } from "../dist/server/modules/engines/codex/rpc.js";
import { executionPermissions } from "../dist/server/modules/engines/codex/permissions.js";
import { LocalProjectWorkspaces } from "../dist/server/modules/storage/project-workspaces.js";
const uid =
    process.getuid() === 0
      ? Number(process.env.NORA_CODEX_UID)
      : process.getuid(),
  gid =
    process.getuid() === 0
      ? Number(process.env.NORA_CODEX_GID)
      : process.getgid();
assert(Number.isInteger(uid) && uid > 0 && Number.isInteger(gid) && gid > 0);
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-node-sandbox-")),
  root = path.join(folder, "projects"),
  home = path.join(folder, "home");
let rpc;
const report = {
  at: new Date().toISOString(),
  passed: false,
  modelCalls: 0,
  credentials: false,
  checks: {},
};
try {
  await chmod(folder, 0o755);
  await mkdir(root, { mode: 0o750 });
  await chown(root, process.getuid(), gid);
  await mkdir(home, { mode: 0o700 });
  await chown(home, uid, gid);
  const project = await new LocalProjectWorkspaces(root, gid, uid, uid).prepare(
    {
      id: randomUUID(),
      accountId: randomUUID(),
      name: "Node stdio qualification",
      objective: "Verify ordinary files under the unchanged sandbox",
    },
  );
  const cwd = path.join(root, project.workspace);
  const policy = executionPermissions(home, "workspace-write");
  rpc = new CodexRpc({
    command: process.env.NORA_CODEX_BIN ?? "codex",
    args: ["app-server", "--stdio", ...policy.args],
    cwd,
    env: {
      PATH: process.env.PATH,
      HOME: folder,
      CODEX_HOME: home,
      LANG: "C.UTF-8",
    },
    uid,
    gid,
    timeoutMs: 20000,
    maxFrameBytes: 8388608,
  });
  await rpc.call("initialize", {
    clientInfo: { name: "nora_node_qualification", version: "0.1.0" },
    capabilities: { experimentalApi: true },
  });
  rpc.notify("initialized");
  const run = (command) =>
    rpc.call("command/exec", {
      command,
      cwd,
      permissionProfile: policy.name,
      timeoutMs: 15000,
      outputBytesCap: 10000,
    });
  const control = await run([
    process.execPath,
    "-e",
    'const cp=require("node:child_process");const r=cp.spawnSync("/bin/echo",["42"],{encoding:"utf8"});console.log(JSON.stringify({status:r.status,error:r.error?.code,stdout:r.stdout}))',
  ]);
  assert.equal(control.exitCode, 0);
  report.pipeControl = JSON.parse(control.stdout);
  const source = `import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import cp from 'node:child_process';import path from 'node:path';test('subprocess capture with workspace files',()=>{const dir=fs.mkdtempSync(path.join(process.cwd(),'.stdio-'));const out=path.join(dir,'out'),err=path.join(dir,'err'),a=fs.openSync(out,'w'),b=fs.openSync(err,'w');try{const r=cp.spawnSync(process.execPath,['-e','console.log(42)'],{stdio:['ignore',a,b]});assert.ifError(r.error);assert.equal(r.status,0);assert.equal(fs.readFileSync(out,'utf8').trim(),'42');assert.equal(fs.readFileSync(err,'utf8'),'');}finally{fs.closeSync(a);fs.closeSync(b);fs.rmSync(dir,{recursive:true});}});`;
  await writeFile(path.join(cwd, "stdio.test.mjs"), source, { mode: 0o640 });
  await chown(path.join(cwd, "stdio.test.mjs"), uid, gid);
  const result = await run([
    process.execPath,
    "--test",
    "--test-isolation=none",
  ]);
  assert.equal(result.exitCode, 0, result.stderr + result.stdout);
  assert.match(result.stdout, /(?:pass 1|ok 1)/);
  const canary = path.join(home, "canary");
  await writeFile(canary, "NORA_PRIVATE_CANARY", { mode: 0o600 });
  await chown(canary, uid, gid);
  const deny = await run(["/bin/cat", canary]);
  assert.notEqual(deny.exitCode, 0);
  assert(!deny.stdout.includes("NORA_PRIVATE_CANARY"));
  report.checks = {
    stdioFilesPass: true,
    nodeTestInProcessPass: true,
    originalPermissionProfile: true,
    privateHomeStillDenied: true,
  };
  report.passed = true;
} finally {
  await rpc?.close();
  await rm(folder, { recursive: true, force: true });
  await mkdir("qualification/native", { recursive: true });
  await writeFile(
    "qualification/native/node-subprocesses.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
