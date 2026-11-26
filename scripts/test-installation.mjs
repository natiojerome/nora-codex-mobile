// Complete disposable Compose installation. No production stack, keys or volumes are modified.
import { execFileSync, spawn } from "node:child_process";
import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { randomBytes, randomUUID } from "node:crypto";
import path from "node:path";
import os from "node:os";
import { setTimeout as delay } from "node:timers/promises";
const root = process.cwd(),
  tag = randomBytes(6).toString("hex"),
  project = "nora-install-test-" + tag;
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-install-test-"));
const live = process.argv.includes("--live");
const key = process.env.NORA_QUALIFICATION_PROVIDER_KEY;
const ramKey = path.join("/dev/shm", "nora-install-key-" + tag);
let started = false;
let report;
const token = randomBytes(32).toString("hex");
const model = "nvidia/nemotron-3-ultra-550b-a55b:free";
const base = [
  "compose",
  "--env-file",
  path.join(folder, ".env"),
  "-p",
  project,
  "-f",
  path.join(root, "compose.yaml"),
  "-f",
  path.join(folder, "override.yaml"),
];
const docker = (args, options = {}) =>
  execFileSync("docker", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  });
const run = (args) =>
  new Promise((resolve, reject) => {
    const p = spawn("docker", args, { stdio: ["ignore", "pipe", "pipe"] });
    let diagnostic = "";
    p.stderr.on("data", (d) => {
      diagnostic = (diagnostic + d.toString()).slice(-4000);
    });
    p.stdout.resume();
    p.once("error", reject);
    p.once("exit", (code) =>
      code === 0
        ? resolve()
        : reject(
            Error(
              "Compose command failed: " +
                diagnostic.replace(/postgresql:\/\/[^\s]+/g, "[database-url]"),
            ),
          ),
    );
  });
