import { DomainError, type MissionInput } from "../contracts/mission.js";
import type { EngineCapabilities } from "../contracts/ports.js";
export interface RuntimePolicy {
  maxAttempts: number;
  allowWorkspaceWrite: boolean;
}
export function validateMission(
  input: MissionInput,
  limits: RuntimePolicy,
  engine: EngineCapabilities,
): void {
  if (!input.prompt.trim())
    throw new DomainError("INVALID", "La demande est vide.");
  if (
    !Number.isSafeInteger(input.maxAttempts) ||
    input.maxAttempts < 1 ||
    input.maxAttempts > limits.maxAttempts
  )
    throw new DomainError(
      "INVALID",
      "Le nombre de tentatives dépasse la configuration de l’installation.",
    );
  validateExecutionPolicy(input.policy, limits, engine);
}
export function validateExecutionPolicy(
  policy: import("../contracts/mission.js").ExecutionPolicy,
  limits: RuntimePolicy,
  engine: EngineCapabilities,
): void {
  if (!engine.policies.includes(policy))
    throw new DomainError(
      "UNSUPPORTED",
      "Ce moteur ne prend pas en charge ce périmètre.",
    );
  if (policy !== "read-only" && !limits.allowWorkspaceWrite)
    throw new DomainError(
      "UNSUPPORTED",
      "L’écriture doit être activée dans la configuration de l’installation.",
    );
}
export function mayAutomaticallyReplay(
  input: Pick<MissionInput, "policy" | "maxAttempts">,
  attempt: number,
): boolean {
  return input.policy === "read-only" && attempt < input.maxAttempts;
}
