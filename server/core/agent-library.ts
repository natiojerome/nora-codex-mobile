import { resolveDevTeam, teamSkills } from "./dev-team-settings.js";
import { agentMarkdown } from "./agent-profile.js";
import { libraryCanonical, libraryHash } from "./library.js";
import type { AgentOverride } from "../contracts/team.js";
export interface PortableAgent {
  schema: "nora-agent/v1";
  agentId: string;
  custom: boolean;
  deleted: boolean;
  value: AgentOverride;
}
export function portableAgents(raw: unknown) {
  const overrides = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    AgentOverride
  >;
  return resolveDevTeam(overrides, true).map((agent) => {
    const value: AgentOverride = {
      enabled: overrides[agent.id]?.enabled ?? true,
      personality: agent.personality,
      skills: agent.selectedSkills,
      routing: agent.routing,
      executionPolicy: agent.executionPolicy,
      definition: {
        name: agent.name,
        role: agent.role,
        avatar: agent.avatar,
        guide: agent.guide,
      },
    };
    const document: PortableAgent = {
      schema: "nora-agent/v1",
      agentId: agent.id,
      custom: agent.custom,
      deleted: agent.deleted,
      value,
    };
    return {
      document,
      markdown: agentMarkdown(agent),
      fingerprint: libraryHash(libraryCanonical(document)),
    };
  });
}
export function portableTeamSkills() {
  return teamSkills.map((s) => ({
    name: s.name,
    markdown:
      "---\nname: " +
      s.name +
      "\ndescription: " +
      JSON.stringify(s.description) +
      "\n---\n\n" +
      s.instructions +
      "\n",
  }));
}
