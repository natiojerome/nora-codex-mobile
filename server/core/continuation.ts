import type { EngineCheckpoint, Mission } from "../contracts/mission.js";
export const interruptionCodes = new Set([
  "ENGINE_FAILED",
  "TIMEOUT",
  "WORKER_STOPPED",
  "RATE_LIMITED",
  "PROVIDER_UNAVAILABLE",
  "LEASE_EXPIRED",
]);
export function mayContinue(
  mission: Pick<Mission, "id" | "policy" | "maxAttempts">,
  attempt: number,
  checkpoint: EngineCheckpoint | null,
) {
  return (
    attempt < mission.maxAttempts &&
    (mission.policy === "read-only" || checkpoint?.missionId === mission.id)
  );
}
export function hasUnknownExternalActions(
  events: { kind: string; data: Record<string, unknown> }[],
) {
  const pending = new Map<string, number>();
  for (const event of events) {
    if (event.kind === "engine.toolOutcomeUnknown") return true;
    const d = event.data;
    const external =
      d.externalEffects === true ||
      (d.externalEffects === undefined &&
        (d.name === "nora_tool_execute" || typeof d.connectionId === "string"));
    if (!external) continue;
    const key = String(
      d.callId ?? JSON.stringify([d.name, d.connectionId, d.tool]),
    );
    if (event.kind === "engine.toolStarted")
      pending.set(key, (pending.get(key) ?? 0) + 1);
    if (event.kind === "engine.toolCompleted")
      pending.set(key, Math.max(0, (pending.get(key) ?? 0) - 1));
  }
  return [...pending.values()].some((n) => n > 0);
}
