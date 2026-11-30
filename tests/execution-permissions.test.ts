import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { CodexEngine } from "../server/modules/engines/codex/engine.js";
import { executionPermissions } from "../server/modules/engines/codex/permissions.js";
import type { Mission } from "../server/contracts/mission.js";

test("YOLO permissions apply identically across providers and changing policy restores history in a new native thread", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-execution-")),
    command = path.join(folder, "codex"),
    calls = path.join(folder, "calls");
  const policy = executionPermissions(path.join(folder, "home"), "yolo");
  await writeFile(
    command,
    `#!${process.execPath}
const fs=require('node:fs'),rl=require('node:readline').createInterface({input:process.stdin}),send=x=>process.stdout.write(JSON.stringify(x)+'\\n');
rl.on('line',line=>{const m=JSON.parse(line);fs.appendFileSync(${JSON.stringify(calls)},line+'\\n');if(m.id===undefined)return;let result={};
if(m.method==='config/read')result=${JSON.stringify({ config: { default_permissions: policy.name, permissions: { [policy.name]: policy.definition }, shell_environment_policy: { inherit: "core" } } })};
if(m.method==='thread/start')result={thread:{id:'fresh-thread'}};
if(m.method==='mcpServerStatus/list')result={data:[]};
if(m.method==='turn/start'){result={turn:{id:'turn'}};setImmediate(()=>{send({method:'item/completed',params:{threadId:'fresh-thread',item:{type:'agentMessage',text:'done'}}});send({method:'turn/completed',params:{threadId:'fresh-thread',turn:{id:'turn',status:'completed'}}});});}
send({id:m.id,result});});`,
    { mode: 0o700 },
  );
  try {
    for (const provider of ["openai", "nora-openai-api", "openrouter"]) {
      const engine = new CodexEngine({
        command,
        env: { PATH: process.env.PATH },
        timeoutMs: 1000,
        maxFrameBytes: 100000,
        provider,
        model: "qa",
        instructions: "qa",
        protectedHome: path.join(folder, "home"),
        redact: (t) => t,
        recoverHistory: async () => ({
          exchanges: [{ user: "previous", assistant: "preserved" }],
          truncated: false,
        }),
      });
      const result = await engine.execute({
        mission: { policy: "yolo", prompt: "next" } as Mission,
        directory: folder,
        checkpoint: {
          threadId: "old",
          turnId: null,
          permissionProfile: "nora_read_only",
          provider,
        },
        signal: new AbortController().signal,
        onCheckpoint: async () => {},
        onEvent: async () => {},
      });
      assert.equal(result, "done");
    }
    const messages = (await readFile(calls, "utf8"))
      .trim()
      .split("\n")
      .map(
        (x) =>
          JSON.parse(x) as { method: string; params: Record<string, unknown> },
      );
    for (const m of messages.filter((x) => x.method === "initialize"))
      assert.equal(
        (m.params.capabilities as { experimentalApi: boolean }).experimentalApi,
        true,
      );
    const starts = messages.filter((x) => x.method === "thread/start");
    assert.equal(starts.length, 3);
    assert.equal(
      messages.some((x) => x.method === "thread/resume"),
      false,
    );
    assert.deepEqual(
      starts.map((x) => x.params.modelProvider),
      ["openai", "nora-openai-api", "openrouter"],
    );
    for (const m of messages.filter((x) =>
      ["thread/start", "turn/start"].includes(x.method),
    )) {
      assert.equal(m.params.permissions, "nora_yolo");
      assert.equal(m.params.approvalPolicy, "never");
    }
    for (const m of messages.filter((x) => x.method === "turn/start"))
      assert(JSON.stringify(m.params.input).includes("preserved"));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
