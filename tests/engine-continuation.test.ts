import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { CodexEngine } from "../server/modules/engines/codex/engine.js";
import type { Mission, EngineCheckpoint } from "../server/contracts/mission.js";
for (const mode of [
  "completed",
  "active",
  "active_poll",
  "legacy",
  "interrupted",
  "ack_lost",
  "foreign",
  "synthesis",
  "unreadable",
  "missing",
  "start_ack_lost",
] as const)
  test("Native continuation: " + mode, async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "nora-continue-")),
      trace = path.join(dir, "trace"),
      saved = path.join(dir, "saved"),
      file = path.join(dir, "native.cjs");
    const code = `#!/usr/bin/env node
const fs=require('node:fs'),rl=require('node:readline').createInterface({input:process.stdin}),mode=process.env.QA_MODE,trace=process.env.QA_TRACE,saved=process.env.QA_SAVED;
let reads=0;
const send=o=>process.stdout.write(JSON.stringify(o)+'\\n');
rl.on('line',line=>{const m=JSON.parse(line);if(!m.method||m.id===undefined)return;fs.appendFileSync(trace,JSON.stringify(m)+'\\n');
if(m.method==='thread/resume'||m.method==='thread/start')return send({id:m.id,result:{thread:{id:'thread'}}});
if(m.method==='mcpServerStatus/list')return send({id:m.id,result:{data:[]}});
if(m.method==='thread/turns/list'){
 if(mode==='unreadable')return send({id:m.id,error:{code:-32000,message:'History unavailable'}});
 if(mode==='missing')return send({id:m.id,result:{data:[],nextCursor:null}});
 const client=mode==='start_ack_lost'?fs.readFileSync(saved,'utf8'):'old-client';
 reads++;const status=mode==='active_poll'?(reads>1?'completed':'inProgress'):mode==='interrupted'?'interrupted':mode==='active'?'inProgress':'completed';
 send({id:m.id,result:{data:[{id:'old-turn',status,items:[{type:'userMessage',clientId:client},{type:'agentMessage',phase:'final',text:'Résultat existant'}]}],nextCursor:null}});
 if(mode==='active')setTimeout(()=>{send({method:'item/completed',params:{threadId:'thread',item:{type:'agentMessage',phase:'final',text:'Résultat existant'}}});send({method:'turn/completed',params:{threadId:'thread',turn:{id:'old-turn',status:'completed'}}});},25);
 return;
}
if(m.method==='turn/start'){
 if(mode==='start_ack_lost'){fs.writeFileSync(saved,m.params.clientUserMessageId);return process.exit(0);}
 send({id:m.id,result:{turn:{id:'new-turn'}}});setTimeout(()=>{send({method:'item/completed',params:{threadId:'thread',item:{type:'agentMessage',phase:'final',text:'Résultat continué'}}});send({method:'turn/completed',params:{threadId:'thread',turn:{id:'new-turn',status:'completed'}}});},15);return;
}
send({id:m.id,result:{}});
});`;
    await writeFile(file, code, { mode: 0o700 });
    const engine = new CodexEngine({
      command: file,
      env: {
        PATH: process.env.PATH,
        QA_MODE: mode,
        QA_TRACE: trace,
        QA_SAVED: saved,
      },
      timeoutMs: 1000,
      maxFrameBytes: 100000,
      instructions: "Stable",
      redact: (t) => t,
    });
    let checkpoint: EngineCheckpoint | null =
      mode === "start_ack_lost"
        ? null
        : {
            threadId: "thread",
            turnId: mode === "ack_lost" ? null : "old-turn",
            ...(mode === "legacy"
              ? {}
              : { missionId: mode === "foreign" ? "another" : "mission" }),
            phase: "work",
            clientMessageId: "old-client",
          };
    const invoke = (attempt: number) =>
      engine.execute({
        mission: {
          id: "mission",
          prompt: "Créer le projet",
          attempt,
          policy: "workspace-write",
          ...(mode === "synthesis" ? { delegationPhase: "ready" } : {}),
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
      if (mode === "unreadable" || mode === "missing")
        await assert.rejects(() => invoke(2));
      else if (mode === "start_ack_lost") {
        await assert.rejects(() => invoke(1), /CLOSED/);
        assert.equal(await invoke(2), "Résultat existant");
      } else
        assert.equal(
          await invoke(2),
          ["completed", "active", "active_poll", "ack_lost"].includes(mode)
            ? "Résultat existant"
            : "Résultat continué",
        );
      if (!["unreadable", "missing"].includes(mode)) {
        assert.equal(checkpoint?.missionId, "mission");
        assert.equal(
          checkpoint?.phase,
          mode === "synthesis" ? "synthesis" : "work",
        );
      }
      const calls = (await readFile(trace, "utf8"))
        .trim()
        .split("\n")
        .map((l) => JSON.parse(l));
      const starts = calls.filter((c) => c.method === "turn/start");
      assert.equal(
        starts.length,
        [
          "interrupted",
          "foreign",
          "legacy",
          "synthesis",
          "start_ack_lost",
        ].includes(mode)
          ? 1
          : 0,
      );
      if (mode === "interrupted" || mode === "legacy")
        assert.match(
          starts[0].params.input[0].text,
          /Reprends le travail interrompu/,
        );
      if (mode === "foreign" || mode === "synthesis" || mode === "legacy")
        assert.equal(
          calls.some((c) => c.method === "thread/turns/list"),
          false,
        );
      if (starts.length)
        assert.equal(typeof starts[0].params.clientUserMessageId, "string");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
