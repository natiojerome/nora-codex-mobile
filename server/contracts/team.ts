import type { AgentRouting } from "./routing.js";
export const agentPortraits = [
  "lin",
  "atlas",
  "iris",
  "milo",
  "oscar",
  "lea",
  "sacha",
  "alma",
  "jules",
  "zoe",
  "adam",
] as const;
export type AgentPortrait = (typeof agentPortraits)[number];
export interface AgentGuide {
  mission: string;
  activation: string;
  exclusions: string;
  deliverables: string;
  validation: string;
  examples: string;
}
export interface AgentDefinition {
  name: string;
  role: string;
  avatar: AgentPortrait;
  guide: AgentGuide;
}
export type AgentExecution = "inherit" | import("./mission.js").ExecutionPolicy;
export interface AgentOverride {
  toolServices?: string[] | undefined;
  executionPolicy?: AgentExecution | undefined;
  enabled: boolean;
  personality: string;
  skills: string[];
  routing?: AgentRouting | undefined;
  definition?: AgentDefinition | undefined;
  deleted?: boolean | undefined;
}
export interface TeamSkillValue {
  description: string;
  instructions: string;
}
export type TeamOperation =
  | {
      type: "skill";
      skillName: string;
      expectedVersion: number;
      expectedFingerprint?: string | undefined;
      value: TeamSkillValue;
    }
  | {
      type: "create" | "update";
      agentId: string;
      expectedVersion: number;
      value: AgentOverride;
    }
  | { type: "delete" | "restore"; agentId: string; expectedVersion: number };
