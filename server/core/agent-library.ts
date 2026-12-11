import { resolveDevTeam, resolveTeamSkills } from "./dev-team-settings.js";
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
export function portableTeamSkills(raw?: unknown) {
  return resolveTeamSkills(raw).map((s) => ({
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

// Account-library team skills use the exact portable SKILL.md export convention.
export function parsePortableTeamSkill(markdown: string) {
  const match =
    /^---\nname: ([a-z0-9]+(?:-[a-z0-9]+)*)\ndescription: ("[^\n]*")\n---\n\n([\s\S]*)\n$/.exec(
      markdown,
    );
  if (!match) throw Error("Invalid portable team skill");
  const description: unknown = JSON.parse(match[2]!);
  const instructions = match[3]!;
  if (
    typeof description !== "string" ||
    !description.trim() ||
    description.length > 1024 ||
    !instructions.trim() ||
    instructions.length > 60000 ||
    match[1]!.length > 64
  )
    throw Error("Invalid portable team skill");
  return { name: match[1]!, description, instructions };
}
