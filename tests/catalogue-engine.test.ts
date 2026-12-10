import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { CodexEngine } from "../server/modules/engines/codex/engine.js";
import type { Mission } from "../server/contracts/mission.js";

test("The dynamic tool budget stops at64 without inviting retries or running a65th action", async () => {
  const folder = await mkdtemp(
    path.join(os.tmpdir(), "nora-catalogue-budget-"),
  );
  let calls = 0,
    budget = false;
  try {
    const peer = path.join(folder, "peer.cjs");
    await writeFile(
      peer,
      `#!/usr/bin/env node
const rl=require('node:readline').createInterface({input:process.stdin});let tool='',n=0;
const send=m=>process.stdout.write(JSON.stringify(m)+'\\n');
const next=()=>send({id:'call-'+(++n),method:'item/tool/call',params:{threadId:'thread',tool,arguments:{}}});
rl.on('line',line=>{const m=JSON.parse(line);if(typeof m.id==='string'&&m.id.startsWith('call-')&&m.result){next();return;}
if(!m.method||m.id===undefined)return;let result={};if(m.method==='thread/start'){tool=m.params.dynamicTools[0].name;result={thread:{id:'thread'}};}if(m.method==='mcpServerStatus/list')result={data:[]};if(m.method==='turn/start'){result={turn:{id:'turn'}};setImmediate(next);}send({id:m.id,result});});`,
      { mode: 0o700 },
    );
    const engine = new CodexEngine({
      command: peer,
      env: { PATH: process.env.PATH },
      timeoutMs: 3000,
      maxFrameBytes: 200000,
      instructions: "synthetic",
      redact: (s) => s,
      tools: [
        {
          name: "read",
          description: "read",
          readOnly: true,
          inputSchema: { type: "object" },
          call: async () => {
            calls++;
            return { ok: true };
          },
        },
      ],
    });
    const mission = {
      id: randomUUID(),
      sessionId: randomUUID(),
      attempt: 1,
      policy: "read-only",
      prompt: "synthetic",
    } as Mission;
    await assert.rejects(
      () =>
        engine.execute({
          mission,
          directory: folder,
          checkpoint: null,
          signal: new AbortController().signal,
          onCheckpoint: async () => {},
          onEvent: async (name) => {
            if (name === "engine.toolBudgetExceeded") budget = true;
          },
        }),
      { code: "UNSUPPORTED" },
    );
    assert.equal(calls, 64);
    assert(budget);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
