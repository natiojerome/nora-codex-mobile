import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { CodexRpc } from "../server/modules/engines/codex/rpc.js";
test("NDJSON transport handles split frames, server requests and bounded errors without leaking diagnostics", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-rpc-test-"));
  const file = path.join(dir, "fixture.cjs");
  await writeFile(
    file,
    `const readline=require('node:readline');const r=readline.createInterface({input:process.stdin});r.on('line',line=>{const m=JSON.parse(line);if(m.method==='echo'){const s=JSON.stringify({id:m.id,result:{ok:true}});process.stdout.write(s.slice(0,4));setTimeout(()=>process.stdout.write(s.slice(4)+'\\n'),5)}if(m.method==='request'){process.stdout.write(JSON.stringify({id:'server-request',method:'permission/ask',params:{}})+'\\n');process.stdout.write(JSON.stringify({id:m.id,result:{ok:true}})+'\\n')}if(m.method==='bad')process.stdout.write('not-json\\n');if(m.method==='huge')process.stdout.write('x'.repeat(1025));if(m.method==='error')process.stdout.write(JSON.stringify({id:m.id,error:{message:'private provider content'}})+'\\n')});`,
  );
  const make = () =>
    new CodexRpc({
      command: process.execPath,
      args: [file],
      env: { PATH: process.env.PATH },
      cwd: dir,
      timeoutMs: 1000,
      maxFrameBytes: 1024,
    });
  try {
    let rpc = make();
    try {
      assert.deepEqual(await rpc.call("echo", {}), { ok: true });
      let requested = false;
      rpc.onMessage((m) => {
        requested = m.id === "server-request";
        rpc.reply(m.id!, { denied: true });
      });
      await rpc.call("request", {});
      assert.equal(requested, true);
      await assert.rejects(
        () => rpc.call("error", {}),
        (e) => e instanceof Error && !e.message.includes("private provider"),
      );
      await assert.rejects(() => rpc.call("silent", {}), /TIMEOUT/);
    } finally {
      await rpc.close();
    }
    rpc = make();
    try {
      await assert.rejects(() => rpc.call("bad", {}), /PROTOCOL/);
    } finally {
      await rpc.close();
    }
    rpc = make();
    try {
      await assert.rejects(() => rpc.call("huge", {}), /PROTOCOL/);
    } finally {
      await rpc.close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
