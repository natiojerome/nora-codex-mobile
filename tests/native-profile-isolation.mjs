// Real native RPC/filesystem isolation; no account login, model request or real key.
import { spawn, execFileSync } from "node:child_process";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  rm,
  chmod,
  stat,
  chown,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { callControl } from "../dist/server/modules/engine-setup/socket.js";
import { CodexRpc } from "../dist/server/modules/engines/codex/rpc.js";
import { executionPermissions } from "../dist/server/modules/engines/codex/permissions.js";
if (process.getuid?.() !== 0 || !process.env.NORA_TEST_DATABASE_URL)
  throw Error("Root and disposable test database required");
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-native-profiles-"));
await chmod(folder, 0o711);
const home = path.join(folder, "legacy-home"),
  state = path.join(folder, "state"),
  web = path.join(folder, "web"),
  projects = path.join(folder, "projects"),
  sock = path.join(folder, "control.sock");
const uid = Number(execFileSync("id", ["-u", "nora-engine"])),
  gid = Number(execFileSync("id", ["-g", "nora-engine"]));
const a = randomUUID(),
  b = randomUUID();
for (const dir of [
  home,
  state,
  web,
  projects,
  path.join(web, "account"),
  path.join(web, "account", "profiles"),
  path.join(web, "account", "profiles", b),
  path.join(projects, "demo"),
])
  await mkdir(dir, {
    mode: dir === state || dir.startsWith(web) ? 0o700 : 0o755,
  });
await chown(home, uid, gid);
await chmod(home, 0o700);
await chown(path.join(projects, "demo"), uid, gid);
await chmod(path.join(projects, "demo"), 0o750);
const account = (id) => ({
  version: 1,
  installationId: randomUUID(),
  server: "https://mcps.natio.re",
  account: { id, email: id + "@example.test" },
  services: {},
});
await writeFile(
  path.join(web, "account", "installation.json"),
  JSON.stringify(account(a)),
  { mode: 0o600 },
);
await writeFile(
  path.join(web, "account", "profiles", b, "installation.json"),
  JSON.stringify(account(b)),
  { mode: 0o600 },
);
const env = {
  ...process.env,
  NORA_DATABASE_URL: process.env.NORA_TEST_DATABASE_URL,
  NORA_CODEX_UID: String(uid),
  NORA_CODEX_GID: String(gid),
  NORA_CODEX_BIN: "/usr/local/bin/codex",
  NORA_CODEX_HOME: home,
  NORA_ENGINE_PROFILE_FILE: path.join(state, "runtime.json"),
  NORA_WORKSPACES_ROOT: projects,
  NORA_WEB_STATE: web,
  NORA_ENGINE_SETUP_SOCKET: sock,
  NORA_ENGINE_PROFILES_ROOT: path.join(folder, "homes"),
  NORA_PROFILE_UID_MIN: "300000000",
};
for (const k of [
  "NORA_CODEX_PROVIDER_KEY_FILE",
  "NORA_CODEX_PROVIDER_ENV",
  "NORA_CODEX_MODEL",
  "NORA_CODEX_PROVIDER",
  "NORA_CODEX_EFFORT",
])
  delete env[k];
