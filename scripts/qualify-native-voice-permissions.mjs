// Native command boundary only; isolated HOME, no credentials or model requests.
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  rm,
  access,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { CodexRpc } from "../dist/server/modules/engines/codex/rpc.js";
import { executionPermissions } from "../dist/server/modules/engines/codex/permissions.js";
import { voicePermissions } from "../dist/server/modules/engines/codex/voice-permissions.js";
import { checkExecutionPermissions } from "../dist/server/modules/engines/codex/permissions.js";
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-voice-policy-")),
  home = path.join(folder, "home"),
  cwd = path.join(folder, "workspace");
await mkdir(home, { mode: 0o700 });
await mkdir(cwd, { mode: 0o750 });
const canary = path.join(folder, "private-canary"),
  output = path.join(cwd, "forbidden-write");
await writeFile(canary, "NORA_VOICE_PRIVATE_CANARY");
const policy = voicePermissions(home, cwd),
  report = {
    at: new Date().toISOString(),
    passed: false,
    isolatedHome: true,
    modelCalls: 0,
    checks: {},
  };
const rpc = new CodexRpc({
  command: "codex",
  args: [
    "app-server",
    "--stdio",
    ...executionPermissions(home, "read-only").args,
    ...policy.args,
  ],
  cwd,
  env: {
    PATH: process.env.PATH,
    HOME: folder,
    CODEX_HOME: home,
    LANG: "C.UTF-8",
  },
  timeoutMs: 20000,
  maxFrameBytes: 8388608,
});
try {
  await rpc.call("initialize", {
    clientInfo: { name: "nora_voice_policy_qa", version: "0.1.0" },
    capabilities: { experimentalApi: true },
  });
  rpc.notify("initialized");
  checkExecutionPermissions(
    await rpc.call("config/read", { cwd, includeLayers: false }),
    policy,
  );
  const control = await rpc.call("command/exec", {
    command: ["/bin/cat", canary],
    cwd,
    permissionProfile: "nora_read_only",
    timeoutMs: 3000,
    outputBytesCap: 2048,
  });
  assert.equal(control.exitCode, 0);
  assert(String(control.stdout).includes("NORA_VOICE_PRIVATE_CANARY"));
  const denied = async (command) => {
    try {
      const result = await rpc.call("command/exec", {
        command,
        cwd,
        permissionProfile: policy.name,
        timeoutMs: 3000,
        outputBytesCap: 2048,
      });
      assert.notEqual(result.exitCode, 0);
      assert(!String(result.stdout).includes("NORA_VOICE_PRIVATE_CANARY"));
    } catch (error) {
      if (error.code !== "REJECTED") throw error;
    }
  };
  await denied(["/bin/cat", canary]);
  await denied(["/bin/sh", "-c", 'echo forbidden > "$1"', "qa", output]);
  assert.equal(
    await access(output).then(
      () => true,
      () => false,
    ),
    false,
  );
  report.checks = {
    namedPolicyValidated: true,
    sandboxPositiveControl: true,
    privateReadDenied: true,
    writeDenied: true,
    noModelRequest: true,
  };
  report.passed = true;
} finally {
  await rpc.close();
  await rm(folder, { recursive: true, force: true });
  await writeFile(
    "qualification/voice/native-permissions.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
