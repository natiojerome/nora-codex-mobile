export interface SkillItem {
  id: string;
  name: string;
  description: string;
  scope: "system" | "user" | "repo" | "admin" | "unknown";
  enabled: boolean;
}
export interface SkillCatalog {
  workspace: string;
  revision: string;
  items: SkillItem[];
  warnings: number;
  truncated: boolean;
}
export interface NativeSkills {
  list(workspace: string): Promise<SkillCatalog>;
  set(input: {
    workspace: string;
    id: string;
    enabled: boolean;
    revision: string;
  }): Promise<SkillCatalog>;
}
export type SkillErrorCode =
  | "INVALID"
  | "NOT_FOUND"
  | "CONFLICT"
  | "BUSY_RUNS"
  | "UNSUPPORTED"
  | "UNAVAILABLE"
  | "OUTCOME_UNKNOWN";
export class SkillFailure extends Error {
  constructor(readonly code: SkillErrorCode) {
    super(code);
  }
}
