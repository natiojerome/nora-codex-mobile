import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { CodexEngine } from "../server/modules/engines/codex/engine.js";
import type { Mission } from "../server/contracts/mission.js";
for (const mode of ["cached", "missing", "invalid"] as const)
  test("Native archive and cache counters: " + mode, async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "nora-context-native-")),
      command = path.join(dir, "peer.cjs"),
      trace = path.join(dir, "trace");
    const cache =
      mode === "cached"
        ? { cachedInputTokens: 18000, cacheWriteInputTokens: 500 }
        : mode === "invalid"
          ? { cachedInputTokens: 90000, cacheWriteInputTokens: -1 }
          : {};
    await writeFile(
      command,
      `#!${process.execPath}
const fs=require('node:fs'),rl=require('node:readline').createInterface({input:process.stdin}),send=x=>process.stdout.write(JSON.stringify(x)+'\\n');
rl.on('line',line=>{const m=JSON.parse(line);fs.appendFileSync(${JSON.stringify(trace)},JSON.stringify(m)+'\\n');
if(m.id===100&&!m.method){send({method:'thread/tokenUsage/updated',params:{threadId:'thread',tokenUsage:{total:{totalTokens:20100},last:{totalTokens:20100,inputTokens:20000,outputTokens:100,...${JSON.stringify(cache)}},modelContextWindow:32768}}});send({method:'item/completed',params:{threadId:'thread',item:{type:'commandExecution',id:'cmd',aggregatedOutput:'native '+ 'n'.repeat(80000)}}});send({method:'item/completed',params:{threadId:'thread',item:{type:'agentMessage',text:'done'}}});send({method:'turn/completed',params:{threadId:'thread',turn:{id:'turn',status:'completed'}}});return;}
if(!m.method||m.id===undefined)return;let result={};if(m.method==='thread/start')result={thread:{id:'thread'}};if(m.method==='mcpServerStatus/list')result={data:[]};if(m.method==='turn/start'){result={turn:{id:'turn'}};setTimeout(()=>send({id:100,method:'item/tool/call',params:{threadId:'thread',tool:'long_output',arguments:{}}}),5);}send({id:m.id,result});});`,
      { mode: 0o700 },
    );
    const stored = new Map<string, string>(),
      events: { kind: string; data: Record<string, unknown> }[] = [];
    const engine = new CodexEngine({
      command,
      env: { PATH: process.env.PATH },
      timeoutMs: 1000,
      maxFrameBytes: 400000,
      instructions: "test",
      redact: (t) => t.replaceAll("credential-value", "[REDACTED]"),
      tools: [
        {
          name: "long_output",
          description: "test",
          inputSchema: { type: "object" },
          readOnly: true,
          call: async () => ({
            data: "x".repeat(150000) + "THE_END",
            private: "credential-value",
          }),
        },
      ],
      archiveToolResult: async (key, text) => {
        stored.set(key, text);
        return "artifact:test-" + key;
      },
    });
    try {
      assert.equal(
        await engine.execute({
          mission: {
            id: "mission",
            prompt: "read",
            policy: "read-only",
            attempt: 1,
          } as Mission,
          directory: dir,
          checkpoint: null,
          signal: AbortSignal.timeout(6000),
          onCheckpoint: async () => {},
          onEvent: async (kind, data) => {
            events.push({ kind, data });
          },
        }),
        "done",
      );
      assert.equal(stored.size, 2);
      assert([...stored.keys()].every((k) => k.includes(":work:thread:")));
      assert([...stored.values()].some((t) => t.includes("THE_END")));
      assert(
        [...stored.values()].every((t) => !t.includes("credential-value")),
      );
      const calls = (await readFile(trace, "utf8"))
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l));
      const reply = calls.find((c) => c.id === 100);
      assert.equal(reply.result.success, true);
      assert(JSON.stringify(reply).includes("archiveRef"));
      assert(!JSON.stringify(reply).includes("THE_END"));
      const usage = events.find((e) => e.kind === "engine.usage")!.data;
      assert.equal(usage.cachedInputTokens, mode === "cached" ? 18000 : null);
      assert.equal(usage.cacheWriteInputTokens, mode === "cached" ? 500 : null);
      assert.equal(usage.inputTokens, 20000);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
