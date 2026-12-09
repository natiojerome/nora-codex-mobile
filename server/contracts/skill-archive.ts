export interface SkillArchiveLocation {
  placement: "installation" | "personal" | "project";
  projectId?: string | undefined;
  name: string;
}
export interface SkillArchiveItem extends SkillArchiveLocation {
  key: string;
  enabled: boolean;
  fingerprint: string;
  executablePaths: string[];
}
export interface SkillArchiveContent extends SkillArchiveItem {
  files: { path: string; base64: string }[];
}
export interface SkillArchive {
  workspaces(): Promise<{ workspace: string; projectId: string }[]>;
  inventory(): Promise<SkillArchiveItem[]>;
  export(key: string): Promise<SkillArchiveContent>;
  inspect(
    input: SkillArchiveLocation & {
      enabled: boolean;
      executablePaths: string[];
      files: { path: string; base64: string }[];
    },
  ): Promise<{ fingerprint: string; action: "create" | "same" | "conflict" }>;
  restore(
    input: SkillArchiveLocation & {
      enabled: boolean;
      executablePaths: string[];
      files: { path: string; base64: string }[];
      operationId: string;
      expectedFingerprint: string;
    },
  ): Promise<{ key: string }>;
}
export interface SkillArchivePublication {
  rollback(): Promise<void>;
  commit(): Promise<void>;
}
