// Opt-in full restore on a temporary PostgreSQL container and disposable Codex homes.
import { Pool } from "pg";
import {
  mkdtemp,
  mkdir,
  chmod,
  writeFile,
  readFile,
  rm,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  migrate,
  provisionRuntimeRole,
} from "../dist/server/modules/storage/postgres/migrate.js";
import { composeData } from "../dist/server/app/compose.js";
import { loadConfig } from "../dist/server/app/config.js";
import { buildApi } from "../dist/server/interfaces/http/api.js";
import { CodexSetup } from "../dist/server/modules/engines/codex/setup.js";
import { LocalProjectWorkspaces } from "../dist/server/modules/storage/project-workspaces.js";
import { LocalWorkspaces } from "../dist/server/modules/storage/workspaces.js";
import { LocalSkillArchive } from "../dist/server/modules/skills/archive.js";
import { NoraLibrarySources } from "../dist/server/modules/library/source.js";
import { McpLibraryRemote } from "../dist/server/modules/library/remote.js";
import { McpData } from "../dist/server/modules/mcp-connections/data/client.js";
import { FileLibraryState } from "../dist/server/modules/library/state.js";
import { AccountLibrary } from "../dist/server/application/library.js";
import { FilePersonas } from "../dist/server/modules/personas/files.js";
import { libraryCanonical, libraryHash } from "../dist/server/core/library.js";
const url = new URL(process.env.NORA_TEST_DATABASE_URL ?? "");
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.pathname, "/nora_test");
assert.equal(
  process.env.NORA_LIBRARY_RESTORE_FIXTURE,
  "/run/nora-library-restore/fixture.json",
);
const fixture = JSON.parse(
  await readFile(process.env.NORA_LIBRARY_RESTORE_FIXTURE, "utf8"),
);
assert.equal(fixture.version, 1);
const projectId = randomUUID();
const owner = fixture.a.id,
  admin = new Pool({ connectionString: url.href, max: 1 }),
  folder = await mkdtemp(path.join(os.tmpdir(), "nora-library-restoration-")),
  password = randomUUID(),
  databases = [],
  instances = [],
  previousMask = process.umask(0o077),
  report = {
    passed: false,
    sameRemoteAccount: true,
    twoIndependentDatabases: true,
    modelCalls: 0,
    checks: {},
  };
