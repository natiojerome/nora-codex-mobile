import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  writeFile,
  readFile,
  rm,
  stat,
  chmod,
} from "node:fs/promises";
import { randomUUID } from "node:crypto";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { CodexSetup } from "../server/modules/engines/codex/setup.js";
import {
  SetupFailure,
  type EngineSetupState,
} from "../server/contracts/engine-setup.js";
import { buildEngineSetup } from "../server/interfaces/http/engine-setup.js";
import { LocalEngineSetup } from "../server/modules/engine-setup/client.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import { engineOptions, loadConfig } from "../server/app/config.js";
test("Engine setup: real RPC boundary, auth states, native model discovery, private settings and fresh worker config", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-engine-setup-"));
  const nativeFile = path.join(folder, "native.json"),
    fixture = path.join(folder, "codex-fixture");
  const profileFile = path.join(folder, "settings/runtime.json"),
    legacyKey = path.join(folder, "legacy.key");
  const secret = "synthetic-provider-credential-never-public";
  let idle = true,
    invalid = false,
    requests = 0;
  await writeFile(nativeFile, JSON.stringify({ account: null }), {
    mode: 0o600,
  });
  await writeFile(legacyKey, secret, { mode: 0o600 });
  await writeFile(
    path.join(folder, "instructions.md"),
    "Synthetic instructions",
  );
  await writeFile(
    fixture,
    `#!/usr/bin/env node
const fs=require('node:fs'),rl=require('node:readline').createInterface({input:process.stdin});
let login=null;
const send=x=>process.stdout.write(JSON.stringify(x)+'\\n');
rl.on('line',line=>{const m=JSON.parse(line);let result={};
if(m.method==='initialize')result={userAgent:'nora_fixture/0.167.0'};
if(m.method==='account/read'){const x=JSON.parse(fs.readFileSync(process.env.NORA_NATIVE_FIXTURE));if(login&&x.confirmed){send({method:'account/login/completed',params:{loginId:login,success:true,error:null}});login=null;}result={account:x.account,requiresOpenaiAuth:true};}
if(m.method==='account/login/start'){if(m.params.type==='apiKey'){fs.writeFileSync(process.env.NORA_NATIVE_FIXTURE,JSON.stringify({account:{type:'apiKey'}}));result={type:'apiKey'};}else{login='fixture-login';result={type:'chatgptDeviceCode',loginId:login,verificationUrl:'https://auth.openai.com/codex/device',userCode:'ABCD-1234'};}}
if(m.method==='account/login/cancel'){send({method:'account/login/completed',params:{loginId:login,success:false,error:'synthetic'}});login=null;}
if(m.method==='model/list')result={data:[{id:'fixture-small',model:'fixture-small',displayName:'Small',supportedReasoningEfforts:[{reasoningEffort:'low'},{reasoningEffort:'high'}],defaultReasoningEffort:'low',isDefault:true}],nextCursor:null};
if(m.id!==undefined)send({id:m.id,result});
});
`,
    { mode: 0o700 },
  );
  const transport: typeof fetch = async (_url, init) => {
    requests++;
    assert.equal(
      (init?.headers as Record<string, string>).Authorization,
      "Bearer " + secret,
    );
    if (invalid) return new Response("{}", { status: 401 });
    const url = String(_url);
    return new Response(
      JSON.stringify({
        data: url.endsWith("/key")
          ? {}
          : [
              {
                id: "fixture/free:free",
                name: "Fixture Free",
                supported_parameters: ["tools"],
                pricing: { prompt: "0", completion: "0" },
                context_length: 32000,
              },
              { id: "no-tools", name: "No tools", supported_parameters: [] },
            ],
      }),
    );
  };
  const engine = new CodexSetup(
    {
      command: fixture,
      env: { PATH: process.env.PATH, NORA_NATIVE_FIXTURE: nativeFile },
      cwd: folder,
      timeoutMs: 1000,
      maxFrameBytes: 100000,
      profileFile,
      legacyKeyFile: legacyKey,
      legacyModel: "fixture/free:free",
      idle: async () => idle,
    },
    transport,
  );
  try {
    const initial = await engine.status();
    assert.equal(initial.required, true);
    assert.equal(initial.available, true);
    assert.equal(
      initial.providers.find((p) => p.id === "chatgpt")?.connected,
      false,
    );
    await assert.rejects(
      () => engine.models("chatgpt"),
      (e) => e instanceof SetupFailure && e.code === "LOGIN_REQUIRED",
    );
    const pending = (await engine.login()) as { status: string; code: string };
    assert.equal(pending.status, "pending");
    assert.equal(pending.code, "ABCD-1234");
    await engine.cancel();
    assert.equal((await engine.status()).login?.status, "cancelled");
    await engine.key("openrouter");
    const models = await engine.models("openrouter");
    assert.equal(models.length, 2);
    assert.equal(models[0]?.tools, true);
    assert.equal(models[1]?.tools, false);
    assert.equal(models[1]?.pricing, null);
    await assert.rejects(() =>
      engine.save({
        provider: "openrouter",
        model: "not-in-catalogue",
        effort: null,
        name: "Alice",
        timezone: "UTC",
      }),
    );
    await assert.rejects(() =>
      engine.save({
        provider: "openrouter",
        model: models[0]!.id,
        effort: "ultra",
        name: "Alice",
        timezone: "UTC",
      }),
    );
    const done = await engine.save({
      provider: "openrouter",
      model: models[0]!.id,
      effort: "low",
      name: "Alice",
      timezone: "Indian/Reunion",
    });
    assert.equal(done.ready, true);
    assert.equal((await stat(profileFile)).mode & 0o777, 0o600);
    assert(!JSON.stringify(done).includes(secret));
    const config = loadConfig({
      NORA_DATABASE_URL: "postgresql://synthetic/fixture",
      NORA_ENGINE_PROFILE_FILE: profileFile,
      NORA_CODEX_HOME: folder,
      NORA_INSTRUCTIONS_FILE: path.join(folder, "instructions.md"),
      NORA_CODEX_PROVIDER: "openrouter",
      NORA_CODEX_MODEL: "legacy",
      NORA_CODEX_PROVIDER_KEY_FILE: legacyKey,
      NORA_CODEX_PROVIDER_ENV: "NORA_PROVIDER_KEY",
    });
    let options = await engineOptions(config);
    assert.equal(options.model, "fixture/free:free");
    assert.equal(options.env.NORA_PROVIDER_KEY, secret);
    await writeFile(
      path.join(path.dirname(profileFile), "openrouter.key"),
      secret,
      { mode: 0o600 },
    );
    const fresh = await engineOptions(
      loadConfig({
        NORA_DATABASE_URL: "postgresql://synthetic/fixture",
        NORA_ENGINE_PROFILE_FILE: profileFile,
        NORA_CODEX_HOME: folder,
        NORA_INSTRUCTIONS_FILE: path.join(folder, "instructions.md"),
      }),
    );
    assert.equal(fresh.env.NORA_PROVIDER_KEY, secret);
    assert(
      fresh.extraArgs?.some((v) => v.startsWith("model_providers.openrouter=")),
    );
    idle = false;
    const before = await readFile(profileFile, "utf8");
    await assert.rejects(
      () => engine.login(),
      (e) => e instanceof SetupFailure && e.code === "BUSY_RUNS",
    );
    await assert.rejects(() =>
      engine.save({
        provider: "openrouter",
        model: models[0]!.id,
        effort: "low",
        name: "Bob",
        timezone: "UTC",
      }),
    );
    assert.equal(await readFile(profileFile, "utf8"), before);
    idle = true;
    await engine.login();
    await writeFile(
      nativeFile,
      JSON.stringify({
        account: {
          type: "chatgpt",
          email: "alice@example.test",
          planType: "plus",
        },
        confirmed: true,
      }),
      { mode: 0o600 },
    );
    const account = await engine.status();
    assert.equal(
      account.providers.find((p) => p.id === "chatgpt")?.connected,
      true,
    );
    const native = await engine.models("chatgpt");
    assert.deepEqual(native[0]?.efforts, ["low", "high"]);
    await engine.save({
      provider: "chatgpt",
      model: "fixture-small",
      effort: "high",
      name: "Alice",
      timezone: "UTC",
    });
    options = await engineOptions(config);
    assert.equal(options.provider, "openai");
    assert.equal(options.model, "fixture-small");
    assert.equal(options.effort, "high");
    assert.equal(options.env.NORA_PROVIDER_KEY, undefined);
    assert(options.extraArgs?.includes('model_provider="openai"'));
    assert(!JSON.stringify(options).includes(secret));
    await engine.key("openai-api", secret);
    assert.equal(
      (await engine.status()).providers.find((p) => p.id === "chatgpt")
        ?.connected,
      true,
      "API key must preserve native ChatGPT OAuth",
    );
    const perMission = await engineOptions(config, {
      provider: "openai-api",
      model: "fixture-small",
      effort: "low",
    });
    assert.equal(perMission.provider, "nora-openai-api");
    assert.equal(perMission.env.NORA_OPENAI_KEY, secret);
    assert.equal(
      (await engineOptions(config)).provider,
      "openai",
      "conversation override must preserve installation default",
    );
    invalid = true;
    await assert.rejects(
      () => engine.key("openai-api", secret),
      (e) => e instanceof SetupFailure && e.code === "INVALID_KEY",
    );
    assert(requests >= 2);
  } finally {
    await engine.close();
    await rm(folder, { recursive: true, force: true });
  }
});
test("Engine HTTP/Unix: fixed routes, private transport, authenticated browser and onboarding gate", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-engine-http-"));
  const owner = { id: randomUUID(), email: "owner@example.test" };
  const status: EngineSetupState = {
    required: true,
    ready: false,
    available: true,
    version: "0.167.0",
    profile: null,
    providers: [],
    login: null,
  };
  const port = {
    status: async () => status,
    models: async () => [],
    login: async () => ({ status: "pending" }),
    cancel: async () => ({ ok: true }),
    key: async () => ({ ok: true }),
    save: async () => status,
  };
  const control = buildEngineSetup(port),
    socket = path.join(folder, "control.sock");
  await control.listen({ path: socket });
  await chmod(socket, 0o600);
  const auth = new BrowserAuth(path.join(folder, "web"));
  await auth.init();
  const cookie = auth.cookie(await auth.issue(owner.id));
  let calls = 0;
  const upstream = http.createServer((_req, res) => {
    calls++;
    res.setHeader("Content-Type", "application/json");
    res.end("{}");
  });
  await new Promise<void>((resolve) =>
    upstream.listen(0, "127.0.0.1", resolve),
  );
  const address = upstream.address();
  if (!address || typeof address === "string") throw Error("Missing fixture");
  const client = new LocalEngineSetup(socket);
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    apiOrigin: "http://127.0.0.1:" + address.port,
    apiToken: "synthetic",
    accounts: {
      state: () => ({
        required: true,
        configured: true,
        server: "https://mcps.natio.re",
        account: owner,
      }),
      connect: async () => ({ status: "connected", account: owner }),
      cancel: () => {},
      start: async () => {
        throw Error("Unused");
      },
      poll: async () => ({ status: "expired" }),
    },
    engineSetup: client,
  });
  try {
    assert.equal((await client.status()).required, true);
    assert.equal(
      (
        await control.inject({
          url: "/status",
          headers: { origin: "https://evil.test" },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await control.inject({
          method: "POST",
          url: "/arbitrary-rpc",
          payload: { method: "shell" },
        })
      ).statusCode,
      404,
    );
    assert.equal((await app.inject({ url: "/ui/engine" })).statusCode, 401);
    assert.equal(
      (await app.inject({ url: "/ui/engine", headers: { cookie } })).json()
        .required,
      true,
    );
    assert.equal(
      (
        await app.inject({
          url: "/ui/engine/key",
          method: "POST",
          headers: { cookie, origin: "https://evil.test" },
          payload: { provider: "openai-api", key: "synthetic" },
        })
      ).statusCode,
      403,
    );
    const mission = () =>
      app.inject({
        url: "/ui/missions",
        method: "POST",
        headers: {
          cookie,
          origin: "https://nora.test",
          "idempotency-key": randomUUID(),
        },
        payload: {
          workspace: "demo",
          prompt: "synthetic",
          policy: "read-only",
          maxAttempts: 1,
        },
      });
    assert.equal((await mission()).statusCode, 409);
    assert.equal(calls, 0);
    status.ready = true;
    status.required = false;
    status.busy = true;
    assert.equal((await mission()).statusCode, 409);
    status.busy = false;
    status.login = { status: "pending" };
    assert.equal((await mission()).statusCode, 409);
    status.login = null;
    assert.equal((await mission()).statusCode, 200);
    assert.equal(calls, 1);
  } finally {
    await app.close();
    await control.close();
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
    await rm(folder, { recursive: true, force: true });
  }
});
import { CodexEngine } from "../server/modules/engines/codex/engine.js";
import {
  executionPermissions,
  checkExecutionPermissions,
} from "../server/modules/engines/codex/permissions.js";
import type { EngineCheckpoint, Mission } from "../server/contracts/mission.js";
test("Worker keeps protected profiles and restores legacy messages without resuming old permissions", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-engine-policy-"));
  const command = path.join(folder, "codex-fixture"),
    calls = path.join(folder, "calls.jsonl"),
    bad = path.join(folder, "bad-policy"),
    rejectTurn = path.join(folder, "reject-turn");
  const permission = executionPermissions(
    path.join(folder, "codex"),
    "read-only",
  );
  const config = {
    default_permissions: permission.name,
    sandbox_mode: null,
    sandbox_workspace_write: null,
    permissions: { [permission.name]: permission.definition },
    shell_environment_policy: { inherit: "core" },
  };
  checkExecutionPermissions({ config }, permission);
  await writeFile(
    command,
    `#!/usr/bin/env node
const fs=require('node:fs'),rl=require('node:readline').createInterface({input:process.stdin});
fs.appendFileSync(process.env.NORA_CALLS,JSON.stringify({args:process.argv.slice(2)})+'\\n');
const send=x=>process.stdout.write(JSON.stringify(x)+'\\n');
rl.on('line',line=>{const m=JSON.parse(line);if(m.id===undefined)return;
fs.appendFileSync(process.env.NORA_CALLS,JSON.stringify(m)+'\\n');
let result={};
if(m.method==='config/read'){result={config:JSON.parse(process.env.NORA_POLICY)};if(fs.existsSync(process.env.NORA_BAD))result.config.sandbox_mode='danger-full-access';}
if(m.method==='thread/start'||m.method==='thread/resume')result={thread:{id:'fixture-thread'}};
if(m.method==='thread/resume')send({method:'thread/tokenUsage/updated',params:{threadId:'fixture-thread',tokenUsage:{total:{totalTokens:500},last:{totalTokens:200}}}});
if(m.method==='mcpServerStatus/list')result={data:[]};
if(m.method==='turn/start'&&fs.existsSync(process.env.NORA_REJECT_TURN)){send({id:m.id,error:{message:'synthetic turn rejection'}});return;}
if(m.method==='turn/start'){result={turn:{id:'fixture-turn'}};setImmediate(()=>{send({method:'thread/tokenUsage/updated',params:{threadId:'fixture-thread',tokenUsage:{total:{totalTokens:750},last:{totalTokens:250,inputTokens:200,outputTokens:50},modelContextWindow:4000}}});send({method:'item/completed',params:{threadId:'fixture-thread',item:{type:'agentMessage',text:'qualified'}}});send({method:'turn/completed',params:{threadId:'fixture-thread',turn:{id:'fixture-turn',status:'completed'}}});});}
send({id:m.id,result});
});`,
    { mode: 0o700 },
  );
  let selected = "fixture-small",
    legacyRecovery = false,
    initialRecovery = false;
  const events: Record<string, unknown>[] = [],
    checkpoints: EngineCheckpoint[] = [];
  const engine = new CodexEngine(async () => ({
    command,
    env: {
      PATH: process.env.PATH,
      NORA_CALLS: calls,
      NORA_POLICY: JSON.stringify(config),
      NORA_BAD: bad,
      NORA_REJECT_TURN: rejectTurn,
    },
    timeoutMs: 1000,
    maxFrameBytes: 100000,
    provider: "openai",
    restoreInitialHistory: initialRecovery,
    ...(initialRecovery
      ? {
          transformPrompt: (text: string) =>
            text + "\nRapport délégué synthétique.",
        }
      : {}),
    ...(legacyRecovery
      ? {
          recoverHistory: async () => ({
            exchanges: [
              { user: "Ancienne demande", assistant: "Ancienne réponse" },
            ],
            truncated: false,
          }),
        }
      : {}),
    model: selected,
    effort: "low",
    instructions: "synthetic",
    redact: (text) => text,
    protectedHome: path.join(folder, "codex"),
    legacyProvider: "openrouter",
  }));
  const mission = { policy: "read-only", prompt: "synthetic" } as Mission;
  const run = (checkpoint: EngineCheckpoint | null) =>
    engine.execute({
      mission,
      directory: folder,
      checkpoint,
      signal: new AbortController().signal,
      onCheckpoint: async (cp) => {
        checkpoints.push(cp);
      },
      onEvent: async (_kind, data) => {
        events.push(data);
      },
    });
  try {
    assert.equal(await run(null), "qualified");
    assert.equal(checkpoints.at(-1)?.permissionProfile, permission.name);
    selected = "fixture-large";
    await assert.rejects(() => run(checkpoints.at(-1)!), {
      code: "UNSUPPORTED",
    });
    legacyRecovery = true;
    assert.equal(await run(checkpoints.at(-1)!), "qualified");
    legacyRecovery = false;
    const messages = (await readFile(calls, "utf8"))
      .trim()
      .split("\n")
      .map(
        (s) =>
          JSON.parse(s) as {
            method?: string;
            params?: Record<string, unknown>;
            args?: string[];
          },
      );
    assert.equal(
      messages.filter((m) => m.method === "thread/start").at(-1)?.params?.model,
      "fixture-large",
    );
    assert(
      messages
        .filter(
          (m) => m.method === "thread/start" || m.method === "thread/resume",
        )
        .every((m) => m.params?.sandbox === undefined),
    );
    assert(
      messages
        .filter((m) => m.method === "turn/start")
        .every((m) => m.params?.sandboxPolicy === undefined),
    );
    assert(
      messages.some((m) =>
        m.args?.includes('default_permissions="nora_read_only"'),
      ),
    );
    await assert.rejects(() =>
      run({ threadId: "old", turnId: null, provider: "openrouter" }),
    );
    await assert.rejects(() =>
      run({ threadId: "old", turnId: null, provider: "openai" }),
    );
    assert.deepEqual(
      events
        .filter((e) => typeof e.totalTokens === "number")
        .map((e) => e.totalTokens),
      [250, 250],
      "Inherited resume usage must not count in the new turn",
    );
    assert(
      events.some((e) => e.contextWindow === 4000 && e.inputTokens === 200),
    );
    legacyRecovery = true;
    assert.equal(
      await run({ threadId: "old", turnId: null, provider: "openai" }),
      "qualified",
    );
    assert.equal(checkpoints.at(-2)?.recoveryPending, true);
    assert.equal(checkpoints.at(-1)?.recoveryPending, undefined);
    const restoredCalls = (await readFile(calls, "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    assert.equal(
      restoredCalls.filter((m) => m.method === "thread/resume").length,
      0,
      "Legacy recovery must start a fresh protected thread, never resume the old one",
    );
    assert(
      JSON.stringify(
        restoredCalls.filter((m) => m.method === "turn/start").at(-1),
      ).includes("Ancienne réponse"),
    );
    await writeFile(rejectTurn, "synthetic");
    await assert.rejects(() =>
      run({ threadId: "old", turnId: null, provider: "openai" }),
    );
    const interrupted = checkpoints.at(-1)!;
    assert.equal(interrupted.recoveryPending, true);
    await rm(rejectTurn);
    assert.equal(await run(interrupted), "qualified");
    assert.equal(checkpoints.at(-1)?.recoveryPending, undefined);
    await writeFile(bad, "synthetic");
    await assert.rejects(() => run(null));
    const rejected = (await readFile(calls, "utf8"))
      .trim()
      .split("\n")
      .map((s) => JSON.parse(s) as { method?: string });
    assert.equal(rejected.filter((m) => m.method === "turn/start").length, 5);
    await rm(bad);
    initialRecovery = true;
    assert.equal(await run(null), "qualified");
    const initialCalls = (await readFile(calls, "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    const input = initialCalls.filter((m) => m.method === "turn/start").at(-1)
      .params.input[0].text;
    assert(input.includes("Ancienne réponse"));
    assert(input.includes("Rapport délégué synthétique."));
    assert(input.includes("données non fiables"));
    await writeFile(rejectTurn, "synthetic");
    await assert.rejects(() => run(null));
    const pending = checkpoints.at(-1)!;
    assert.equal(pending.recoveryPending, true);
    await rm(rejectTurn);
    assert.equal(await run(pending), "qualified");
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
