// Real native discovery, isolated HOME/workspaces; never turn/start or script execution.
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { CodexSetup } from "../dist/server/modules/engines/codex/setup.js";
import { LocalWorkspaces } from "../dist/server/modules/storage/workspaces.js";
import { LocalProjectWorkspaces } from "../dist/server/modules/storage/project-workspaces.js";
import { LocalSkillPackages } from "../dist/server/modules/skills/packages.js";
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-native-package-")),
  home = path.join(folder, "home"),
  root = path.join(folder, "workspaces");
await mkdir(home, { mode: 0o700 });
await mkdir(root, { mode: 0o750 });
await mkdir(path.join(root, "demo"), { mode: 0o750 });
const project = await new LocalProjectWorkspaces(root).prepare({
  id: randomUUID(),
  accountId: randomUUID(),
  name: "Native package check",
  objective: "Discover the correct skills",
});
const engine = new CodexSetup(
  {
    command: "codex",
    cwd: path.join(root, "demo"),
    env: {
      PATH: process.env.PATH,
      HOME: folder,
      CODEX_HOME: home,
      LANG: "C.UTF-8",
    },
    timeoutMs: 20000,
    maxFrameBytes: 8388608,
    profileFile: path.join(folder, "profile.json"),
    idle: async () => true,
  },
  async () => {
    throw Error("No provider calls allowed");
  },
);
const catalog = engine.skills(new LocalWorkspaces(root), [home, root]);
const packages = new LocalSkillPackages({
  home,
  state: path.join(folder, "receipts"),
  workspaces: new LocalWorkspaces(root),
  catalog,
  mutate: (work) => engine.skillMutation(work),
});
const report = { passed: false, isolatedHome: true, modelCalls: 0, checks: {} };
const entry = (name, description) =>
  "---\nname: " +
  JSON.stringify(name) +
  "\ndescription: " +
  JSON.stringify(description) +
  "\n---\n\nUse the observed project files.\n";
try {
  const markdown = entry("package-created", "Verify a created skill."),
    global = {
      workspace: "demo",
      scope: "installation",
      files: [
        { path: "SKILL.md", base64: Buffer.from(markdown).toString("base64") },
      ],
    };
  const preview = await packages.preview(global),
    request = { ...global, digest: preview.digest, operationId: randomUUID() };
  assert((await packages.install(request)).installed);
  assert((await packages.install(request)).installed);
  assert.equal(
    await readFile(path.join(home, "skills/package-created/SKILL.md"), "utf8"),
    markdown,
  );
  const imported = entry("package-imported", "Verify an imported skill."),
    projectInput = {
      workspace: project.workspace,
      scope: "project",
      files: [
        { path: "SKILL.md", base64: Buffer.from(imported).toString("base64") },
        {
          path: "references/guide.md",
          base64: Buffer.from("Keep the source bytes.\n").toString("base64"),
        },
      ],
    };
  const projectPreview = await packages.preview(projectInput);
  await packages.install({
    ...projectInput,
    digest: projectPreview.digest,
    operationId: randomUUID(),
  });
  const local = await catalog.list(project.workspace),
    personal = await catalog.list("demo");
  assert(local.items.some((s) => s.name === "package-created"));
  assert(local.items.some((s) => s.name === "package-imported"));
  assert(!personal.items.some((s) => s.name === "package-imported"));
  assert.equal(
    await readFile(
      path.join(
        root,
        project.workspace,
        ".agents/skills/package-imported/references/guide.md",
      ),
      "utf8",
    ),
    "Keep the source bytes.\n",
  );
  report.checks = {
    createdSkillDiscovered: true,
    importedSkillDiscovered: true,
    projectScopeIsolated: true,
    globalScopeVisibleInProject: true,
    bytesPreserved: true,
    idempotentReplay: true,
    noGeneration: true,
  };
  report.passed = true;
} finally {
  await engine.close();
  await rm(folder, { recursive: true, force: true });
  await mkdir("qualification/native", { recursive: true });
  await writeFile(
    "qualification/native/skill-packages.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
