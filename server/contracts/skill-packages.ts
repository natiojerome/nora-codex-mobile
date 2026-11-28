export interface SkillPackageInput {
  workspace: string;
  scope: "installation" | "project";
  files: { path: string; base64: string }[];
}
export interface SkillPackagePreview {
  name: string;
  description: string;
  markdown: string;
  scope: SkillPackageInput["scope"];
  digest: string;
  files: { path: string; bytes: number; sha256: string }[];
}
export interface SkillPackageResult {
  name: string;
  digest: string;
  installed: true;
}
export interface SkillPackages {
  preview(input: SkillPackageInput): Promise<SkillPackagePreview>;
  install(
    input: SkillPackageInput & { operationId: string; digest: string },
  ): Promise<SkillPackageResult>;
}
