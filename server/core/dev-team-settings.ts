import { devTeam } from "./dev-team.js";
import type { AgentOverride } from "../contracts/team.js";
export type { AgentOverride } from "../contracts/team.js";
export const teamSkills = [
  ...new Map(devTeam.flatMap((a) => a.skills).map((s) => [s.name, s])).values(),
];
export function resolveDevTeam(raw: unknown, includeDeleted = false) {
  const overrides = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    AgentOverride
  >;
  const bases = [
    ...devTeam,
    ...Object.entries(overrides)
      .filter(
        ([id, o]) =>
          /^a-[a-f0-9-]{36}$/.test(id) &&
          o?.definition &&
          !devTeam.some((a) => a.id === id),
      )
      .map(([id, o]) => ({
        id,
        ...o.definition!,
        personality: o.personality,
        skills: teamSkills,
      })),
  ];
  return bases.flatMap((agent) => {
    const custom = overrides[agent.id],
      deleted = custom?.deleted === true;
    if (deleted && !includeDeleted) return [];
    const selectedSkills = custom?.skills ?? agent.skills.map((s) => s.name);
    return [
      {
        ...agent,
        ...custom?.definition,
        custom: !devTeam.some((a) => a.id === agent.id),
        deleted,
        enabled: !deleted && (custom?.enabled ?? true),
        personality: custom?.personality ?? agent.personality,
        selectedSkills,
        toolServices: [
          ...(custom?.toolServices ??
            ("toolServices" in agent
              ? (agent.toolServices as readonly string[])
              : [])),
        ],
        routing: custom?.routing ?? { mode: "inherit" as const },
        executionPolicy: custom?.executionPolicy ?? ("inherit" as const),
        skills: teamSkills.filter((s) => selectedSkills.includes(s.name)),
      },
    ];
  });
}
