// Real Codex, isolated HOME, no turn/start and no generation.
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
  chmod,
  chown,
  stat,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { executionPermissions } from "../dist/server/modules/engines/codex/permissions.js";
import { randomUUID } from "node:crypto";
import { LocalProjectWorkspaces } from "../dist/server/modules/storage/project-workspaces.js";
import { LocalWorkspaces } from "../dist/server/modules/storage/workspaces.js";
import { CodexRpc } from "../dist/server/modules/engines/codex/rpc.js";
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-native-project-")),
  root = path.join(folder, "projects"),
  home = path.join(folder, "home");
const uid =
  process.getuid() === 0
    ? Number(process.env.NORA_CODEX_UID)
    : process.getuid();
const gid =
  process.getuid() === 0
    ? Number(process.env.NORA_CODEX_GID)
    : process.getgid();
assert(
  Number.isInteger(uid) && uid > 0 && Number.isInteger(gid) && gid > 0,
  "Non-root engine identity required",
);
await chmod(folder, 0o755);
await mkdir(root, { mode: 0o750 });
await chown(root, process.getuid(), gid);
await mkdir(home, { mode: 0o700 });
await chown(home, uid, gid);
const report = {
  at: new Date().toISOString(),
  passed: false,
  isolatedHome: true,
  modelCalls: 0,
  checks: {},
};
let rpc;
try {
  const service = new LocalProjectWorkspaces(root, gid, uid, uid),
    project = {
      id: randomUUID(),
      accountId: randomUUID(),
      name: "Native qualification",
      objective: "Keep this project isolated",
    };
  if (process.getuid() === 0) {
    const old = await new LocalProjectWorkspaces(root, gid).prepare(project);
    const test = spawnSync(
      process.execPath,
      ["-e", "require('fs').mkdirSync('.codex')"],
      { cwd: path.join(root, old.workspace), uid, gid },
    );
    assert.notEqual(
      test.status,
      0,
      "Old root-owned project must reproduce the denial",
    );
    report.checks.oldOwnershipReproducesFailure = true;
  }
  const first = await service.prepare(project),
    other = await service.prepare({ ...project, id: randomUUID() });
  const cwd = await new LocalWorkspaces(root).resolve(first.workspace),
    second = await new LocalWorkspaces(root).resolve(other.workspace);
  assert.equal((await stat(cwd)).uid, uid);
  assert.equal((await stat(path.join(cwd, "AGENTS.md"))).uid, uid);
  assert.equal(
    (await stat(path.join(cwd, ".nora-project.json"))).uid,
    process.getuid(),
  );
  const instructions = await readFile(path.join(cwd, "AGENTS.md"), "utf8");
  assert(instructions.includes(project.objective));
  await mkdir(path.join(cwd, ".agents/skills/context-check"), {
    recursive: true,
  });
  await writeFile(
    path.join(cwd, ".agents/skills/context-check/SKILL.md"),
    "---\nname: context-check\ndescription: Check the current project context.\n---\nUse this project only.\n",
  );
  rpc = new CodexRpc({
    command: process.env.NORA_CODEX_BIN ?? "codex",
    uid,
    gid,
    args: [
      "app-server",
      "--stdio",
      "-c",
      "features.multi_agent=false",
      ...executionPermissions(home, "workspace-write").args,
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
  await rpc.call("initialize", {
    clientInfo: { name: "nora_project_qualification", version: "0.1.0" },
    capabilities: { experimentalApi: true },
  });
  rpc.notify("initialized");
  const listed = await rpc.call("skills/list", {
    cwds: [cwd, second],
    forceReload: true,
  });
  assert(
    listed.data
      .find((e) => e.cwd === cwd)
      ?.skills.some((s) => s.name === "context-check"),
  );
  assert(
    !listed.data
      .find((e) => e.cwd === second)
      ?.skills.some((s) => s.name === "context-check"),
  );
  const started = await rpc.call("thread/start", {
    cwd,
    permissions: "nora_workspace",
    approvalPolicy: "never",
    ephemeral: true,
    excludeTurns: true,
  });
  assert.equal(started.thread.cwd, cwd);
  assert.equal(
    await readFile(path.join(cwd, "AGENTS.md"), "utf8"),
    instructions,
  );
  assert.equal((await service.prepare(project)).workspace, first.workspace);
  report.checks = {
    ...report.checks,
    engineOwnsProjectAndInstructions: true,
    authorityMarkerOwnerPreserved: true,
    workspaceWriteThread: true,
    realNativeThreadCwd: true,
    projectSkillDiscovery: true,
    otherProjectIsolated: true,
    portableAgentsPreserved: true,
    idempotentWorkspace: true,
    noGeneration: true,
  };
  report.passed = true;
} finally {
  await rpc?.close();
  await rm(folder, { recursive: true, force: true });
  await mkdir("qualification/native", { recursive: true });
  await writeFile(
    "qualification/native/project-workspaces.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