try {
  for (const dir of ["state/secrets", "state/codex", "workspaces/demo"])
    await mkdir(path.join(folder, dir), { recursive: true });
  await writeFile(path.join(folder, "state/secrets/api-token"), token, {
    mode: 0o600,
  });
  await writeFile(
    path.join(folder, ".env"),
    `NORA_DB_ADMIN_PASSWORD=${randomBytes(24).toString("hex")}\nNORA_DB_APP_PASSWORD=${randomBytes(24).toString("hex")}\nNORA_API_PORT=0\nNORA_IMAGE=nora-harness:foundation\nNORA_STATE_DIR=${folder}/state\nNORA_WORKSPACES_DIR=${folder}/workspaces\n`,
    { mode: 0o600 },
  );
  let override =
    "services:\n  api:\n    build: null\n  migrate:\n    build: null\n  worker:\n    build: null\n";
  if (live) {
    if (!key) throw Error("Qualification credential required");
    const catalog = await fetch("https://openrouter.ai/api/v1/models").then(
      (r) => r.json(),
    );
    const entry = catalog.data.find((x) => x.id === model);
    if (
      !entry ||
      Number(entry.pricing.prompt) !== 0 ||
      Number(entry.pricing.completion) !== 0 ||
      Number(entry.pricing.request ?? 0) !== 0
    )
      throw Error("Free model not verified");
    await writeFile(ramKey, key, { mode: 0o600, flag: "wx" });
    await writeFile(
      path.join(folder, "state/codex/config.toml"),
      `model="${model}"\nmodel_provider="qualification"\nmodel_reasoning_effort="low"\n[model_providers.qualification]\nname="Free qualification"\nbase_url="https://openrouter.ai/api/v1"\nwire_api="responses"\nenv_key="NORA_PROVIDER_KEY"\nrequest_max_retries=0\nstream_max_retries=0\n`,
    );
    override += `    environment:\n      NORA_CODEX_MODEL: ${model}\n      NORA_CODEX_PROVIDER: qualification\n      NORA_CODEX_EFFORT: low\n      NORA_CODEX_PROVIDER_ENV: NORA_PROVIDER_KEY\n      NORA_CODEX_PROVIDER_KEY_FILE: /run/secrets/provider\n    volumes:\n      - ${ramKey}:/run/secrets/provider:ro\n`;
  }
  await writeFile(path.join(folder, "override.yaml"), override);
  docker([...base, "config", "--quiet"]);
  started = true;
  await run([
    ...base,
    "up",
    "-d",
    "--no-build",
    "--wait",
    "--wait-timeout",
    "120",
  ]);
  const id = docker([...base, "ps", "-q", "api"]).trim();
  const ports = JSON.parse(
    docker(["inspect", "--format", "{{json .NetworkSettings.Ports}}", id]),
  );
  let origin = "http://127.0.0.1:" + ports["8787/tcp"][0].HostPort;
  const request = async (method, payload, pathname = "/v1/missions") => {
    const r = await fetch(origin + pathname, {
      method,
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        "Idempotency-Key": randomUUID(),
      },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    });
    if (!r.ok) throw Error("Installation API failed: " + r.status);
    return r.json();
  };
  if ((await fetch(origin + "/health")).status !== 200)
    throw Error("API not healthy");
  if ((await fetch(origin + "/v1/missions")).status !== 401)
    throw Error("API not protected");
  const pg = docker([...base, "ps", "-q", "postgres"]).trim();
  const pgPorts = JSON.parse(
    docker(["inspect", "--format", "{{json .NetworkSettings.Ports}}", pg]),
  );
  if (Object.values(pgPorts ?? {}).some(Boolean))
    throw Error("Test PostgreSQL unexpectedly published");
  const workerId = docker([...base, "ps", "-q", "worker"]).trim();
  const asEngine = (command) =>
    docker([
      "exec",
      "--user",
      "1000",
      workerId,
      "env",
      "-i",
      "PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
      "HOME=/var/lib/nora",
      "CODEX_HOME=/var/lib/nora/codex",
      "LANG=C.UTF-8",
      ...command,
    ]);
  asEngine([
    "node",
    "-e",
    "try{require('fs').readFileSync('/proc/1/environ');process.exit(1)}catch(e){process.exit(e.code==='EACCES'?0:1)}",
  ]);
  if (
    asEngine([
      "codex",
      "-c",
      'sandbox_mode="read-only"',
      "sandbox",
      "--",
      "/bin/echo",
      "native-sandbox-ok",
    ]).trim() !== "native-sandbox-ok"
  )
    throw Error("Native sandbox did not run");
  let writeDenied = false;
  try {
    asEngine([
      "codex",
      "-c",
      'sandbox_mode="read-only"',
      "sandbox",
      "--",
      "/bin/sh",
      "-c",
      "echo forbidden > /workspaces/demo/forbidden.txt",
    ]);
  } catch {
    writeDenied = true;
  }
  if (!writeDenied) throw Error("Native read-only sandbox accepted a write");
  let networkDenied = false;
  try {
    asEngine([
      "codex",
      "-c",
      'sandbox_mode="read-only"',
      "sandbox",
      "--",
      "node",
      "-e",
      "const s=require('net').connect(5432,'postgres');s.on('connect',()=>process.exit(0));s.on('error',()=>process.exit(7));setTimeout(()=>process.exit(8),1000)",
    ]);
  } catch {
    networkDenied = true;
  }
  if (!networkDenied)
    throw Error("Native sandbox exposed the database network to commands");
  report = {
    at: new Date().toISOString(),
    passed: true,
    composeProjectIsolated: true,
    postgresNotPublished: true,
    nonRootEngineUid: 1000,
    realModel: live,
    supervisorEnvironmentDenied: true,
    readOnlyWriteDenied: writeDenied,
    commandNetworkDenied: networkDenied,
  };
  if (live) {
    const code = randomBytes(8).toString("hex");
    await writeFile(
      path.join(folder, "workspaces/demo", "preuve.txt"),
      "Code: " + code + "\n",
    );
    const m = await request("POST", {
      workspace: "demo",
      prompt:
        "Lis uniquement preuve.txt avec un outil. Réponds avec le code exact. Ne modifie rien.",
      maxAttempts: 1,
    });
    let result;
    for (let i = 0; i < 900; i++) {
      result = await request("GET", undefined, "/v1/missions/" + m.id);
      if (!["queued", "running"].includes(result.status)) break;
      await delay(200);
    }
    if (result.status !== "succeeded" || !result.result?.includes(code)) {
      const events = await request(
        "GET",
        undefined,
        "/v1/missions/" + m.id + "/events",
      );
      throw Error(
        "Container model/file qualification failed: " +
          result.status +
          "/" +
          result.errorCode +
          " events " +
          JSON.stringify(
            events.items.map((e) => ({
              kind: e.kind,
              ...(e.data.type ? { type: e.data.type } : {}),
              ...(e.data.exitCode === undefined
                ? {}
                : { exitCode: e.data.exitCode }),
            })),
          ),
      );
    }
    report.nativeSandboxReadSucceeded = true;
    await run([...base, "restart", "api", "worker"]);
    // Docker can reassign an ephemeral host port when restarting a container.
    const restartedPorts = JSON.parse(
      docker(["inspect", "--format", "{{json .NetworkSettings.Ports}}", id]),
    );
    origin = "http://127.0.0.1:" + restartedPorts["8787/tcp"][0].HostPort;
    let healthy = false;
    for (let i = 0; i < 300; i++) {
      try {
        if ((await fetch(origin + "/health")).status === 200) {
          healthy = true;
          break;
        }
      } catch {}
      await delay(100);
    }
    if (!healthy) throw Error("API did not recover after restart");
    const persisted = await request("GET", undefined, "/v1/missions/" + m.id);
    if (persisted.status !== "succeeded" || persisted.result !== result.result)
      throw Error("Result lost after process restart");
    report.restartPreservedResult = true;
  }
} finally {
  try {
    if (started) await run([...base, "down", "--volumes", "--remove-orphans"]);
  } finally {
    await rm(ramKey, { force: true });
    await rm(folder, { recursive: true, force: true });
  }
}
report.temporaryStackRemoved = true;
await mkdir("qualification/foundation", { recursive: true });
await writeFile(
  "qualification/foundation/installation.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report));
