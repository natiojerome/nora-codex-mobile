import { fileURLToPath } from "node:url";
import {
  readFile,
  writeFile,
  mkdir,
  rename,
  lstat,
  symlink,
  unlink,
  readdir,
  statfs,
  open,
  rm,
} from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { parseEnv } from "node:util";
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import http from "node:http";
import {
  activateUpdate,
  inIdleWindow,
  withPausedWorker,
} from "./codex-update-core.mjs";
const exec = promisify(execFile),
  semver = /^\d+\.\d+\.\d+$/;
async function atomic(file, value) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = file + "." + randomUUID(),
    fd = await open(temp, "wx", 0o600);
  try {
    await fd.writeFile(
      typeof value === "string" ? value : JSON.stringify(value, null, 2),
    );
    await fd.sync();
  } finally {
    await fd.close();
  }
  await rename(temp, file);
  const dir = await open(path.dirname(file), "r");
  try {
    await dir.sync();
  } finally {
    await dir.close();
  }
}
async function version(binary) {
  const r = await exec(binary, ["--version"], {
    timeout: 10000,
    maxBuffer: 64000,
  });
  const m = /^codex-cli (\d+\.\d+\.\d+)/.exec(r.stdout);
  if (!m) throw Error("Unexpected CLI version");
  return m[1];
}
async function mobilePolicy() {
  // Older kernels do not mediate user namespaces. Mirror the native installer.
  try {
    const restricted = await readFile(
      "/proc/sys/kernel/apparmor_restrict_unprivileged_userns",
      "utf8",
    );
    if (restricted.trim() === "0") return "";
  } catch (error) {
    if (error.code === "ENOENT") return "";
    throw error;
  }
  return readFile("/etc/apparmor.d/nora-codex-native", "utf8");
}
export async function digest(dir) {
  const hash = createHash("sha256");
  async function walk(folder) {
    for (const name of (await readdir(folder)).sort()) {
      const file = path.join(folder, name),
        st = await lstat(file);
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) await walk(file);
      else {
        hash.update(path.relative(dir, file));
        hash.update(await readFile(file));
      }
    }
  }
  await walk(dir);
  return hash.digest("hex");
}
// All probe profiles are disposable and contain no user credential or MCP.
export async function protocolProbe(binary, previous) {
  const dir = path.join("/tmp", "nora-codex-probe-" + randomUUID());
  await mkdir(dir, { mode: 0o700 });
  const args = [
    "app-server",
    "--stdio",
    "-c",
    'cli_auth_credentials_store="file"',
    "-c",
    "features.apps=false",
    "-c",
    "features.plugins=false",
  ];
  async function connect(command) {
    const child = spawn(command, args, {
      cwd: dir,
      env: {
        PATH: process.env.PATH,
        CODEX_HOME: dir,
        HOME: dir,
        LANG: "C.UTF-8",
      },
      stdio: ["pipe", "pipe", "pipe"],
    });
    let next = 0,
      buf = "";
    const calls = new Map();
    child.stderr.resume();
    child.stdout.on("data", (b) => {
      buf += b;
      if (buf.length > 8388608) {
        child.kill();
        return;
      }
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        try {
          const v = JSON.parse(line),
            p = calls.get(v.id);
          if (p) {
            clearTimeout(p.timer);
            calls.delete(v.id);
            v.error
              ? p.reject(
                  Error(
                    "Protocol rejected " + p.method + ": " + v.error.message,
                  ),
                )
              : p.resolve(v.result);
          }
        } catch {}
      }
    });
    child.on("error", () => {
      for (const p of calls.values()) p.reject(Error("Probe process failed"));
    });
    const call = (method, params) =>
      new Promise((resolve, reject) => {
        const id = ++next,
          timer = setTimeout(() => reject(Error("Probe timeout")), 15000);
        calls.set(id, { resolve, reject, timer, method });
        child.stdin.write(JSON.stringify({ id, method, params }) + "\n");
      });
    const init = await call("initialize", {
      clientInfo: { name: "nora_engine_maintenance", version: "1" },
      capabilities: { experimentalApi: true },
    }).catch((e) => {
      child.kill("SIGKILL");
      for (const p of calls.values()) clearTimeout(p.timer);
      throw e;
    });
    child.stdin.write(JSON.stringify({ method: "initialized" }) + "\n");
    return {
      call,
      close: async () => {
        for (const p of calls.values()) clearTimeout(p.timer);
        child.stdin.end();
        child.kill("SIGTERM");
        await new Promise((r) => {
          const t = setTimeout(() => {
            child.kill("SIGKILL");
            r(undefined);
          }, 2000);
          child.once("exit", () => {
            clearTimeout(t);
            r(undefined);
          });
        });
      },
      init,
    };
  }
  let old, newer;
  try {
    old = await connect(previous);
    const started = await old.call("thread/start", {
      cwd: dir,
      approvalPolicy: "never",
      permissions: ":read-only",
      model: "gpt-6.2-sol",
    });
    const id = started.thread?.id;
    if (!id) throw Error("Missing probe thread");
    await old.call("thread/inject_items", {
      threadId: id,
      items: [
        {
          type: "message",
          role: "user",
          content: [
            {
              type: "input_text",
              text: "Synthetic update compatibility fixture; no generation requested.",
            },
          ],
        },
      ],
    });
    await old.close();
    old = null;
    newer = await connect(binary);
    await newer.call("permissionProfile/list", {});
    await newer.call("thread/resume", {
      threadId: id,
      cwd: dir,
      approvalPolicy: "never",
      permissions: ":read-only",
      model: "gpt-6.2-sol",
      excludeTurns: true,
    });
    await newer.call("thread/start", {
      cwd: dir,
      approvalPolicy: "never",
      permissions: ":read-only",
      model: "gpt-6.3-astra",
      ephemeral: true,
      dynamicTools: [
        {
          name: "nora_maintenance_contract",
          description: "No-op qualification contract; never invoked",
          inputSchema: {
            type: "object",
            properties: { operationId: { type: "string" } },
            required: ["operationId"],
            additionalProperties: false,
          },
        },
      ],
    });
    const backwards = await newer.call("thread/start", {
      cwd: dir,
      approvalPolicy: "never",
      permissions: ":read-only",
      model: "gpt-6.2-sol",
    });
    await newer.call("thread/inject_items", {
      threadId: backwards.thread.id,
      items: [
        {
          type: "message",
          role: "user",
          content: [
            {
              type: "input_text",
              text: "Synthetic rollback compatibility fixture.",
            },
          ],
        },
      ],
    });
    await newer.close();
    newer = null;
    old = await connect(previous);
    await old.call("thread/resume", {
      threadId: backwards.thread.id,
      cwd: dir,
      approvalPolicy: "never",
      permissions: ":read-only",
      model: "gpt-6.2-sol",
      excludeTurns: true,
    });
    return {
      initialize: true,
      permissions: true,
      resumePreviousVersion: true,
      rollbackResume: true,
      dynamicTools: true,
      modelCalls: 0,
    };
  } finally {
    await old?.close();
    await newer?.close();
    await rm(dir, { recursive: true, force: true });
  }
}
async function get(c, url, values) {
  const u = new URL(url);
  if (c.kind === "classic") {
    const r = await fetch(url, {
      headers: {
        Cookie:
          "nora_session=" +
          encodeURIComponent(
            createRequire(path.join(c.modulesDirectory, "package.json"))(
              "@fastify/cookie",
            ).sign("authenticated", values.NORA_COOKIE_SECRET),
          ),
      },
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
    if (!r.ok) throw Error("Health failed");
    return r.json();
  }
  return new Promise((resolve, reject) => {
    const req = http.get(
      {
        socketPath: "/run/nora-engine-setup/control.sock",
        path: u.pathname + u.search,
        timeout: 20000,
      },
      (res) => {
        let text = "";
        res.on("data", (b) => {
          text += b;
          if (text.length > 8388608) req.destroy();
        });
        res.on("error", reject);
        res.on("end", () => {
          try {
            if (res.statusCode !== 200) throw Error();
            resolve(JSON.parse(text));
          } catch {
            reject(Error("Health failed"));
          }
        });
      },
    );
    req.on("error", reject);
    req.on("timeout", () => req.destroy());
  });
}
async function health(c, values, required) {
  for (let i = 0; i < 15; i++) {
    try {
      const v = await get(
        c,
        c.kind === "classic"
          ? "http://127.0.0.1:4181/api/configuration?refresh=true"
          : "http://localhost/models?provider=chatgpt&fresh=true",
        values,
      );
      const models = c.kind === "classic" ? v.catalog?.models : v;
      if (!Array.isArray(models) || !models.length) throw Error();
      const ids = models.map((m) => m.id ?? m.model).filter(Boolean);
      if (
        !ids.length ||
        (Array.isArray(required) && required.some((id) => !ids.includes(id)))
      )
        throw Error("Catalogue réduit");
      return {
        ids,
        modelCount: models.length,
        astra63: models.some((m) => (m.id ?? m.model) === "gpt-6.3-astra"),
      };
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw Error("Health failed");
}
export async function prepareAppArmor(c, dir, version) {
  const paths = [];
  const { chmod } = await import("node:fs/promises");
  await chmod(dir, 0o755);
  async function walk(folder) {
    for (const name of await readdir(folder)) {
      const file = path.join(folder, name),
        st = await lstat(file);
      if (st.isSymbolicLink()) continue;
      await chmod(file, st.isDirectory() || st.mode & 0o111 ? 0o755 : 0o644);
      if (st.isDirectory()) await walk(file);
      else if (name === "codex" && st.mode & 0o111) paths.push(file);
    }
  }
  await walk(dir);
  if (c.kind !== "mobile") return;
  const base = await mobilePolicy();
  if (!base) return;
  if (paths.length !== 1 || /["\n]/.test(paths[0]))
    throw Error("Ambiguous native executable");
  const name = "nora-codex-managed-" + version.replaceAll(".", "-"),
    profile = "/etc/apparmor.d/" + name;
  const content = base.replace(
    /profile nora-codex-native (?:"[^"\n]+"|\S+) /,
    "profile " + name + ' "' + paths[0] + '" ',
  );
  if (content === base) throw Error("Unsupported AppArmor template");
  let existing;
  try {
    existing = await readFile(profile, "utf8");
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  if (existing !== content) {
    for (const pid of await readdir("/proc")) {
      if (!/^\d+$/.test(pid)) continue;
      try {
        if (
          (
            await (
              await import("node:fs/promises")
            ).readlink("/proc/" + pid + "/exe")
          ).startsWith(dir + "/")
        )
          throw Object.assign(Error("Candidate policy is in use"), {
            code: "POLICY_IN_USE",
          });
      } catch (e) {
        if (e.code === "POLICY_IN_USE") throw e;
      }
    }
    await atomic(profile, content);
    await (await import("node:fs/promises")).chmod(profile, 0o644);
  }
  await exec("/usr/sbin/apparmor_parser", ["-r", profile], {
    timeout: 15000,
    maxBuffer: 64000,
  });
}
async function prune(root, protectedTargets) {
  const keep = new Set();
  for (const name of await readdir(root + "/versions")) {
    if (!semver.test(name)) continue;
    const dir = root + "/versions/" + name;
    if (
      protectedTargets.some((t) => t && (t === dir || t.startsWith(dir + "/")))
    ) {
      keep.add(name);
      continue;
    }
    for (const pid of await readdir("/proc")) {
      if (!/^\d+$/.test(pid)) continue;
      try {
        const f = await (
            await import("node:fs/promises")
          ).readlink("/proc/" + pid + "/exe"),
          a = await readFile("/proc/" + pid + "/cmdline", "utf8");
        if (f.startsWith(dir + "/") || a.includes(dir + "/")) {
          keep.add(name);
          break;
        }
      } catch {}
    }
  }
  for (const name of await readdir(root + "/versions")) {
    if (!semver.test(name) || keep.has(name)) continue;
    const dir = root + "/versions/" + name,
      st = await lstat(dir);
    if (st.isDirectory() && !st.isSymbolicLink() && st.uid === 0)
      await rm(dir, { recursive: true });
  }
}
export function registryDue(state, now = Date.now()) {
  const last = Date.parse(state.attemptedAt ?? state.checkedAt);
  return !Number.isFinite(last) || now - last >= 86400000;
}
async function main() {
  if (process.getuid?.() !== 0 || process.env.NORA_CODEX_UPDATE_LOCKED !== "1")
    throw Error("Use the root-owned locked service");
  const file =
      process.env.NORA_CODEX_UPDATE_CONFIG ?? "/etc/nora/codex-updates.json",
    fs = await lstat(file);
  if (fs.uid !== 0 || (fs.mode & 0o077) !== 0 || fs.isSymbolicLink())
    throw Error("Private configuration required");
  const c = JSON.parse(await readFile(file, "utf8"));
  if (c.format !== 1 || !["classic", "mobile"].includes(c.kind))
    throw Error("Unsupported configuration");
  const root = "/opt/nora/codex-managed",
    stateFile = "/var/lib/nora/codex-updates/state.json",
    link = root + "/codex";
  await mkdir(root + "/versions", { recursive: true, mode: 0o755 });
  let state = {};
  try {
    state = JSON.parse(await readFile(stateFile, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  if (
    (state.format !== undefined && state.format !== 1) ||
    (state.kind !== undefined && state.kind !== c.kind)
  )
    throw Error("Unsupported maintenance state");
  const recovery = process.argv.includes("--recover");
  const marker = "/run/lock/nora-update-paused";
  if (
    recovery &&
    !["switching", "uncertain"].includes(state.status) &&
    !(await lstat(marker).catch(() => null))
  )
    return;
  const due = process.argv.includes("--check-now") || registryDue(state);
  if (
    !recovery &&
    !due &&
    !["pending_idle", "switching", "uncertain", "preparing"].includes(
      state.status,
    )
  )
    return;
  const values = parseEnv(await readFile(c.environmentFile, "utf8"));
  const require = createRequire(path.join(c.modulesDirectory, "package.json")),
    { Pool } = require("pg");
  const save = async (patch) => {
    state = {
      format: 1,
      kind: c.kind,
      ...state,
      ...patch,
      ...(patch.status === "applied"
        ? { appliedAt: new Date().toISOString() }
        : {}),
      at: new Date().toISOString(),
    };
    await atomic(stateFile, state);
    if (c.kind === "mobile") {
      const dest = "/var/lib/nora/codex-maintenance-summary.json";
      const { status, appliedAt, attemptedAt, checkedAt, wanted } = state;
      await atomic(dest, {
        status,
        appliedAt,
        attemptedAt,
        checkedAt,
        wanted,
        reason: status === "pending_idle" ? state.reason : undefined,
      });
      await (await import("node:fs/promises")).chmod(dest, 0o644);
    }
  };
  let wanted = state.wanted;
  if (
    !recovery &&
    due &&
    !["switching", "uncertain", "pending_idle"].includes(state.status)
  ) {
    await save({ attemptedAt: new Date().toISOString(), status: "checking" });
    try {
      const r = await exec(
        c.npm,
        [
          "view",
          "@openai/codex",
          "version",
          "--registry=https://registry.npmjs.org",
        ],
        { timeout: 45000, maxBuffer: 64000 },
      );
      wanted = r.stdout.trim();
      if (!semver.test(wanted)) throw Error();
      await save({
        wanted,
        status: "preparing",
        checkedAt: new Date().toISOString(),
      });
    } catch {
      await save({ status: "check_failed" });
      return;
    }
  }
  if (recovery) {
    try {
      if (["switching", "uncertain"].includes(state.status) && state.previous) {
        const pool = new Pool({
            connectionString: values.NORA_DATABASE_URL,
            max: 1,
            connectionTimeoutMillis: 5000,
          }),
          db = await pool.connect();
        pool.on("error", () => {});
        db.on("error", () => {});
        try {
          await inIdleWindow(c.kind, db, async (guard) => {
            await guard.assert();
            const tmp = link + ".recover-" + randomUUID();
            await symlink(state.previous.target, tmp);
            await rename(tmp, link);
            await guard.assert();
            await exec(
              "/usr/bin/systemctl",
              [
                "restart",
                c.kind === "classic"
                  ? "nora-codex-app-server"
                  : "nora-engine-setup",
              ],
              { timeout: 90000, maxBuffer: 64000 },
            );
            await health(c, values, false);
            await save({
              status: "rolled_back",
              failedVersion: state.candidate?.version,
            });
          });
        } finally {
          db.release();
          await pool.end();
        }
      }
    } finally {
      await exec(
        "/usr/bin/systemctl",
        ["kill", "--kill-whom=main", "--signal=CONT", "nora-worker"],
        { timeout: 10000 },
      )
        .then(() => rm(marker, { force: true }))
        .catch(() => {});
    }
    return;
  }
  if (!process.argv.includes("--recover") && !semver.test(wanted))
    throw Error("Invalid candidate version");
  const currentTarget = await (await import("node:fs/promises")).realpath(link),
    current = { target: currentTarget, version: await version(currentTarget) };
  if (
    current.version === wanted &&
    !["switching", "uncertain", "pending_idle"].includes(state.status)
  ) {
    await save({ status: "up_to_date", current: current.version });
    return;
  }
  if (
    !process.argv.includes("--recover") &&
    wanted
      .split(".")
      .map(Number)
      .some(
        (n, i, a) =>
          n < Number(current.version.split(".")[i]) &&
          a
            .slice(0, i)
            .every((x, j) => x === Number(current.version.split(".")[j])),
      )
  ) {
    await save({ status: "newer_than_registry" });
    return;
  }
  if (!process.argv.includes("--recover") && state.failedVersion === wanted) {
    await save({ status: "rejected_candidate" });
    return;
  }
  const dir = root + "/versions/" + wanted,
    binary = dir + "/node_modules/.bin/codex";
  await prune(root, [current.target, state.previous?.target, binary]);
  try {
    await lstat(dir);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    const disk = await statfs(root);
    if (disk.bavail * disk.bsize < 1600000000)
      return save({ status: "deferred_disk" });
    const temp = root + "/versions/.staging-" + randomUUID();
    try {
      await exec(
        c.npm,
        [
          "install",
          "--prefix",
          temp,
          "@openai/codex@" + wanted,
          "--ignore-scripts",
          "--no-audit",
          "--no-fund",
          "--registry=https://registry.npmjs.org",
        ],
        { timeout: 180000, maxBuffer: 1000000 },
      );
      if ((await version(temp + "/node_modules/.bin/codex")) !== wanted)
        throw Error();
      const remaining = await statfs(root);
      if (remaining.bavail * remaining.bsize < 800000000)
        return await save({ status: "deferred_disk" });
      await rename(temp, dir);
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  }
  const space = await statfs(root);
  if (space.bavail * space.bsize < 800000000)
    return save({ status: "deferred_disk" });
  await prepareAppArmor(c, dir, wanted);
  const hash = createHash("sha256")
    .update(await digest(dir))
    .update(c.kind === "mobile" ? await mobilePolicy() : "")
    .digest("hex");
  let qualification = state.qualification;
  if (state.validatedVersion !== wanted || state.validatedHash !== hash) {
    try {
      qualification = await protocolProbe(binary, current.target);
      if (c.kind === "mobile") {
        await exec(c.node, [c.sandboxProbe], {
          env: {
            PATH: process.env.PATH,
            NORA_QUALIFY_CODEX_BIN: binary,
            NORA_SANDBOX_REPORT_FILE:
              "/var/lib/nora/codex-updates/sandbox.json",
          },
          timeout: 150000,
          maxBuffer: 1000000,
          cwd: c.qualificationDirectory,
        });
        qualification.sandbox = true;
      }
      await save({
        validatedVersion: wanted,
        validatedHash: hash,
        qualification,
      });
    } catch {
      await save({ status: "failed_validation", failedVersion: wanted });
      return;
    }
  }
  const candidate = { target: binary, version: wanted, hash },
    previous =
      ["switching", "uncertain", "pending_idle"].includes(state.status) &&
      state.previous
        ? state.previous
        : current;
  const pool = new Pool({
      connectionString: values.NORA_DATABASE_URL,
      max: 1,
      connectionTimeoutMillis: 5000,
    }),
    db = await pool.connect();
  pool.on("error", () => {});
  db.on("error", () => {});
  try {
    let baseline = [];
    const result = await activateUpdate(candidate, previous, {
      idle: (fn) =>
        inIdleWindow(c.kind, db, async (guard) => {
          baseline = (await health(c, values, false)).ids;
          return withPausedWorker(
            guard,
            {
              pause: async () => {
                await writeFile(marker, "1");
                return exec(
                  "/usr/bin/systemctl",
                  ["kill", "--kill-whom=main", "--signal=STOP", "nora-worker"],
                  { timeout: 10000 },
                );
              },
              resume: async () => {
                await exec(
                  "/usr/bin/systemctl",
                  ["kill", "--kill-whom=main", "--signal=CONT", "nora-worker"],
                  { timeout: 10000 },
                );
                await rm(marker, { force: true });
              },
            },
            fn,
          );
        }),
      record: save,
      point: async (v) => {
        const tmp = link + "." + randomUUID();
        await symlink(v.target, tmp);
        await rename(tmp, link);
      },
      restart: async () => {
        await exec(
          "/usr/bin/systemctl",
          [
            "restart",
            ...(c.kind === "classic"
              ? ["nora-codex-app-server"]
              : ["nora-engine-setup"]),
          ],
          { timeout: 90000, maxBuffer: 64000 },
        );
      },
      health: (_v, required) => health(c, values, required ? baseline : false),
    });
    await save({ ...result, candidate, previous });
    console.log(JSON.stringify({ kind: c.kind, ...result }));
  } finally {
    db.release();
    await pool.end();
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  main().catch(() => {
    console.error(JSON.stringify({ status: "maintenance_failed" }));
    process.exitCode = 1;
  });
