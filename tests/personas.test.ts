import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  writeFile,
  readFile,
  rm,
  chmod,
  symlink,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { resolvePersona } from "../server/core/personas.js";
import { FilePersonas } from "../server/modules/personas/files.js";
import { Personas } from "../server/application/personas.js";
import { DomainError } from "../server/contracts/mission.js";
import type {
  PersonaContext,
  PersonaDocument,
} from "../server/contracts/personas.js";
const context: PersonaContext = {
  workspace: "one",
  sessionId: "10000000-0000-4000-8000-000000000001",
  project: true,
};
const custom = (
  name: string,
  instructions: string,
  preferences: PersonaDocument["preferences"] = {},
): PersonaDocument => ({ mode: "custom", name, instructions, preferences });
const empty: PersonaDocument = {
  mode: "inherit",
  name: "Nora",
  instructions: "",
  preferences: {},
};
test("Persona inheritance is field-specific; base/custom switch never changes permissions or the original base", () => {
  const layers = [
    {
      scope: "installation" as const,
      revision: "1",
      document: custom("Nora directe", "Use concrete facts.", {
        language: "fr",
        tone: "direct",
      }),
    },
    {
      scope: "project" as const,
      revision: "2",
      document: {
        ...empty,
        mode: "base" as const,
        preferences: { verbosity: "concise" as const },
      },
    },
    { scope: "conversation" as const, revision: "3", document: empty },
  ];
  const result = resolvePersona("UNCHANGED_BASE", layers);
  assert.equal(result.name, "Nora");
  assert.equal(result.source, "project");
  assert.deepEqual(result.preferences, {
    language: "fr",
    tone: "direct",
    verbosity: "concise",
  });
  assert(!result.instructions.includes("Use concrete facts."));
  assert(result.instructions.startsWith("UNCHANGED_BASE"));
  const child = resolvePersona("UNCHANGED_BASE", [
    ...layers.slice(0, 2),
    {
      ...layers[2]!,
      document: custom("Nora chaleureuse", "Give useful examples.", {
        tone: "warm",
      }),
    },
  ]);
  assert.equal(child.name, "Nora chaleureuse");
  assert.equal(child.preferences.language, "fr");
  assert(child.instructions.includes("Give useful examples."));
  assert(!child.instructions.includes("Use concrete facts."));
  assert.notEqual(child.revision, result.revision);
  assert.equal(resolvePersona("BASE", []).instructions, "BASE");
});
test("Markdown persona files are private, portable, CAS-protected and isolated by project/conversation", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-personas-")),
    root = path.join(folder, "personas"),
    base = path.join(folder, "base.md");
  await writeFile(base, "BASE");
  const repository = new FilePersonas(root, base);
  try {
    const initial = await repository.read(context);
    assert.equal(initial.length, 3);
    const global = initial[0]!;
    const writes = await Promise.allSettled([
      repository.write(
        context,
        "installation",
        global.revision,
        custom("A", "Use facts."),
      ),
      repository.write(
        context,
        "installation",
        global.revision,
        custom("B", "Use examples."),
      ),
    ]);
    assert.equal(writes.filter((w) => w.status === "fulfilled").length, 1);
    assert.equal(writes.filter((w) => w.status === "rejected").length, 1);
    const current = await repository.read(context);
    assert.notEqual(current[0]!.revision, global.revision);
    const bytes = await readFile(path.join(root, "installation.md"), "utf8");
    assert(bytes.startsWith("---\nversion: 1"));
    assert(bytes.includes("Use facts."));
    await repository.write(
      context,
      "project",
      current[1]!.revision,
      custom("Project", "Project-only style.", { language: "en" }),
    );
    await repository.write(
      context,
      "conversation",
      current[2]!.revision,
      custom("Thread", "Thread-only style."),
    );
    const reopened = new FilePersonas(root, base);
    assert.equal(
      resolvePersona(await reopened.base(), await reopened.read(context)).name,
      "Thread",
    );
    const other = {
      ...context,
      sessionId: "20000000-0000-4000-8000-000000000001",
    };
    assert.equal(
      resolvePersona(await reopened.base(), await reopened.read(other)).name,
      "Project",
    );
    assert.equal(
      resolvePersona(
        await reopened.base(),
        await reopened.read({ ...other, workspace: "two" }),
      ).name,
      "A",
    );
    await chmod(path.join(root, "installation.md"), 0o644);
    await assert.rejects(() => reopened.read(context), DomainError);
    await chmod(path.join(root, "installation.md"), 0o600);
    await rm(path.join(root, "installation.md"));
    await symlink(base, path.join(root, "installation.md"));
    await assert.rejects(() => reopened.read(context), DomainError);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
test("Persona service derives scopes from persisted sessions, not a caller workspace", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-persona-service-")),
    root = path.join(folder, "profiles"),
    base = path.join(folder, "base");
  await writeFile(base, "BASE");
  const files = new FilePersonas(root, base);
  const service = new Personas(files, {
    session: async (id) => {
      if (id === "missing") throw new DomainError("NOT_FOUND", "Missing");
      return {
        id,
        workspace: "demo",
        project: null,
        title: "A thread",
        engine: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    },
  });
  try {
    const current = await service.read();
    assert.equal(current.layers.length, 1);
    await assert.rejects(
      () =>
        service.write(
          undefined,
          "conversation",
          current.layers[0]!.revision,
          empty,
        ),
      DomainError,
    );
    const thread = await service.read(context.sessionId);
    assert.equal(thread.layers.length, 2);
    await assert.rejects(
      () =>
        service.write(
          context.sessionId,
          "project",
          current.layers[0]!.revision,
          empty,
        ),
      DomainError,
    );
    await assert.rejects(() => service.read("missing"), DomainError);
    assert(!JSON.stringify(current).includes("BASE"));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
import { CodexEngine } from "../server/modules/engines/codex/engine.js";
import type { Mission, EngineCheckpoint } from "../server/contracts/mission.js";
import { buildApi } from "../server/interfaces/http/api.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import type { Missions } from "../server/application/missions.js";

test("New persona instructions start a fresh native thread, preserve business history and never extend sandbox policy", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-persona-rpc-")),
    command = path.join(folder, "codex-fixture"),
    calls = path.join(folder, "calls.jsonl");
  await writeFile(
    command,
    `#!/usr/bin/env node
const fs=require('node:fs'),rl=require('node:readline').createInterface({input:process.stdin});const send=x=>process.stdout.write(JSON.stringify(x)+'\\n');
rl.on('line',line=>{const m=JSON.parse(line);if(m.id===undefined)return;fs.appendFileSync(process.env.NORA_CALLS,JSON.stringify(m)+'\\n');let result={};
if(['thread/start','thread/resume','thread/fork'].includes(m.method))result={thread:{id:'fixture-thread'}};
if(m.method==='mcpServerStatus/list')result={data:[]};
if(m.method==='turn/start'){result={turn:{id:'fixture-turn'}};setImmediate(()=>{send({method:'item/completed',params:{threadId:'fixture-thread',item:{type:'agentMessage',text:'qualified'}}});send({method:'turn/completed',params:{threadId:'fixture-thread',turn:{id:'fixture-turn',status:'completed'}}});});}send({id:m.id,result});});`,
    { mode: 0o700 },
  );
  let toolsEnabled = false;
  const engine = new CodexEngine(async (mission) => ({
    command,
    env: { PATH: process.env.PATH, NORA_CALLS: calls },
    timeoutMs: 2000,
    maxFrameBytes: 200000,
    instructions: mission.persona!.instructions,
    tools: toolsEnabled
      ? [
          {
            name: "nora_memory_get",
            description: "Read only",
            inputSchema: { type: "object" },
            call: async () => ({}),
          },
        ]
      : [],
    redact: (t) => t,
    recoverHistory: async () => ({
      exchanges: [{ user: "Earlier question", assistant: "Earlier answer" }],
      truncated: false,
    }),
  }));
  let checkpoint: EngineCheckpoint | null = null;
  const run = async (style: string) => {
    const persona = resolvePersona("BASE", [
      {
        scope: "conversation",
        revision: style,
        document: custom("Nora", style),
      },
    ]);
    return engine.execute({
      mission: { policy: "read-only", prompt: "Next", persona } as Mission,
      directory: folder,
      checkpoint,
      signal: new AbortController().signal,
      onCheckpoint: async (value) => {
        checkpoint = value;
      },
      onEvent: async () => {},
    });
  };
  try {
    assert.equal(await run("STYLE_A"), "qualified");
    assert.equal(await run("STYLE_B"), "qualified");
    assert.equal(await run("STYLE_B"), "qualified");
    checkpoint = {
      ...(checkpoint as EngineCheckpoint | null)!,
      recoveryPending: true,
    };
    assert.equal(await run("STYLE_B"), "qualified");
    const messages = (await readFile(calls, "utf8"))
      .trim()
      .split("\n")
      .map((s) => JSON.parse(s));
    const starts = messages.filter((m) => m.method === "thread/start"),
      resumes = messages.filter((m) => m.method === "thread/resume");
    assert.equal(starts.length, 3);
    assert.equal(resumes.length, 1);
    assert(starts[0].params.developerInstructions.includes("STYLE_A"));
    assert(starts[1].params.developerInstructions.includes("STYLE_B"));
    assert(!starts[1].params.developerInstructions.includes("STYLE_A"));
    assert(
      messages
        .filter((m) => m.method === "turn/start")
        .every(
          (m) =>
            m.params.sandboxPolicy.type === "readOnly" &&
            m.params.sandboxPolicy.networkAccess === false,
        ),
    );
    assert(
      JSON.stringify(
        messages.filter((m) => m.method === "turn/start")[1],
      ).includes("Earlier answer"),
    );
    assert((checkpoint as EngineCheckpoint | null)?.instructionsRevision);
    toolsEnabled = true;
    assert.equal(await run("STYLE_B"), "qualified");
    toolsEnabled = false;
    assert.equal(await run("STYLE_B"), "qualified");
    const all = (await readFile(calls, "utf8"))
      .trim()
      .split("\n")
      .map((s) => JSON.parse(s));
    const renewed = all.filter((m) => m.method === "thread/start");
    assert.equal(renewed.length, 5);
    assert.equal(renewed[3].params.dynamicTools[0].name, "nora_memory_get");
    assert.equal(renewed[4].params.dynamicTools, undefined);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("Personality API through owner-cookie gateway: scopes, strict fields, CAS and origin checks", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-persona-http-")),
    base = path.join(folder, "base");
  await writeFile(base, "BASE_PRIVATE");
  const files = new FilePersonas(path.join(folder, "profiles"), base),
    service = new Personas(files, {
      session: async () => {
        throw new DomainError("NOT_FOUND", "Missing");
      },
    });
  const token = "t".repeat(40),
    api = buildApi({} as Missions, {
      token,
      bodyBytes: 100000,
      pageSize: 10,
      health: async () => {},
      personas: service,
    });
  await api.listen({ host: "127.0.0.1", port: 0 });
  const auth = new BrowserAuth(path.join(folder, "auth"));
  await auth.init();
  const browser = buildBrowser({
      origin: "https://dev.natio.re",
      auth,
      apiToken: token,
      apiOrigin:
        "http://127.0.0.1:" + (api.server.address() as { port: number }).port,
    }),
    headers = {
      cookie: auth.cookie(await auth.issue()),
      origin: "https://dev.natio.re",
    };
  try {
    assert.equal(
      (await browser.inject({ url: "/ui/personas" })).statusCode,
      401,
    );
    const read = await browser.inject({ url: "/ui/personas", headers });
    assert.equal(read.statusCode, 200);
    assert(!read.body.includes("BASE_PRIVATE"));
    const payload = {
      scope: "installation",
      expectedRevision: read.json().layers[0].revision,
      document: custom("Nora directe", "Keep answers concrete.", {
        tone: "direct",
      }),
    };
    assert.equal(
      (
        await browser.inject({
          method: "POST",
          url: "/ui/personas",
          headers: { cookie: headers.cookie },
          payload,
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await browser.inject({
          method: "POST",
          url: "/ui/personas",
          headers,
          payload: { ...payload, workspace: "other" },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await browser.inject({
          method: "POST",
          url: "/ui/personas",
          headers,
          payload,
        })
      ).statusCode,
      200,
    );
    assert.equal(
      (
        await browser.inject({
          method: "POST",
          url: "/ui/personas",
          headers,
          payload,
        })
      ).statusCode,
      409,
    );
    assert.equal(
      (
        await browser.inject({
          url: "/ui/personas?sessionId=10000000-0000-4000-8000-000000000009",
          headers,
        })
      ).statusCode,
      404,
    );
  } finally {
    await browser.close();
    await api.close();
    await rm(folder, { recursive: true, force: true });
  }
});

test("Persona library preserves raw Markdown/comments and detects stale restore without touching conversation layers", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-persona-library-"));
  try {
    const root = path.join(folder, "personas"),
      base = path.join(folder, "base.md");
    await writeFile(base, "Base");
    const repository = new FilePersonas(root, base),
      context = { workspace: "demo", project: false };
    const raw =
      "---\nversion: 1\n# Commentaire conservé\nmode: custom\nname: Nora précise\npreferences: {}\n---\n\nInstructions exactes.\n\n<!-- détail portable -->\n";
    assert.deepEqual(await repository.portableRead(), []);
    const before = await repository.portableInspect(context, "installation");
    await repository.portableRestore(
      context,
      "installation",
      raw,
      before.fingerprint,
    );
    assert.equal((await repository.portableRead())[0]!.raw, raw);
    assert.equal(
      await readFile(path.join(root, "installation.md"), "utf8"),
      raw,
    );
    await repository.portableRestore(
      context,
      "installation",
      raw,
      before.fingerprint,
    );
    await assert.rejects(
      repository.portableRestore(
        context,
        "installation",
        raw + "Changement\n",
        before.fingerprint,
      ),
      (e) => e instanceof DomainError && e.code === "CONFLICT",
    );
    const now = await repository.portableInspect(context, "installation");
    await assert.rejects(
      repository.portableRestore(
        context,
        "installation",
        "INVALID",
        now.fingerprint,
      ),
    );
    assert.equal((await repository.portableRead())[0]!.raw, raw);
    const clean = new FilePersonas(path.join(folder, "clean"), base),
      empty = await clean.portableInspect(context, "installation");
    await clean.portableRestore(
      context,
      "installation",
      raw,
      empty.fingerprint,
    );
    assert.equal((await clean.portableRead())[0]!.raw, raw);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
