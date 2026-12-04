import type { ExecutionPolicy } from "../contracts/mission.js";
import type { AgentExecution } from "../contracts/team.js";
const rank: Record<ExecutionPolicy, number> = {
  "read-only": 0,
  "workspace-write": 1,
  yolo: 2,
};
export function agentExecution(
  parent: ExecutionPolicy,
  choice: AgentExecution = "inherit",
): ExecutionPolicy {
  if (choice === "inherit") return parent;
  if (!Object.hasOwn(rank, choice)) return "read-only";
  return rank[choice] < rank[parent] ? choice : parent;
}
