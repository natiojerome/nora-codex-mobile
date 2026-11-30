import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { voicePermissions } from "../server/modules/engines/codex/voice-permissions.js";
import { CodexVoice } from "../server/modules/engines/codex/voice.js";
import { VoiceFailure } from "../server/contracts/voice.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildEngineSetup } from "../server/interfaces/http/engine-setup.js";
import type { EngineSetup } from "../server/contracts/engine-setup.js";
import { LocalNativeVoice } from "../server/modules/engine-setup/voice-client.js";
test("Native voice service: bounded RPC, same-operation retry, cancellation, private Unix and browser auth", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-native-voice-")),
    binary = path.join(folder, "codex");
  const permissions = voicePermissions(folder, folder);
  await writeFile(
    binary,
    `#!${process.execPath}
const rl=require('node:readline').createInterface({input:process.stdin});
const send=x=>process.stdout.write(JSON.stringify(x)+'\\n');
let thread=0, id;

rl.on('line',l=>{const m=JSON.parse(l);let result={};if(m.method==='config/read')result=${JSON.stringify({ config: { default_permissions: permissions.name, permissions: { [permissions.name]: permissions.definition }, shell_environment_policy: { inherit: "core" } } })};if(m.method==='account/read')result={account:{type:'chatgpt'}};if(m.method==='mcpServerStatus/list')result={data:[]};if(m.method==='thread/start'){id='qa-native-thread-'+(++thread);result={thread:{id}};}if(m.id!==undefined)send({id:m.id,result});if(m.method==='thread/unsubscribe')send({method:'thread/closed',params:{threadId:m.params.threadId}});if(m.method==='thread/realtime/start'){setTimeout(()=>send({method:'turn/started',params:{threadId:id,turn:{id:'qa-backing'}}}),10);send({method:'thread/realtime/started',params:{threadId:id,version:'v3',realtimeSessionId:'qa-native-voice'}});send({method:'thread/realtime/sdp',params:{threadId:id,sdp:'v=0 answer'}});}});
`,
    { mode: 0o700 },
  );
  let reservations = 0,
    releases = 0;
  const voice = new CodexVoice({
    command: binary,
    cwd: folder,
    env: { PATH: process.env.PATH, CODEX_HOME: folder },
    timeoutMs: 1000,
    maxFrameBytes: 65536,
    account: async () => ({ connected: true, busy: false, model: "qa" }),
    reserve: async () => {
      reservations++;
      let released = false;
      return {
        lost: new AbortController().signal,
        release: async () => {
          if (!released) {
            released = true;
            releases++;
          }
        },
      };
    },
  });
  try {
    const id = randomUUID();
    const first = voice.start(id, "v=0 offer");
    const replay = voice.start(id, "v=0 offer");
    assert.deepEqual(await first, { sdp: "v=0 answer" });
    assert.deepEqual(await replay, await first);
    assert.equal(reservations, 1);
    await new Promise((resolve) => setTimeout(resolve, 25));
    assert.equal(voice.active, true);
    await assert.rejects(
      () => voice.start(randomUUID(), "v=0 other"),
      (e) => e instanceof VoiceFailure && e.code === "VOICE_BUSY",
    );
    assert.equal(await voice.isActive(id), true);
    assert.equal(await voice.isActive(randomUUID()), false);
    await voice.stop(randomUUID());
    assert.equal(voice.active, true);
    await voice.stop(id);
    assert.equal(voice.active, false);
    assert.equal(releases, 1);
    const cancelled = randomUUID();
    await voice.stop(cancelled);
    await assert.rejects(() => voice.start(cancelled, "v=0 offer"));
    const engine: EngineSetup = {
      status: async () => ({
        required: false,
        ready: true,
        available: true,
        version: "qa",
        profile: null,
        providers: [],
        login: null,
      }),
      models: async () => [],
      login: async () => {},
      cancel: async () => {},
      key: async () => {},
      save: async () => {
        throw Error("unused");
      },
    };
    const app = buildEngineSetup(
        engine,
        undefined,
        undefined,
        undefined,
        voice,
      ),
      socket = path.join(folder, "control.sock");
    await app.listen({ path: socket });
    const client = new LocalNativeVoice(socket);
    assert.equal((await client.status()).available, true);
    const operation = randomUUID();
    assert.deepEqual(await client.start(operation, "v=0 offer"), {
      sdp: "v=0 answer",
    });
    assert.equal(await client.isActive(operation), true);
    await client.stop(operation);
    assert.equal(await client.isActive(operation), false);
    assert.equal(
      (
        await app.inject({
          url: "/voice/native/status",
          headers: { origin: "https://evil.test" },
        })
      ).statusCode,
      403,
    );
    const auth = new BrowserAuth(path.join(folder, "auth"));
    await auth.init();
    const token = await auth.issue();
    const browser = buildBrowser({
      origin: "https://nora.test",
      auth,
      apiOrigin: "http://127.0.0.1:1",
      apiToken: "synthetic-private-api",
      nativeVoice: client,
    });
    try {
      assert.equal(
        (await browser.inject({ url: "/ui/voice/native/status" })).statusCode,
        401,
      );
      const headers = {
        cookie: "__Host-nora-session=" + token,
        origin: "https://nora.test",
      };
      assert.equal(
        (await browser.inject({ url: "/ui/voice/native/status", headers }))
          .statusCode,
        200,
      );
      assert.equal(
        (
          await browser.inject({
            method: "POST",
            url: "/ui/voice/native/offer",
            headers: { ...headers, origin: "https://evil.test" },
            payload: { id: randomUUID(), sdp: "v=0 offer" },
          })
        ).statusCode,
        403,
      );
      assert.equal(
        (
          await browser.inject({
            method: "POST",
            url: "/ui/voice/native/offer",
            headers,
            payload: {
              id: randomUUID(),
              sdp: "https://evil.test",
              extra: true,
            },
          })
        ).statusCode,
        400,
      );
      const id = randomUUID();
      assert.equal(
        (
          await browser.inject({
            method: "POST",
            url: "/ui/voice/native/offer",
            headers,
            payload: { id, sdp: "v=0 offer" },
          })
        ).statusCode,
        200,
      );
      assert.equal(
        (
          await browser.inject({
            method: "POST",
            url: "/ui/voice/native/stop",
            headers,
            payload: { id },
          })
        ).statusCode,
        200,
      );
    } finally {
      await browser.close();
      await app.close();
    }
  } finally {
    await voice.close();
    await rm(folder, { recursive: true, force: true });
  }
});
test("Native voice service: cancellation during account lookup cannot leak a late lease", async () => {
  let resolve!: () => void,
    released = 0;
  const pending = new Promise<void>((r) => {
    resolve = r;
  });
  const voice = new CodexVoice({
    command: "must-not-run",
    cwd: "/tmp",
    env: {},
    timeoutMs: 100,
    maxFrameBytes: 100,
    account: async () => {
      await pending;
      return { connected: true, busy: false, model: "qa" };
    },
    reserve: async () => ({
      lost: new AbortController().signal,
      release: async () => {
        released++;
      },
    }),
  });
  const id = randomUUID(),
    start = voice.start(id, "v=0 offer");
  const stopped = voice.stop(id);
  resolve();
  await assert.rejects(start);
  await stopped;
  assert.equal(released, 1);
  assert.equal(voice.active, false);
});
