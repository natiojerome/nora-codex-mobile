// Qualification uses a disposable, uncredentialed home. No model turn is submitted.
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  rm,
  chmod,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { CodexSetup } from "../dist/server/modules/engines/codex/setup.js";
import { LocalWorkspaces } from "../dist/server/modules/storage/workspaces.js";
import { LocalSkillArchive } from "../dist/server/modules/skills/archive.js";
// Match nora-engine-setup.service; the child must inherit its private umask.
const previousMask = process.umask(0o077);
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-native-library-")),
  home = path.join(folder, "home"),
  root = path.join(folder, "workspaces"),
  cwd = path.join(root, "demo"),
  state = path.join(folder, "receipts");
for (const dir of [home, root, cwd]) {
  await mkdir(dir);
  await chmod(dir, 0o750);
}
await writeFile(path.join(home, "config.toml"), 'approval_policy = "never"\n');
let idle = true,
  networkRequests = 0;
const engine = new CodexSetup(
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
    idle: async () => idle,
  },
  async () => {
    networkRequests++;
    throw Error("No provider request allowed");
  },
);
const workspaces = new LocalWorkspaces(root),
  skills = engine.skills(workspaces, [home, root]),
  archive = new LocalSkillArchive({
    home,
    state,
    workspaces,
    owned: async () => [],
    accountId: randomUUID(),
    catalog: skills,
    uid: process.getuid(),
    gid: process.getgid(),
    publish: (workspace, canonical, enabled, change) =>
      skills.restorePackage(workspace, canonical, enabled, change),
  }),
  report = { passed: false, isolatedHome: true, modelCalls: 0, checks: {} };
const file = (path, body) => ({
    path,
    base64: Buffer.from(body).toString("base64"),
  }),
  input = {
    placement: "installation",
    name: "portable-evidence",
    enabled: false,
    executablePaths: ["scripts/check.sh"],
    files: [
      file(
        "SKILL.md",
        "---\nname: portable-evidence\ndescription: Check portable restoration with evidence.\n---\n\nRead references/guide.md before reporting.\n",
      ),
      file("references/guide.md", "Raw guide: épreuve\n"),
      file("assets/value.bin", new Uint8Array([0, 255, 1])),
      file(
        "scripts/check.sh",
        "#!/bin/sh\necho NEVER_RUN > execution-marker\n",
      ),
    ],
  };
try {
  const preview = await archive.inspect(input);
  assert.equal(preview.action, "create");
  const operation = {
    ...input,
    operationId: randomUUID(),
    expectedFingerprint: preview.fingerprint,
  };
  idle = false;
  await assert.rejects(
    archive.restore(operation),
    (e) => e.code === "BUSY_RUNS",
  );
  idle = true;
  await archive.restore(operation);
  const original = await archive.export("installation:portable-evidence");
  assert.equal(original.enabled, false);
  assert.equal(original.files.length, 4);
  assert.deepEqual(original.executablePaths, ["scripts/check.sh"]);
  assert.equal((await archive.inspect(input)).action, "same");
  await archive.restore(operation);
  const changed = {
      ...input,
      enabled: true,
      files: input.files.map((f) =>
        f.path === "references/guide.md"
          ? file(f.path, "Changed exact bytes\n")
          : f,
      ),
    },
    replacement = await archive.inspect(changed);
  assert.equal(replacement.action, "conflict");
  await archive.restore({
    ...changed,
    operationId: randomUUID(),
    expectedFingerprint: replacement.fingerprint,
  });
  assert.equal(
    (await archive.export("installation:portable-evidence")).enabled,
    true,
  );
  assert.equal(
    await readFile(
      path.join(home, "skills/portable-evidence/references/guide.md"),
      "utf8",
    ),
    "Changed exact bytes\n",
  );
  await assert.rejects(readFile(path.join(cwd, "execution-marker")));
  await assert.rejects(readFile(path.join(home, "execution-marker")));
  assert.equal(networkRequests, 0);
  report.checks = {
    actualNativeDiscovery: true,
    cleanInstallRestore: true,
    disabledStatePersisted: true,
    binaryAndExecutableBits: true,
    explicitReplacement: true,
    idleAdmission: true,
    replayReconciled: true,
    noScriptsExecuted: true,
    noProviderRequest: true,
  };
  report.sha256 = createHash("sha256")
    .update(
      Buffer.from(
        original.files.find((f) => f.path === "SKILL.md").base64,
        "base64",
      ),
    )
    .digest("hex");
  report.passed = true;
} finally {
  await engine.close();
  await rm(folder, { recursive: true, force: true });
  report.temporaryHomeRemoved = true;
  process.umask(previousMask);
}
console.log(JSON.stringify(report));
