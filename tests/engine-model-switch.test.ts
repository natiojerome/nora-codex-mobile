import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  CodexEngine,
  type CodexOptions,
} from "../server/modules/engines/codex/engine.js";
import type { Mission, EngineCheckpoint } from "../server/contracts/mission.js";
import { classifyProviderError } from "../server/core/routing.js";
for (const mode of ["provider", "model", "unchanged", "poisoned"] as const)
  test("Portable history on model switch: " + mode, async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "nora-model-switch-")),
      trace = path.join(dir, "trace"),
      flag = path.join(dir, "flag"),
      command = path.join(dir, "peer.cjs");
    await writeFile(
      command,
      `#!${process.execPath}
const fs=require('node:fs'),rl=require('node:readline').createInterface({input:process.stdin}),send=x=>process.stdout.write(JSON.stringify(x)+'\\n');
rl.on('line',line=>{const m=JSON.parse(line);if(!m.method||m.id===undefined)return;fs.appendFileSync(${JSON.stringify(trace)},JSON.stringify(m)+'\\n');let result={};
if(['thread/start','thread/resume','thread/fork'].includes(m.method))result={thread:{id:'thread'}};
if(m.method==='mcpServerStatus/list')result={data:[]};
if(m.method==='turn/start'){result={turn:{id:'turn'}};setTimeout(()=>{if(${JSON.stringify(mode)}==='poisoned'&&!fs.existsSync(${JSON.stringify(flag)})){fs.writeFileSync(${JSON.stringify(flag)},'1');send({method:'turn/completed',params:{threadId:'thread',turn:{id:'turn',status:'failed',error:{message:JSON.stringify({error:{code:400,metadata:{provider_error_code:'invalid_reasoning_replay'}}}),codexErrorInfo:'other'}}}});}else{send({method:'item/completed',params:{threadId:'thread',item:{type:'agentMessage',text:'done'}}});send({method:'turn/completed',params:{threadId:'thread',turn:{id:'turn',status:'completed'}}});}},5);}
send({id:m.id,result});});`,
      { mode: 0o700 },
    );
    const options = {
      command,
      env: { PATH: process.env.PATH },
      timeoutMs: 1000,
      maxFrameBytes: 100000,
      provider: "openrouter",
      model: "new-model",
      instructions: "same",
      redact: (t: string) => t,
      recoverHistory: async () => ({
        exchanges: [
          { user: "question conservée", assistant: "réponse visible" },
        ],
        truncated: false,
      }),
    };
    let checkpoint: EngineCheckpoint | null =
      mode === "poisoned"
        ? null
        : {
            threadId: "old",
            turnId: null,
            provider: mode === "provider" ? "openai" : "openrouter",
            model: mode === "unchanged" ? "new-model" : "old-model",
          };
    const run = (attempt: number) =>
      new CodexEngine(options).execute({
        mission: {
          id: "mission",
          prompt: "question suivante",
          policy: "read-only",
          attempt,
        } as Mission,
        directory: dir,
        checkpoint,
        signal: AbortSignal.timeout(3000),
        onCheckpoint: async (p) => {
          checkpoint = p;
        },
        onEvent: async () => {},
      });
    try {
      if (mode === "poisoned") {
        await assert.rejects(
          () => run(1),
          (e: any) => e.kind === "HISTORY_INCOMPATIBLE",
        );
        assert.equal(checkpoint?.recoveryPending, true);
      }
      assert.equal(await run(mode === "poisoned" ? 2 : 1), "done");
      const calls = (await readFile(trace, "utf8"))
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l));
      assert.equal(
        calls.some((c) => c.method === "thread/fork"),
        false,
      );
      assert.equal(
        calls.some((c) => c.method === "thread/resume"),
        mode === "unchanged",
      );
      const last = calls.filter((c) => c.method === "turn/start").at(-1);
      assert.equal(
        JSON.stringify(last.params.input).includes("réponse visible"),
        mode !== "unchanged",
      );
      const noHistory: CodexOptions = { ...options };
      delete noHistory.recoverHistory;
      if (mode === "model")
        await assert.rejects(
          () =>
            new CodexEngine(noHistory).execute({
              mission: { policy: "read-only" } as Mission,
              directory: dir,
              checkpoint: {
                threadId: "old",
                turnId: null,
                provider: "openrouter",
                model: "old-model",
              },
              signal: new AbortController().signal,
              onCheckpoint: async () => {},
              onEvent: async () => {},
            }),
          { code: "UNSUPPORTED" },
        );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
test("Provider structured error compatibility without trusting arbitrary prose", () => {
  assert.equal(
    classifyProviderError({
      codex_error_info: {
        response_too_many_failed_attempts: { http_status_code: 429 },
      },
    })?.kind,
    "RATE_LIMITED",
  );
  assert.equal(
    classifyProviderError({
      codexErrorInfo: {
        responseTooManyFailedAttempts: { httpStatusCode: 429 },
      },
    })?.kind,
    "RATE_LIMITED",
  );
  assert.equal(
    classifyProviderError({
      message: "text mentions 429 or invalid_reasoning_replay",
    }),
    null,
  );
  assert.equal(
    classifyProviderError({
      message: JSON.stringify({
        error: {
          metadata: { provider_error_code: "invalid_reasoning_replay" },
        },
      }),
    })?.kind,
    "HISTORY_INCOMPATIBLE",
  );
});
