import type { CodexRpc } from "./rpc.js";

export class NativeVoiceFailure extends Error {
  constructor(
    readonly code:
      "API_AUTH_REQUIRED" | "UNAVAILABLE" | "CANCELLED" | "TIMEOUT",
  ) {
    super(code);
  }
}
export interface NativeVoiceStart {
  threadId: string;
  version: "v1" | "v2" | "v3";
  outputModality: "audio" | "text";
  transport: { type: "websocket" } | { type: "webrtc"; sdp: string };
  clientManagedHandoffs: true;
  includeStartupContext: false;
  prompt: string;
}
type VoiceRpc = Pick<CodexRpc, "call" | "onMessage" | "onFailure">;

/** RPC acceptance is not readiness: Codex can emit an error after returning {}. */
export function startNativeVoice(
  rpc: VoiceRpc,
  input: NativeVoiceStart,
  signal: AbortSignal,
  timeoutMs = 15000,
): Promise<{ sessionId: string | null; version: string; sdp?: string }> {
  return new Promise((resolve, reject) => {
    let ready: { sessionId: string | null; version: string } | undefined;
    let sdp: string | undefined;
    let settled = false;
    let offMessage = () => {};
    let offFailure = () => {};
    const cleanup = () => {
      clearTimeout(timer);
      offMessage();
      offFailure();
      signal.removeEventListener("abort", cancelled);
    };
    const fail = (code: NativeVoiceFailure["code"]) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new NativeVoiceFailure(code));
    };
    const cancelled = () => fail("CANCELLED");
    const timer = setTimeout(() => fail("TIMEOUT"), timeoutMs);
    const complete = () => {
      if (!ready || settled || (input.transport.type === "webrtc" && !sdp))
        return;
      settled = true;
      cleanup();
      resolve({ ...ready, ...(sdp ? { sdp } : {}) });
    };
    offMessage = rpc.onMessage((message) => {
      const p = message.params as Record<string, unknown> | undefined;
      if (!p || p.threadId !== input.threadId) return;
      if (message.method === "thread/realtime/error") {
        fail(
          typeof p.message === "string" &&
            /requires API key auth/i.test(p.message)
            ? "API_AUTH_REQUIRED"
            : "UNAVAILABLE",
        );
      } else if (message.method === "thread/realtime/closed") {
        fail("UNAVAILABLE");
      } else if (message.method === "thread/realtime/started") {
        ready = {
          sessionId:
            typeof p.realtimeSessionId === "string"
              ? p.realtimeSessionId
              : null,
          version: typeof p.version === "string" ? p.version : input.version,
        };
        complete();
      } else if (
        message.method === "thread/realtime/sdp" &&
        typeof p.sdp === "string" &&
        p.sdp.length <= 65536
      ) {
        sdp = p.sdp;
        complete();
      }
    });
    offFailure = rpc.onFailure(() => fail("UNAVAILABLE"));
    signal.addEventListener("abort", cancelled, { once: true });
    if (signal.aborted) {
      cancelled();
      return;
    }
    void rpc
      .call("thread/realtime/start", input)
      .catch(() => fail("UNAVAILABLE"));
  });
}
