import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { CodexEngine } from "../server/modules/engines/codex/engine.js";
import type { Mission } from "../server/contracts/mission.js";
for (const mode of [
  "accepted",
  "refused",
  "early",
  "busy",
  "lost",
  "late_busy",
  "handoff_io",
] as const)
  test("Runtime handoff: " + mode, async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "nora-handoff-")),
      file = path.join(dir, "native.cjs"),
      trace = path.join(dir, "trace.jsonl");
    const code = `#!/usr/bin/env node
const fs=require('node:fs'),rl=require('node:readline').createInterface({input:process.stdin}),mode=process.env.QA_MODE,trace=process.env.QA_TRACE;
const log=s=>fs.appendFileSync(trace,JSON.stringify(s)+'\\n'),send=o=>process.stdout.write(JSON.stringify(o)+'\\n');
rl.on('line',line=>{const m=JSON.parse(line);if(m.id==='delegate-call') {const result=JSON.parse(m.result.contentItems[0].text);log('result:'+result.accepted);if(!result.accepted){send({method:'item/completed',params:{threadId:'thread',item:{type:'agentMessage',text:'Lot refusé : corriger la demande.'}}});send({method:'turn/completed',params:{threadId:'thread',turn:{id:'turn',status:'completed'}}});}else{send({id:'late-call',method:'item/tool/call',params:{threadId:'thread',tool:'late_write',arguments:{}}});if(mode==='busy')setTimeout(()=>{log('command-finished');send({method:'item/completed',params:{threadId:'thread',item:{id:'cmd',type:'commandExecution',exitCode:0}}});},30);}return;}
 if(m.id==='late-call'){log('late-denied:'+!m.result.success);return;}
 if(!m.method || m.id===undefined)return;
 if(m.method==='thread/start')return send({id:m.id,result:{thread:{id:'thread'}}});
 if(m.method==='mcpServerStatus/list')return send({id:m.id,result:{data:[]}});
 if(m.method==='turn/interrupt'){log('interrupt');if(mode==='lost')return process.exit(0);if(mode==='late_busy')send({method:'item/started',params:{threadId:'thread',item:{id:'cmd-late',type:'commandExecution'}}});send({id:m.id,result:{}});if(mode==='late_busy')setTimeout(()=>{log('late-command-finished');send({method:'item/completed',params:{threadId:'thread',item:{id:'cmd-late',type:'commandExecution',exitCode:0}}});},30);return;}
 if(m.method==='turn/start'){const respond=()=>send({id:m.id,result:{turn:{id:'turn'}}});if(mode==='early')setTimeout(respond,20);else respond();if(mode==='handoff_io'){send({method:'item/started',params:{threadId:'thread',item:{id:'io',type:'commandExecution'}}});setTimeout(()=>{log('io-finished');send({method:'item/completed',params:{threadId:'thread',item:{id:'io',type:'commandExecution',exitCode:0}}});},20);}if(mode==='busy')send({method:'item/started',params:{threadId:'thread',item:{id:'cmd',type:'commandExecution'}}});send({id:'delegate-call',method:'item/tool/call',params:{threadId:'thread',tool:'delegate',arguments:{}}});return;}
 send({id:m.id,result:{}});
});`;
    await writeFile(file, code, { mode: 0o700 });
    let lateCalls = 0;
    const events: string[] = [];
    const engine = new CodexEngine({
      command: file,
      env: { PATH: process.env.PATH, QA_MODE: mode, QA_TRACE: trace },
      timeoutMs: 1000,
      maxFrameBytes: 100000,
      instructions: "Test",
      redact: (s) => s,
      tools: [
        {
          name: "delegate",
          description: "Plan",
          inputSchema: { type: "object" },
          handoff: (r) => r.accepted === true,
          call: async () => ({ accepted: mode !== "refused" }),
        },
        {
          name: "late_write",
          description: "Must not execute",
          inputSchema: { type: "object" },
          call: async () => {
            lateCalls++;
            return {};
          },
        },
      ],
    });
    try {
      const execute = () =>
        engine.execute({
          mission: {
            id: "fixture",
            prompt: "Delegate",
            policy: "workspace-write",
            attempt: 1,
          } as Mission,
          directory: dir,
          checkpoint: null,
          signal: AbortSignal.timeout(5000),
          onCheckpoint: async () => {},
          onEvent: async (k) => {
            events.push(k);
            if (mode === "handoff_io" && k === "engine.handoffRequested")
              await new Promise((resolve) => setTimeout(resolve, 75));
          },
        });
      if (mode === "lost") {
        await assert.rejects(execute, /CLOSED/);
        assert.equal(lateCalls, 0);
        return;
      }
      const result = await execute();
      const log = (await readFile(trace, "utf8"))
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
      if (mode === "refused") {
        assert.match(result, /Lot refusé/);
        assert(!log.includes("interrupt"));
        assert(!events.includes("engine.handoffRequested"));
      } else {
        assert.equal(result, "Travail confié aux spécialistes.");
        assert(log.includes("interrupt"));
        assert(events.includes("engine.handoffRequested"));
        if (mode === "handoff_io") {
          assert(log.includes("result:true"));
          assert(log.indexOf("result:true") < log.indexOf("interrupt"));
        }
        if (mode === "late_busy") assert(log.includes("late-command-finished"));
        if (mode === "busy")
          assert(log.indexOf("command-finished") < log.indexOf("interrupt"));
      }
      assert.equal(lateCalls, 0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
