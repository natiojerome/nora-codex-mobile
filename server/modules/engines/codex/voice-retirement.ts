import type { CodexRpc } from "./rpc.js";

/** Do not release the shared queue while a native backing turn can still run. */
export async function retireVoiceThread(
  rpc: CodexRpc,
  threadId: string,
  turnId: () => string | undefined,
  timeoutMs = 5000,
) {
  let offMessage = () => {},
    offFailure = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const closed = new Promise<void>((resolve, reject) => {
    timer = setTimeout(
      () => reject(Error("Voice thread did not unload")),
      timeoutMs,
    );
    offMessage = rpc.onMessage((message) => {
      const p = message.params as { threadId?: string } | undefined;
      if (message.method === "thread/closed" && p?.threadId === threadId)
        resolve();
    });
    offFailure = rpc.onFailure(() => reject(Error("Voice process closed")));
  });
  void closed.catch(() => {});
  try {
    // All RPCs and the closure acknowledgment share one bounded deadline.
    await Promise.race([
      (async () => {
        await rpc.call("thread/realtime/stop", { threadId });
        const active = turnId();
        if (active)
          await rpc.call("turn/interrupt", { threadId, turnId: active });
        await rpc.call("thread/unsubscribe", { threadId });
        await closed;
      })(),
      closed.then(() => undefined),
    ]);
  } finally {
    clearTimeout(timer);
    offMessage();
    offFailure();
  }
}