process.umask(0o077);
const child = spawn(process.execPath, ["dist/server/app/engine-setup.js"], {
  env,
  stdio: ["ignore", "ignore", "pipe"],
});
let errors = "";
child.stderr.on("data", (c) => (errors = (errors + c).slice(-2000)));
const report = {
  passed: false,
  modelCalls: 0,
  isolatedFixtures: true,
  checks: {},
};
let rpc;
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      await callControl(sock, "/profile/layout", undefined, a);
      ready = true;
      break;
    } catch {
      if (child.exitCode !== null) break;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  assert(ready, "Native fixture broker did not start");
  const [la, lb] = await Promise.all([
    callControl(sock, "/profile/layout", undefined, a),
    callControl(sock, "/profile/layout", undefined, b),
  ]);
  assert.equal(la.home, home);
  assert.notEqual(lb.home, home);
  assert.notEqual(lb.uid, uid);
  const [sa, sb] = await Promise.all([
    callControl(sock, "/status", undefined, a),
    callControl(sock, "/status", undefined, b),
  ]);
  assert.equal(sa.ready, false);
  assert.equal(sb.ready, false);
  assert.equal(sb.providers.find((p) => p.id === "chatgpt").connected, false);
  const [ca, cb] = await Promise.all([
    callControl(sock, "/skills?workspace=demo", undefined, a),
    callControl(sock, "/skills?workspace=demo", undefined, b),
  ]);
  assert(Array.isArray(ca.items) && Array.isArray(cb.items));
  const packageInput = {
    workspace: "demo",
    scope: "installation",
    files: [
      {
        path: "SKILL.md",
        base64: Buffer.from(
          "---\nname: qa-private-a\ndescription: Private profile fixture\n---\n\nRead fixture only.\n",
        ).toString("base64"),
      },
    ],
  };
  const preview = await callControl(
    sock,
    "/skills/packages/preview",
    packageInput,
    a,
  );
  await callControl(
    sock,
    "/skills/packages/install",
    { ...packageInput, operationId: randomUUID(), digest: preview.digest },
    a,
  );
  const afterA = await callControl(
      sock,
      "/skills?workspace=demo",
      undefined,
      a,
    ),
    afterB = await callControl(sock, "/skills?workspace=demo", undefined, b);
  assert(afterA.items.some((s) => s.name === "qa-private-a"));
  assert(!afterB.items.some((s) => s.name === "qa-private-a"));
  const packageB = {
    ...packageInput,
    files: [
      {
        path: "SKILL.md",
        base64: Buffer.from(
          Buffer.from(packageInput.files[0].base64, "base64")
            .toString("utf8")
            .replace("qa-private-a", "qa-private-b"),
        ).toString("base64"),
      },
    ],
  };
  const previewB = await callControl(
    sock,
    "/skills/packages/preview",
    packageB,
    b,
  );
  await callControl(
    sock,
    "/skills/packages/install",
    { ...packageB, operationId: randomUUID(), digest: previewB.digest },
    b,
  );
  assert.equal(
    (await stat(path.join(lb.home, "skills", "qa-private-b", "SKILL.md"))).uid,
    lb.uid,
  );
  assert(
    (
      await callControl(sock, "/skills?workspace=demo", undefined, b)
    ).items.some((s) => s.name === "qa-private-b"),
  );
  assert(
    !(
      await callControl(sock, "/skills?workspace=demo", undefined, a)
    ).items.some((s) => s.name === "qa-private-b"),
  );
  await assert.rejects(() =>
    callControl(sock, "/profile/layout", undefined, randomUUID()),
  );
  await assert.rejects(() =>
    callControl(
      sock,
      "/workspaces/project",
      {
        id: randomUUID(),
        accountId: a,
        name: "Forbidden",
        objective: "Never created",
      },
      b,
    ),
  );
  await writeFile(path.join(home, "private-canary"), "PROFILE_A_PRIVATE", {
    mode: 0o600,
  });
  await chown(path.join(home, "private-canary"), uid, gid);
  const workspace = await callControl(
    sock,
    "/workspaces/project",
    { id: b, accountId: b, name: "B", objective: "Private B" },
    b,
  );
  const cwd = path.join(projects, workspace.workspace);
  await writeFile(path.join(cwd, "canary"), "PROFILE_B_CONTROL", {
    mode: 0o640,
  });
  await chown(path.join(cwd, "canary"), 0, lb.gid);
  await chmod(path.join(cwd, "canary"), 0o640);
  rpc = new CodexRpc({
    command: "/usr/local/bin/codex",
    args: [
      "app-server",
      "--stdio",
      ...executionPermissions(lb.home, "read-only").args,
    ],
    cwd,
    env: {
      PATH: process.env.PATH,
      HOME: path.dirname(lb.home),
      CODEX_HOME: lb.home,
      LANG: "C.UTF-8",
    },
    uid: lb.uid,
    gid: lb.gid,
    timeoutMs: 20000,
    maxFrameBytes: 8388608,
  });
  await rpc.call("initialize", {
    clientInfo: { name: "nora_profile_qa", version: "0.1.0" },
    capabilities: { experimentalApi: true },
  });
  rpc.notify("initialized");
  const execute = (command) =>
    rpc.call("command/exec", {
      command,
      cwd,
      permissionProfile: "nora_read_only",
      timeoutMs: 3000,
      outputBytesCap: 2048,
    });
  const groups = await execute(["/usr/bin/id", "-G"]);
  assert.equal(groups.exitCode, 0);
  assert.deepEqual(String(groups.stdout).trim().split(/\s+/).map(Number), [
    lb.gid,
  ]);
  const control = await execute(["/bin/cat", path.join(cwd, "canary")]);
  assert.equal(control.exitCode, 0, JSON.stringify(control));
  assert(String(control.stdout).includes("PROFILE_B_CONTROL"));
  const denied = await execute(["/bin/cat", path.join(home, "private-canary")]);
  assert.notEqual(denied.exitCode, 0);
  assert(!String(denied.stdout).includes("PROFILE_A_PRIVATE"));
  await rpc.close();
  rpc = new CodexRpc({
    command: "/usr/local/bin/codex",
    args: [
      "app-server",
      "--stdio",
      ...executionPermissions(lb.home, "workspace-write").args,
    ],
    cwd,
    env: {
      PATH: process.env.PATH,
      HOME: path.dirname(lb.home),
      CODEX_HOME: lb.home,
      LANG: "C.UTF-8",
    },
    uid: lb.uid,
    gid: lb.gid,
    timeoutMs: 20000,
    maxFrameBytes: 8388608,
  });
  await rpc.call("initialize", {
    clientInfo: { name: "nora_profile_write_qa", version: "0.1.0" },
    capabilities: { experimentalApi: true },
  });
  rpc.notify("initialized");
  const write = await rpc.call("command/exec", {
    command: ["/bin/sh", "-c", "printf fixture > own-file"],
    cwd,
    permissionProfile: "nora_workspace",
    timeoutMs: 3000,
    outputBytesCap: 2048,
  });
  assert.equal(write.exitCode, 0, JSON.stringify(write));
  assert.equal(await readFile(path.join(cwd, "own-file"), "utf8"), "fixture");
  const voiceA = await callControl(sock, "/voice/native/status", undefined, a),
    voiceB = await callControl(sock, "/voice/native/status", undefined, b);
  assert.equal(voiceA.available, false);
  assert.equal(voiceB.available, false);
  report.checks = {
    distinctUidAndHome: true,
    providersStartDisconnected: true,
    skillInstallationPrivate: true,
    foreignWorkspaceRefused: true,
    nativeCommandPositiveControl: true,
    nativeOwnWorkspaceWriteAllowed: true,
    nativeForeignHomeReadDenied: true,
    supplementaryGroupsCleared: true,
    voiceRequiresOwnLogin: true,
  };
  report.passed = true;
} finally {
  await rpc?.close();
  child.kill("SIGTERM");
  await Promise.race([
    new Promise((r) => child.once("exit", r)),
    new Promise((r) => setTimeout(r, 5000)),
  ]);
  if (child.exitCode === null) child.kill("SIGKILL");
  await rm(folder, { recursive: true, force: true });
  await mkdir("qualification/full-profile-isolation", { recursive: true });
  await writeFile(
    "qualification/full-profile-isolation/native.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
