import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { CodexVoice } from "../server/modules/engines/codex/voice.js";
import { voicePermissions } from "../server/modules/engines/codex/voice-permissions.js";

async function fixture(mode = "normal", idleMs = 10000) {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-warm-voice-"));
  const binary = path.join(folder, "codex"),
    log = path.join(folder, "calls");
  const policy = voicePermissions(folder, folder);
  await writeFile(
    binary,
    `#!${process.execPath}
const fs=require('node:fs'), rl=require('node:readline').createInterface({input:process.stdin});
const log=x=>fs.appendFileSync(${JSON.stringify(log)},JSON.stringify({pid:process.pid,...x})+'\\n');
const send=x=>process.stdout.write(JSON.stringify(x)+'\\n');
let count=0;log({method:'spawn'});
rl.on('line',l=>{
 const m=JSON.parse(l);log({method:m.method,params:m.params});let result={};
 if(m.method==='config/read')result=${JSON.stringify({ config: { default_permissions: policy.name, permissions: { [policy.name]: policy.definition }, shell_environment_policy: { inherit: "core" } } })};
 if(m.method==='account/read')result={account:{type:'chatgpt'}};
 if(m.method==='mcpServerStatus/list')result={data:[]};
 if(m.method==='thread/start')result={thread:{id:'thread-'+(++count)}};
 if(m.id!==undefined)send({id:m.id,result});
 if(m.method==='thread/realtime/start'){
   const p={threadId:m.params.threadId};
   if(${JSON.stringify(mode)}==='slow')return;
   send({method:'thread/realtime/started',params:{...p,version:'v3',realtimeSessionId:'qa'}});
   send({method:'thread/realtime/sdp',params:{...p,sdp:'v=0 answer'}});
   send({method:'turn/started',params:{...p,turn:{id:'backing'}}});
 }
 if(m.method==='thread/realtime/stop')send({method:'thread/realtime/closed',params:m.params});
 if(m.method==='turn/interrupt')send({method:'turn/completed',params:{threadId:m.params.threadId}});
 if(m.method==='thread/unsubscribe' && ${JSON.stringify(mode)}!=='no-close')setTimeout(()=>{
   log({method:'unloaded',threadId:m.params.threadId});
   send({method:'thread/closed',params:{threadId:m.params.threadId}});
   if(${JSON.stringify(mode)}==='crash-idle')setTimeout(()=>process.exit(1),20);
 },20);
});
`,
    { mode: 0o700 },
  );
  let reservations = 0,
    releases = 0,
    model = "qa-one",
    connected = true;
  let lease = new AbortController();
  const timings: { reused: boolean }[] = [];
  const voice = new CodexVoice({
    command: binary,
    cwd: folder,
    env: { PATH: process.env.PATH, CODEX_HOME: folder },
    timeoutMs: 1000,
    maxFrameBytes: 65536,
    idleMs,
    retirementMs: 75,
    timing: (data) => timings.push(data),
    account: async () => ({ connected, busy: false, model }),
    reserve: async () => {
      reservations++;
      lease = new AbortController();
      return {
        lost: lease.signal,
        release: async () => {
          releases++;
        },
      };
    },
  });
  return {
    voice,
    timings,
    setModel: (value: string) => {
      model = value;
    },
    disconnect: () => {
      connected = false;
    },
    lose: () => lease.abort(),
    counts: () => ({ reservations, releases }),
    calls: async () =>
      (await readFile(log, "utf8"))
        .trim()
        .split("\n")
        .map(
          (x) =>
            JSON.parse(x) as {
              method: string;
              pid: number;
              params?: { threadId?: string; model?: string; config?: unknown };
            },
        ),
    start: () => voice.start(randomUUID(), "v=0 offer"),
    capture: async () => {
      const id = randomUUID();
      await voice.start(id, "v=0 offer");
      await voice.stop(id);
    },
    close: async () => {
      await voice.close();
      await rm(folder, { recursive: true, force: true });
    },
  };
}

