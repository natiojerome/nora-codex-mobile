const codexBin = process.env.NORA_QUALIFY_CODEX_BIN ?? "/usr/local/bin/codex";
import path from "node:path";
import { engineOptions, loadConfig } from "../dist/server/app/config.js";
import { mkdtemp, mkdir, writeFile, chown, chmod, rm } from "node:fs/promises";
import { execFileSync, spawnSync } from "node:child_process";
import { CodexRpc } from "../dist/server/modules/engines/codex/rpc.js";
import {
  executionPermissions,
  checkExecutionPermissions,
} from "../dist/server/modules/engines/codex/permissions.js";
const uid = Number(execFileSync("id", ["-u", "nora-engine"])),
  gid = Number(execFileSync("id", ["-g", "nora-engine"]));
const root = await mkdtemp("/var/lib/nora/nora-policy-qa-");
await chown(root, uid, gid);
await chmod(root, 0o700);
const home = root + "/cli",
  work = root + "/work";
for (const p of [home, work]) {
  await mkdir(p, { mode: 0o700 });
  await chown(p, uid, gid);
}
const secret = "SYNTHETIC_AUTH_SECRET_NOT_A_CREDENTIAL";
await mkdir(root + "/temp", { mode: 0o700 });
await chown(root + "/temp", uid, gid);
const env = {
  TMPDIR: root + "/temp",
  PATH:
    process.env.NORA_QUALIFY_EXECUTABLE_PATH ?? "/usr/local/bin:/usr/bin:/bin",
  HOME: root,
  CODEX_HOME: home,
  LANG: "C.UTF-8",
};
const report = {
  at: new Date().toISOString(),
  passed: false,
  realCodex: true,
  version:
    execFileSync(codexBin, ["--version"], {
      encoding: "utf8",
    }).match(/\d+\.\d+\.\d+/)?.[0] ?? "unknown",
  modelCalls: 0,
  syntheticCredentialsOnly: true,
  checks: {},
};
const sandboxFailures = [];
const run = (policy, args) => {
  const result = spawnSync(
    codexBin,
    ["sandbox", "-C", work, "-P", policy.name, ...policy.args, "--", ...args],
    { cwd: work, env, uid, gid, timeout: 15000, encoding: "utf8" },
  );
  if (result.status !== 0) {
    sandboxFailures.push({
      policy: policy.name,
      executable: path.basename(args[0]),
      status: result.status,
      error: result.error?.code ?? null,
      stderr: (result.stderr ?? "").slice(0, 2048),
    });
  }
  return result;
};
try {
  await writeFile(
    home + "/auth.json",
    JSON.stringify({ auth_mode: "apikey", OPENAI_API_KEY: "sk-" + secret }),
    { mode: 0o600 },
  );
  await chown(home + "/auth.json", uid, gid);
  await writeFile(work + "/public.txt", "SYNTHETIC_OK");
  await chown(work + "/public.txt", uid, gid);
  const readonly = executionPermissions(home, "read-only"),
    writable = executionPermissions(home, "workspace-write"),
    yolo = executionPermissions(home, "yolo");
  report.checks.workspaceReadable =
    run(readonly, ["/usr/bin/cat", work + "/public.txt"]).stdout ===
    "SYNTHETIC_OK";
  report.checks.authCacheDenied =
    run(readonly, ["/usr/bin/cat", home + "/auth.json"]).status !== 0;
  report.checks.workspaceWriteDenied =
    run(readonly, ["/usr/bin/touch", work + "/forbidden"]).status !== 0;
  report.checks.networkDenied =
    run(readonly, [
      "/usr/bin/python3",
      "-c",
      "import socket,sys\ntry:socket.create_connection(('127.0.0.1',8787),1)\nexcept OSError:sys.exit(0)\nsys.exit(1)",
    ]).status === 0;
  report.checks.workspaceWriteAllowedWhenAuthorized =
    run(writable, ["/usr/bin/touch", work + "/allowed"]).status === 0;
  report.checks.envTempWriteDenied =
    run(writable, ["/usr/bin/touch", root + "/temp/forbidden"]).status !== 0;
  report.checks.authCacheStillDeniedWithWorkspaceWrites =
    run(writable, ["/usr/bin/cat", home + "/auth.json"]).status !== 0;
  report.checks.yoloWriteOutsideWorkspace =
    run(yolo, ["/usr/bin/touch", root + "/temp/yolo-allowed"]).status === 0;
  report.checks.yoloAuthCacheDenied =
    run(yolo, ["/usr/bin/cat", home + "/auth.json"]).status !== 0;
  report.checks.yoloNetworkAllowed =
    run(yolo, [
      "/usr/bin/python3",
      "-c",
      "import socket;s=socket.create_connection(('127.0.0.1',8787),2);s.close()",
    ]).status === 0;
  async function readConfig(
    legacy = false,
    extraArgs = [],
    extraEnv = {},
    selected = readonly,
  ) {
    if (legacy) {
      await writeFile(home + "/config.toml", 'sandbox_mode="read-only"\n');
      await chown(home + "/config.toml", uid, gid);
    }
    const rpc = new CodexRpc({
      command: codexBin,
      args: ["app-server", "--stdio", ...extraArgs, ...selected.args],
      cwd: work,
      env: { ...env, ...extraEnv },
      uid,
      gid,
      timeoutMs: 15000,
      maxFrameBytes: 8388608,
    });
    try {
      await rpc.call("initialize", {
        clientInfo: {
          name: "nora_permissions_qualification",
          version: "0.1.0",
        },
      });
      rpc.notify("initialized");
      return await rpc.call("config/read", { includeLayers: false, cwd: work });
    } finally {
      await rpc.close();
    }
  }
  await writeFile(
    root + "/profile.json",
    JSON.stringify({
      version: 1,
      provider: "openrouter",
      model: "synthetic/model",
      effort: null,
      name: "Qualification",
      timezone: "UTC",
      completedAt: new Date().toISOString(),
    }),
    { mode: 0o600 },
  );
  await writeFile(root + "/openrouter.key", "sk-" + secret, { mode: 0o600 });
  const fresh = await engineOptions(
    loadConfig({
      NORA_DATABASE_URL: "postgresql://synthetic/fixture",
      NORA_ENGINE_PROFILE_FILE: root + "/profile.json",
      NORA_CODEX_HOME: home,
      NORA_INSTRUCTIONS_FILE: work + "/public.txt",
    }),
  );
  const router = await readConfig(false, fresh.extraArgs, fresh.env);
  const configured = router.config?.model_providers?.openrouter;
  report.checks.freshProviderWithoutLegacyConfig =
    router.config?.model_provider === "openrouter" &&
    configured?.base_url === "https://openrouter.ai/api/v1" &&
    configured?.env_key === "NORA_PROVIDER_KEY" &&
    configured?.request_max_retries === 0;
  checkExecutionPermissions(await readConfig(), readonly);
  report.checks.realAppServerPolicyVerified = true;
  checkExecutionPermissions(await readConfig(false, [], {}, yolo), yolo);
  report.checks.realYoloAppServerPolicyVerified = true;
  try {
    checkExecutionPermissions(await readConfig(true), readonly);
    report.checks.legacyOverrideRejected = false;
  } catch {
    report.checks.legacyOverrideRejected = true;
  }
  report.passed = Object.values(report.checks).every(Boolean);
  if (!report.passed) {
    console.log(JSON.stringify({ ...report, sandboxFailures }));
    throw Error("Native policy qualification failed");
  }
  const reportFile =
    process.env.NORA_SANDBOX_REPORT_FILE ??
    path.resolve("qualification/native/engine-setup-sandbox.json");
  await mkdir(path.dirname(reportFile), { recursive: true, mode: 0o700 });
  await writeFile(reportFile, JSON.stringify(report, null, 2) + "\n", {
    mode: 0o600,
  });
  console.log(JSON.stringify(report));
} finally {
  await rm(root, { recursive: true, force: true });
}
