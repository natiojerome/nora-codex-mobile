// Installed schema and native acceptance only; no model turn or user credentials.
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
  readdir,
} from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import { FilePersonas } from "../dist/server/modules/personas/files.js";
import { resolvePersona } from "../dist/server/core/personas.js";
import { CodexRpc } from "../dist/server/modules/engines/codex/rpc.js";
const folder = await mkdtemp(path.join(os.tmpdir(), "nora-native-persona-")),
  home = path.join(folder, "home"),
  cwd = path.join(folder, "workspace"),
  base = path.join(folder, "base.md"),
  schemas = path.join(folder, "schemas");
await mkdir(home, { mode: 0o700 });
await mkdir(cwd, { mode: 0o750 });
await writeFile(base, "Tu es Nora. Respecte les permissions du harness.");
const report = { passed: false, isolatedHome: true, modelCalls: 0, checks: {} };
let rpc;
try {
  await promisify(execFile)(
    "codex",
    ["app-server", "generate-json-schema", "--out", schemas],
    { maxBuffer: 1000000 },
  );
  const files = [];
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const f = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(f);
      else files.push(f);
    }
  }
  await walk(schemas);
  for (const name of [
    "ThreadStartParams",
    "ThreadResumeParams",
    "ThreadForkParams",
  ]) {
    const file = files.find((f) => path.basename(f) === name + ".json");
    assert(file, name + " schema is present");
    const schema = JSON.parse(await readFile(file, "utf8"));
    assert(
      schema.properties?.developerInstructions,
      name + " declares developerInstructions",
    );
  }
  const repository = new FilePersonas(path.join(folder, "personas"), base),
    context = { workspace: "demo", project: false };
  const initial = await repository.read(context);
  await repository.write(context, "installation", initial[0].revision, {
    mode: "custom",
    name: "Nora directe",
    instructions: "Répondre avec des faits observés.",
    preferences: { language: "fr", tone: "direct", verbosity: "concise" },
  });
  const snapshot = resolvePersona(
    await repository.base(),
    await repository.read(context),
  );
  assert(snapshot.instructions.includes("faits observés"));
  assert(snapshot.instructions.includes("niveau de détail concis"));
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
    clientInfo: { name: "nora_persona_qualification", version: "0.1.0" },
  });
  rpc.notify("initialized");
  const response = await rpc.call("thread/start", {
    cwd,
    ephemeral: true,
    sandbox: "read-only",
    approvalPolicy: "never",
    developerInstructions: snapshot.instructions,
  });
  assert(response.thread.id);
  assert.equal(response.thread.cwd, cwd);
  report.checks = {
    installedSchemaDeclaresInstructions: true,
    nativeAcceptsPersonaInstructions: true,
    privateMarkdownPersistence: true,
    typedPreferencesIncluded: true,
    noGeneration: true,
  };
  report.passed = true;
} finally {
  await rpc?.close();
  await rm(folder, { recursive: true, force: true });
  await mkdir("qualification/native", { recursive: true });
  await writeFile(
    "qualification/native/personas.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
