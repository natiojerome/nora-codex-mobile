import { state } from "./state.js";
import type { selection } from "./conversations.js";
export function sendSlot(session = state.session) {
  const base = "nora-pending-send";
  const legacy = sessionStorage.getItem(base);
  if (legacy)
    try {
      const p = JSON.parse(legacy);
      sessionStorage.setItem(
        base + ":" + (p.localSession ?? p.payload?.sessionId ?? ""),
        legacy,
      );
      sessionStorage.removeItem(base);
    } catch {}
  return base + ":" + (session ?? "");
}
export interface PendingSend {
  localSession?: string;
  key: string;
  draft: string;
  payload: {
    workspace: string;
    prompt: string;
    policy?: import("./execution.js").ExecutionPolicy;
    maxAttempts: number;
    sessionId?: string;
    engine?: NonNullable<ReturnType<typeof selection>>;
    displayPrompt?: string;
    attachmentIds?: string[];
  };
}
export function outstanding(): PendingSend | undefined {
  try {
    const p: unknown = JSON.parse(sessionStorage.getItem(sendSlot()) ?? "null");
    if (p && typeof p === "object" && "key" in p && "payload" in p) {
      const value = p as Partial<PendingSend>;
      if (
        typeof value.key === "string" &&
        /^[a-f0-9-]{36}$/i.test(value.key) &&
        typeof value.draft === "string" &&
        typeof value.payload?.workspace === "string" &&
        /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/.test(value.payload.workspace) &&
        (value.payload.policy === undefined ||
          ["read-only", "workspace-write", "yolo"].includes(
            value.payload.policy,
          )) &&
        Number.isInteger(value.payload.maxAttempts) &&
        value.payload.maxAttempts! >= 1 &&
        typeof value.payload.prompt === "string"
      )
        return value as PendingSend;
    }
  } catch {
    /* Corrupt local state is ignored. */
  }
  return undefined;
}
export function pendingSession() {
  const pending = outstanding();
  return pending?.localSession ?? pending?.payload.sessionId;
}
