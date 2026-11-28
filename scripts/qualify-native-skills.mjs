// Native protocol proof in disposable HOME/CODEX_HOME; no credentials, model turns or user config.
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { CodexSetup } from "../dist/server/modules/engines/codex/setup.js";
import { LocalWorkspaces } from "../dist/server/modules/storage/workspaces.js";
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-native-skills-")),
  home = path.join(folder, "home"),
  workspaces = path.join(folder, "workspaces"),
  cwd = path.join(workspaces, "demo"),
  skill = path.join(home, "skills/quality-check/SKILL.md");
const report = {
  at: new Date().toISOString(),
  passed: false,
  isolatedHome: true,
  modelCalls: 0,
  checks: {},
};
const body =
  "---\nname: quality-check\ndescription: Verify a project result with concrete evidence.\n---\nInspect the result and report only observed facts.\n";
await mkdir(path.dirname(skill), { recursive: true });
await mkdir(cwd, { recursive: true });
await writeFile(skill, body);
await writeFile(
  path.join(home, "config.toml"),
  'approval_policy = "never"\nmodel_reasoning_effort = "low"\n',
);
const make = () =>
  new CodexSetup(
    {
      command: process.env.NORA_SKILLS_CODEX_BIN ?? "codex",
      cwd,
      env: {
        PATH: process.env.PATH,
        HOME: folder,
        CODEX_HOME: home,
        LANG: "C.UTF-8",
      },
      timeoutMs: 20000,
      maxFrameBytes: 8388608,
      profileFile: path.join(folder, "runtime.json"),
      idle: async () => true,
    },
    async () => {
      throw Error("No network provider request allowed");
    },
  );
let a = make(),
  b;
try {
  const service = a.skills(new LocalWorkspaces(workspaces), [home, workspaces]);
  const initial = await service.list("demo"),
    item = initial.items.find((s) => s.name === "quality-check");
  assert(item);
  assert.equal(item.enabled, true);
  const disabled = await service.set({
    workspace: "demo",
    id: item.id,
    enabled: false,
    revision: initial.revision,
  });
  assert.equal(disabled.items.find((s) => s.id === item.id)?.enabled, false);
  b = make();
  const other = b.skills(new LocalWorkspaces(workspaces), [home, workspaces]);
  const fresh = await other.list("demo");
  assert.equal(fresh.items.find((s) => s.id === item.id)?.enabled, false);
  const enabled = await other.set({
    workspace: "demo",
    id: item.id,
    enabled: true,
    revision: fresh.revision,
  });
  assert.equal(enabled.items.find((s) => s.id === item.id)?.enabled, true);
  const outOfBand = await service.list("demo");
  assert.equal(outOfBand.items.find((s) => s.id === item.id)?.enabled, true);
  assert.notEqual(outOfBand.revision, initial.revision);
  assert.equal(await readFile(skill, "utf8"), body);
  assert.match(
    await readFile(path.join(home, "config.toml"), "utf8"),
    /approval_policy\s*=\s*"never"/,
  );
  assert.match(
    await readFile(path.join(home, "config.toml"), "utf8"),
    /model_reasoning_effort\s*=\s*"low"/,
  );
  report.skillSha256 = createHash("sha256").update(body).digest("hex");
  report.checks = {
    nativeDiscovery: true,
    nativeDisableAndEnable: true,
    persistedAcrossAppServerProcesses: true,
    outOfBandChangeReloaded: true,
    standardSkillUnchanged: true,
    unrelatedSettingsPreserved: true,
    noGeneration: true,
  };
  report.passed = true;
} finally {
  await a.close();
  await b?.close();
  await rm(folder, { recursive: true, force: true });
  await mkdir("qualification/native", { recursive: true });
  await writeFile(
    "qualification/native/skills.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
