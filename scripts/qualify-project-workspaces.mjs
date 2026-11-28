// Real Codex, isolated HOME, no turn/start and no generation.
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { LocalProjectWorkspaces } from "../dist/server/modules/storage/project-workspaces.js";
import { LocalWorkspaces } from "../dist/server/modules/storage/workspaces.js";
import { CodexRpc } from "../dist/server/modules/engines/codex/rpc.js";
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-native-project-")),
  root = path.join(folder, "projects"),
  home = path.join(folder, "home");
await mkdir(root, { mode: 0o750 });
await mkdir(home, { mode: 0o700 });
const report = {
  at: new Date().toISOString(),
  passed: false,
  isolatedHome: true,
  modelCalls: 0,
  checks: {},
};
let rpc;
try {
  const service = new LocalProjectWorkspaces(root),
    project = {
      id: randomUUID(),
      accountId: randomUUID(),
      name: "Native qualification",
      objective: "Keep this project isolated",
    };
  const first = await service.prepare(project),
    other = await service.prepare({ ...project, id: randomUUID() });
  const cwd = await new LocalWorkspaces(root).resolve(first.workspace),
    second = await new LocalWorkspaces(root).resolve(other.workspace);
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
    command: "codex",
    args: ["app-server", "--stdio", "-c", "features.multi_agent=false"],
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
    sandbox: "read-only",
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
