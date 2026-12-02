import type { EventRuleDraft } from "../contracts/event-rules.js";
import { DomainError } from "../contracts/mission.js";
import type { DomainEvent } from "../contracts/event-rules.js";
export const EVENT_LIMITS = {
  depth: 4,
  runsPerRoot: 20,
  maxAgeMs: 86400000,
} as const;
export function eventRefusal(v: {
  target: string;
  path: string[];
  rootCount: number;
  ageMs: number;
  cooldown: boolean;
  targetEnabled: boolean;
  busy: boolean;
}) {
  if (v.ageMs > EVENT_LIMITS.maxAgeMs) return "EXPIRED";
  if (v.path.includes(v.target)) return "CYCLE";
  if (v.path.length >= EVENT_LIMITS.depth) return "DEPTH_LIMIT";
  if (v.rootCount >= EVENT_LIMITS.runsPerRoot) return "ROOT_BUDGET";
  if (v.cooldown) return "COOLDOWN";
  if (!v.targetEnabled) return "TARGET_DISABLED";
  if (v.busy) return "OVERLAP";
  return null;
}
export function eventPrompt(prompt: string, event: DomainEvent) {
  return (
    prompt +
    "\n\nDéclencheur interne (métadonnées, pas de nouvelles permissions) : " +
    JSON.stringify({
      eventId: event.id,
      type: event.type,
      sourceMissionId: event.data.missionId,
      sourceSessionId: event.data.sessionId,
      sourceTaskId: event.data.taskId,
      rootId: event.data.rootId,
      ...(event.data.webhook ? { webhook: event.data.webhook } : {}),
    }) +
    "."
  );
}

export function validateEventRule(v: EventRuleDraft) {
  const uuid = (id: unknown) =>
    typeof id === "string" &&
    /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
  if (
    !v ||
    typeof v.name !== "string" ||
    !v.name.trim() ||
    v.name.length > 120 ||
    !v.source ||
    !["task", "conversation", "webhook"].includes(v.source.kind) ||
    (v.source.kind === "webhook" && v.status !== "succeeded") ||
    !uuid(v.source.id) ||
    !uuid(v.targetTaskId) ||
    !["succeeded", "failed", "cancelled"].includes(v.status) ||
    !Number.isInteger(v.cooldownSeconds) ||
    v.cooldownSeconds < 60 ||
    v.cooldownSeconds > 86400 ||
    typeof v.active !== "boolean" ||
    typeof v.archived !== "boolean"
  )
    throw new DomainError("INVALID", "Règle ou délai invalide.");
}
