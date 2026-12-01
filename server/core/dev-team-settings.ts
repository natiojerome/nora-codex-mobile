import type { AgentRouting } from "../contracts/routing.js";
import { devTeam } from "./dev-team.js";
export interface AgentOverride {
  enabled: boolean;
  personality: string;
  skills: string[];
  routing?: AgentRouting | undefined;
}
export function resolveDevTeam(raw: unknown) {
  const overrides = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    AgentOverride
  >;
  return devTeam.map((agent) => {
    const custom = overrides[agent.id];
    const selectedSkills = custom?.skills ?? agent.skills.map((s) => s.name);
    return {
      ...agent,
      enabled: custom?.enabled ?? true,
      personality: custom?.personality ?? agent.personality,
      selectedSkills,
      routing: custom?.routing ?? { mode: "inherit" as const },
      skills: agent.skills.filter((s) => selectedSkills.includes(s.name)),
    };
  });
}
