import type { Routing } from "./team-model.js";
export interface Guide {
  mission: string;
  activation: string;
  exclusions: string;
  deliverables: string;
  validation: string;
  examples: string;
}
export interface Skill {
  name: string;
  description: string;
  instructions: string;
}
export interface TeamMember {
  toolServices?: string[];
  id: string;
  name: string;
  role: string;
  avatar?: string;
  guide?: Guide;
  personality: string;
  enabled: boolean;
  skills: Skill[];
  selectedSkills?: string[];
  routing?: Routing;
  executionPolicy?: "inherit" | import("./execution.js").ExecutionPolicy;
  custom?: boolean;
  deleted?: boolean;
}
export interface TeamSettings {
  version: number;
  agents: TeamMember[];
  management?: boolean;
  availableSkills?: Skill[];
  archived?: TeamMember[];
}
export interface Draft {
  toolServices: string[];
  enabled: boolean;
  personality: string;
  skills: string[];
  routing: Routing;
  executionPolicy: "inherit" | import("./execution.js").ExecutionPolicy;
  name: string;
  role: string;
  avatar: string;
  guide: Guide;
}
export const guideLabels = {
  mission: "Mission",
  activation: "Quand intervenir",
  exclusions: "Quand passer la main",
  deliverables: "Livrable attendu",
  validation: "Critères de réussite",
  examples: "Exemples",
} as const;
export type Tab = "profile" | "mission" | "style" | "skills" | "execution";
export interface Operation {
  id: string;
  operation: {
    type: "create" | "update" | "delete" | "restore";
    agentId: string;
    expectedVersion: number;
    value?: unknown;
  };
}
export interface Editor {
  view?: boolean;
  id: string;
  owner: string;
  version: number;
  draft: Draft;
  busy: boolean;
  error: string;
  needsRead: boolean;
  latest: TeamMember | null;
  picking?: boolean;
  tab: Tab;
  intent: "create" | "update" | "delete" | "restore";
  legacy: boolean;
  pending: Operation | null;
}
export const blankGuide = (): Guide => ({
  mission: "",
  activation: "",
  exclusions: "",
  deliverables: "",
  validation: "",
  examples: "",
});
export const selected = (m: TeamMember) =>
  m.selectedSkills ?? m.skills.map((s) => s.name);
export const memberDraft = (m: TeamMember): Draft => ({
  enabled: m.enabled,
  personality: m.personality,
  skills: [...selected(m)],
  toolServices: [...(m.toolServices ?? [])],
  routing: m.routing ?? { mode: "inherit" },
  executionPolicy: m.executionPolicy ?? "inherit",
  name: m.name,
  role: m.role,
  avatar: m.avatar ?? m.id,
  guide: { ...blankGuide(), ...m.guide },
});
export function exportAgent(d: Draft) {
  return (
    "# " +
    d.name +
    " — " +
    d.role +
    "\n\n" +
    Object.entries(guideLabels)
      .map(([k, label]) => "## " + label + "\n\n" + d.guide[k as keyof Guide])
      .join("\n\n") +
    "\n\n## Personnalité\n\n" +
    d.personality +
    "\n\n## Skills\n\n" +
    d.skills.map((s) => "- " + s + " (SKILL.md)").join("\n") +
    "\n\n## Cadre\n\nLa coordinatrice reste l’unique interlocutrice. Les outils, modèles et permissions sont configurés séparément ; cette fiche n’accorde aucun droit.\n"
  );
}
export function payload(d: Editor) {
  return {
    enabled: d.draft.enabled,
    personality: d.draft.personality.trim(),
    skills: d.draft.skills,
    toolServices: d.draft.toolServices,
    routing: d.draft.routing,
    executionPolicy: d.draft.executionPolicy,
    ...(!d.legacy
      ? {
          definition: {
            name: d.draft.name.trim(),
            role: d.draft.role.trim(),
            avatar: d.draft.avatar,
            guide: Object.fromEntries(
              Object.entries(d.draft.guide).map(([k, v]) => [k, v.trim()]),
            ),
          },
        }
      : {}),
  };
}