test("Warm voice: one process, fresh isolated threads/models, queue released only after unload", async () => {
  const f = await fixture();
  try {
    const first = randomUUID();
    await f.voice.start(first, "v=0 offer");
    const stopped = f.voice.stop(first);
    assert.equal(f.counts().releases, 0);
    await stopped;
    assert.equal(f.counts().releases, 1);
    assert.equal(f.voice.active, false);
    f.setModel("qa-two");
    const second = randomUUID();
    await f.voice.start(second, "v=0 offer");
    await f.voice.stop(first);
    assert.equal(await f.voice.isActive(second), true);
    await f.voice.stop(second);
    const calls = await f.calls();
    assert.equal(calls.filter((x) => x.method === "spawn").length, 1);
    assert.equal(calls.filter((x) => x.method === "initialize").length, 1);
    assert.deepEqual(
      calls
        .filter((x) => x.method === "thread/start")
        .map((x) => x.params?.model),
      ["qa-one", "qa-two"],
    );
    assert.deepEqual(
      calls
        .filter((x) => x.method === "thread/start")
        .map((x) => x.params?.config),
      [{ thread_unload_delay_secs: 0 }, { thread_unload_delay_secs: 0 }],
    );
    assert.deepEqual(
      calls
        .filter((x) => x.method === "thread/unsubscribe")
        .map((x) => x.params?.threadId),
      ["thread-1", "thread-2"],
    );
    assert.equal(calls.filter((x) => x.method === "turn/interrupt").length, 2);
    assert.equal(calls.filter((x) => x.method === "unloaded").length, 2);
    assert.deepEqual(
      f.timings.map((x) => x.reused),
      [false, true],
    );
    assert.deepEqual(f.counts(), { reservations: 2, releases: 2 });
    f.disconnect();
    await assert.rejects(f.start());
    assert.equal(f.counts().reservations, 2);
  } finally {
    await f.close();
  }
});

for (const [mode, idleMs] of [
  ["normal", 20],
  ["no-close", 10000],
  ["crash-idle", 10000],
] as const) {
  test(`Warm voice: ${mode} / TTL ${idleMs} recovers cold without leaking reservation`, async () => {
    const f = await fixture(mode, idleMs);
    try {
      await f.capture();
      await new Promise((r) => setTimeout(r, 65));
      await f.capture();
      assert.equal(
        (await f.calls()).filter((x) => x.method === "spawn").length,
        2,
      );
      assert.deepEqual(
        f.timings.map((x) => x.reused),
        [false, false],
      );
      assert.deepEqual(f.counts(), { reservations: 2, releases: 2 });
    } finally {
      await f.close();
    }
  });
}

test("Warm voice: invalidating credentials/skills destroys prepared process, close rejects further starts", async () => {
  const f = await fixture();
  try {
    await f.capture();
    await f.voice.cool();
    await f.capture();
    assert.equal(
      (await f.calls()).filter((x) => x.method === "spawn").length,
      2,
    );
    await f.voice.close();
    await assert.rejects(f.start());
  } finally {
    await f.close();
  }
});

test("Warm voice: lost SQL reservation destroys active process and next capture starts cold", async () => {
  const f = await fixture();
  try {
    await f.start();
    f.lose();
    for (let i = 0; i < 100 && f.voice.active; i++)
      await new Promise((r) => setTimeout(r, 10));
    assert.equal(f.voice.active, false);
    assert.equal(f.counts().releases, 1);
    await f.capture();
    assert.deepEqual(
      f.timings.map((x) => x.reused),
      [false, false],
    );
  } finally {
    await f.close();
  }
});

test("Warm voice: cancel pending native negotiation releases the slot without retry", async () => {
  const f = await fixture("slow");
  try {
    const id = randomUUID(),
      opening = f.voice.start(id, "v=0 offer");
    void opening.catch(() => {});
    for (let i = 0; i < 100; i++) {
      const calls = await f.calls().catch(() => []);
      if (calls.some((x) => x.method === "thread/realtime/start")) break;
      await new Promise((r) => setTimeout(r, 10));
    }
    await f.voice.stop(id);
    await assert.rejects(opening);
    assert.equal(f.voice.active, false);
    assert.equal(f.counts().releases, 1);
    assert.equal(
      (await f.calls()).filter((x) => x.method === "spawn").length,
      1,
    );
  } finally {
    await f.close();
  }
});

test("Warm voice: lease lost during retirement cannot leave a reused host", async () => {
  const f = await fixture();
  try {
    const id = randomUUID();
    await f.voice.start(id, "v=0 offer");
    const stop = f.voice.stop(id);
    f.lose();
    await stop;
    assert.equal(f.voice.active, false);
    assert.equal(f.counts().releases, 1);
    await f.capture();
    assert.deepEqual(
      f.timings.map((x) => x.reused),
      [false, false],
    );
  } finally {
    await f.close();
  }
});
