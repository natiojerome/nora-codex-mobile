import test from "node:test";
import assert from "node:assert/strict";
import {
  NativeVoiceFailure,
  startNativeVoice,
  type NativeVoiceStart,
} from "../server/modules/engines/codex/realtime.js";
import type { RpcMessage } from "../server/modules/engines/codex/rpc.js";
function fixture() {
  const listeners = new Set<(message: RpcMessage) => void>();
  const failures = new Set<(error: Error) => void>();
  let calls = 0;
  return {
    listeners,
    failures,
    calls: () => calls,
    emit: (method: string, params: unknown) =>
      listeners.forEach((fn) => fn({ method, params })),
    rpc: {
      async call<T>(): Promise<T> {
        calls++;
        return {} as T;
      },
      onMessage(fn: (message: RpcMessage) => void) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      onFailure(fn: (error: Error) => void) {
        failures.add(fn);
        return () => failures.delete(fn);
      },
    },
  };
}
const input: NativeVoiceStart = {
  threadId: "qa-thread",
  version: "v3",
  outputModality: "audio",
  transport: { type: "websocket" },
  clientManagedHandoffs: true,
  includeStartupContext: false,
  prompt: "QA",
};
test("Native voice: accepted RPC followed by auth rejection never means ready", async () => {
  const f = fixture();
  let ready = false;
  const pending = startNativeVoice(
    f.rpc,
    input,
    new AbortController().signal,
  ).then((value) => {
    ready = true;
    return value;
  });
  await Promise.resolve();
  assert.equal(ready, false);
  f.emit("thread/realtime/error", {
    threadId: "other",
    message: "requires API key auth",
  });
  assert.equal(f.listeners.size, 1);
  f.emit("thread/realtime/error", {
    threadId: input.threadId,
    message: "realtime conversation requires API key auth",
  });
  await assert.rejects(
    pending,
    (e) => e instanceof NativeVoiceFailure && e.code === "API_AUTH_REQUIRED",
  );
  assert.equal(ready, false);
  assert.equal(f.calls(), 1);
  assert.equal(f.listeners.size, 0);
  assert.equal(f.failures.size, 0);
});
test("Native voice: WebRTC waits for both started and SDP, cancellation and timeout clean listeners", async () => {
  const f = fixture(),
    controller = new AbortController();
  let ready = false;
  const pending = startNativeVoice(
    f.rpc,
    { ...input, transport: { type: "webrtc", sdp: "offer" } },
    controller.signal,
  ).then((value) => {
    ready = true;
    return value;
  });
  f.emit("thread/realtime/started", {
    threadId: input.threadId,
    realtimeSessionId: "voice-id",
    version: "v3",
  });
  await Promise.resolve();
  assert.equal(ready, false);
  f.emit("thread/realtime/sdp", { threadId: input.threadId, sdp: "answer" });
  assert.deepEqual(await pending, {
    sessionId: "voice-id",
    version: "v3",
    sdp: "answer",
  });
  assert.equal(f.listeners.size, 0);
  const aborted = new AbortController();
  aborted.abort();
  await assert.rejects(
    startNativeVoice(f.rpc, input, aborted.signal),
    (e) => e instanceof NativeVoiceFailure && e.code === "CANCELLED",
  );
  assert.equal(f.calls(), 1);
  await assert.rejects(
    startNativeVoice(f.rpc, input, controller.signal, 5),
    (e) => e instanceof NativeVoiceFailure && e.code === "TIMEOUT",
  );
  assert.equal(f.listeners.size, 0);
  assert.equal(f.failures.size, 0);
});