let providerRequests = 0;
async function instance(label) {
  const database =
    "qa_library_" + label + "_" + randomUUID().replaceAll("-", "");
  await admin.query('CREATE DATABASE "' + database + '"');
  databases.push(database);
  const dbUrl = new URL(url);
  dbUrl.pathname = "/" + database;
  const migrations = new Pool({ connectionString: dbUrl.href, max: 1 });
  try {
    await migrate(migrations);
    // The first account is bound as legacy by Nora web startup on a fresh install.
    await migrations.query(
      "INSERT INTO nora_runtime.profile_legacy(account_id) VALUES($1)",
      [owner],
    );
    await provisionRuntimeRole(migrations, password);
  } finally {
    await migrations.end();
  }
  dbUrl.username = "nora_app";
  dbUrl.password = password;
  const base = path.join(folder, label),
    home = path.join(base, "home"),
    workspaces = path.join(base, "workspaces"),
    cwd = path.join(workspaces, "demo"),
    personasRoot = path.join(base, "personas"),
    baseFile = path.join(base, "base.md");
  for (const dir of [base, home, workspaces, cwd]) {
    await mkdir(dir);
    await chmod(dir, 0o750);
  }
  await writeFile(baseFile, "Base fixture\n");
  await writeFile(
    path.join(home, "config.toml"),
    'approval_policy = "never"\n',
  );
  const config = loadConfig({
      NORA_DATABASE_URL: dbUrl.href,
      NORA_PERSONAS_ROOT: personasRoot,
      NORA_WORKSPACES_ROOT: workspaces,
      NORA_INSTRUCTIONS_FILE: baseFile,
    }),
    data = composeData(config),
    token = "synthetic-private-api-" + randomUUID(),
    api = buildApi(data.missions, {
      token,
      bodyBytes: 1048576,
      pageSize: 20,
      health: async () => undefined,
      profileScope: data.profiles,
      team: data.team,
      preferences: data.preferences,
      personas: data.personas,
      personaArchive: data.personaArchive,
    });
  const projects = new LocalProjectWorkspaces(workspaces);
  const project = await projects.prepare({
    id: projectId,
    accountId: owner,
    name: "Projet de qualification",
    objective: "Restaurer sa personnalité",
  });
  const engine = new CodexSetup(
      {
        command: process.env.NORA_SKILLS_CODEX_BIN ?? "codex",
        cwd,
        env: {
          PATH: process.env.PATH,
          HOME: base,
          CODEX_HOME: home,
          LANG: "C.UTF-8",
        },
        timeoutMs: 20000,
        maxFrameBytes: 8388608,
        profileFile: path.join(base, "runtime.json"),
        idle: async () => true,
      },
      async () => {
        providerRequests++;
        throw Error("No provider request allowed");
      },
    ),
    resolver = new LocalWorkspaces(workspaces),
    skills = engine.skills(resolver, [home, workspaces]),
    archive = new LocalSkillArchive({
      home,
      state: path.join(base, "skill-journal"),
      workspaces: resolver,
      owned: () => projects.owned(owner),
      accountId: owner,
      catalog: skills,
      uid: process.getuid(),
      gid: process.getgid(),
      publish: (workspace, canonical, enabled, change) =>
        skills.restorePackage(workspace, canonical, enabled, change),
    });
  const client = {
      call: async (endpoint, body) => {
        const response = await api.inject({
          method: body === undefined ? "GET" : "POST",
          url: endpoint,
          headers: {
            authorization: "Bearer " + token,
            "x-nora-profile": owner,
          },
          ...(body === undefined ? {} : { payload: body }),
        });
        assert.equal(
          response.statusCode,
          200,
          "Private API rejected " + endpoint,
        );
        return response.json();
      },
    },
    source = new NoraLibrarySources(archive, client),
    remote = new McpLibraryRemote(
      new McpData((service) =>
        service === "library"
          ? { url: "https://mcps.natio.re/library", token: fixture.a.token }
          : null,
      ),
      () => true,
    ),
    library = new AccountLibrary(
      new FileLibraryState(path.join(base, "outbox")),
      source,
      remote,
      "Disposable " + label,
    ),
    rawPersonas = new FilePersonas(personasRoot, baseFile);
  const close = async () => {
    await library.close();
    await engine.close();
    await api.close();
    await data.pool.end();
  };
  const result = {
    library,
    source,
    archive,
    client,
    rawPersonas,
    project,
    close,
    home,
    base,
  };
  instances.push(result);
  return result;
}
try {
  const source = await instance("source"),
    files = [
      {
        path: "SKILL.md",
        base64: Buffer.from(
          "---\nname: proof\ndescription: Check complete restoration.\n---\n\nRead references/guide.md before reporting.\n",
        ).toString("base64"),
      },
      {
        path: "references/guide.md",
        base64: Buffer.from("Guide exact : épreuve\n").toString("base64"),
      },
      {
        path: "assets/value.bin",
        base64: Buffer.from([0, 255, 1]).toString("base64"),
      },
      {
        path: "scripts/check.sh",
        base64: Buffer.from(
          "#!/bin/sh\necho NEVER_RUN > execution-marker\n",
        ).toString("base64"),
      },
    ],
    input = {
      placement: "installation",
      name: "proof",
      enabled: false,
      executablePaths: ["scripts/check.sh"],
      files,
    },
    initial = await source.archive.inspect(input);
  await source.archive.restore({
    ...input,
    operationId: randomUUID(),
    expectedFingerprint: initial.fingerprint,
  });
  const projectSkill = {
      placement: "project",
      projectId,
      name: "project-proof",
      enabled: true,
      executablePaths: [],
      files: [
        {
          path: "SKILL.md",
          base64: Buffer.from(
            "---\nname: project-proof\ndescription: Check owned project restoration.\n---\n\nKeep project context.\n",
          ).toString("base64"),
        },
      ],
    },
    projectBefore = await source.archive.inspect(projectSkill);
  await source.archive.restore({
    ...projectSkill,
    operationId: randomUUID(),
    expectedFingerprint: projectBefore.fingerprint,
  });
  const identity = {
    assistantName: "Nora restaurée",
    assistantAvatar: "drone",
  };
  await source.client.call("/v1/preferences/operations", {
    id: randomUUID(),
    operation: { type: "preferences", patch: identity },
  });
  const raw =
    "---\nversion: 1\n# Conserver ce commentaire\nmode: custom\nname: Nora précise\npreferences: {}\n---\n\nInstructions exactes de qualification.\n";
  await source.rawPersonas.portableRestore(
    { workspace: "demo", project: false },
    "installation",
    raw,
    libraryHash("null"),
  );
  await source.rawPersonas.portableRestore(
    { workspace: source.project.workspace, project: true },
    "project",
    raw + "\nPersonnalité du projet.\n",
    libraryHash("null"),
  );
  const team = await source.client.call("/v1/library/agents"),
    custom = {
      ...structuredClone(team.agents[0].document),
      agentId: "a-" + randomUUID(),
      custom: true,
      deleted: true,
      value: {
        ...structuredClone(team.agents[0].document.value),
        enabled: true,
        personality: "Personnalité complète de qualification",
        definition: {
          ...team.agents[0].document.value.definition,
          name: "Analyste de qualification",
        },
        executionPolicy: "inherit",
        skills: ["dev-architecture"],
      },
    };
  await source.client.call("/v1/library/agents/restore", {
    id: randomUUID(),
    expectedFingerprint: libraryHash("null"),
    document: custom,
  });
  const expected = await source.source.capture(),
    snapshot = await source.library.sync();
  assert(snapshot);
  await source.close();
  instances.splice(instances.indexOf(source), 1);
  const destination = await instance("destination");
  assert.equal((await destination.archive.inventory()).length, 0);
  const preview = await destination.library.preview(snapshot.id);
  assert(preview.items.every((i) => i.action !== "unavailable"));
  const restored = await destination.library.restore({
    id: randomUUID(),
    previewId: preview.id,
    selected: preview.items.map((i) => i.id),
    replacements: preview.items
      .filter((i) => i.action === "conflict")
      .map((i) => i.id),
  });
  assert.equal(
    restored.status,
    "completed",
    "Restoration failed: " + restored.error,
  );
  assert(restored.checkpointId);
  const actual = await destination.source.capture(),
    sort = (entries) =>
      entries.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  assert.equal(
    libraryCanonical(sort(actual)),
    libraryCanonical(sort(expected)),
  );
  const native = await destination.archive.export("installation:proof");
  assert.equal(native.enabled, false);
  assert.deepEqual(native.executablePaths, ["scripts/check.sh"]);
  assert.equal((await destination.rawPersonas.portableRead())[0].raw, raw);
  await assert.rejects(
    readFile(path.join(destination.home, "execution-marker")),
  );
  await destination.library.restore({
    id: restored.id,
    previewId: preview.id,
    selected: restored.selected,
    replacements: restored.replacements,
  });
  await destination.library.sync();
  assert.equal(providerRequests, 0);
  report.checks = {
    actualPublicMcp: true,
    actualNativeProtocol: true,
    cleanDatabaseAndHome: true,
    completeSourceEquality: true,
    archivedAgentMetadataAndAssociations: true,
    rawPersonaComments: true,
    ownedProjectPersonality: true,
    ownedProjectSkill: true,
    identity: true,
    binaryAndExecutableBits: true,
    disabledNativeSkill: true,
    checkpointAndIdempotentRestore: true,
    noScriptExecution: true,
    noProviderRequest: true,
  };
  report.passed = true;
} finally {
  for (const i of instances) await i.close();
  for (const name of databases)
    await admin.query('DROP DATABASE "' + name + '" WITH (FORCE)');
  await admin.end();
  await rm(folder, { recursive: true, force: true });
  process.umask(previousMask);
  report.temporaryHomesAndDatabasesRemoved = true;
}
console.log(JSON.stringify(report));
