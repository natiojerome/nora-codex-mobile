import type {
  SkillPackages,
  SkillPackageInput,
  SkillPackagePreview,
  SkillPackageResult,
} from "../../contracts/skill-packages.js";
import { callControl, ControlFailure } from "./socket.js";
import {
  SkillFailure,
  type NativeSkills,
  type SkillCatalog,
  type SkillContent,
  type SkillErrorCode,
} from "../../contracts/skills.js";
const codes = new Set([
  "PACKAGE_INVALID",
  "ALREADY_EXISTS",
  "INVALID",
  "NOT_FOUND",
  "CONFLICT",
  "BUSY_RUNS",
  "UNSUPPORTED",
  "UNAVAILABLE",
  "OUTCOME_UNKNOWN",
]);
export class LocalSkills implements NativeSkills, SkillPackages {
  constructor(
    private readonly socket = "/run/nora-engine-setup/control.sock",
    private readonly profile: () => string | undefined = () => undefined,
  ) {}
  private async call<T>(path: string, body?: unknown): Promise<T> {
    try {
      return await callControl<T>(this.socket, path, body, this.profile());
    } catch (error) {
      throw new SkillFailure(
        error instanceof ControlFailure && codes.has(error.code)
          ? (error.code as SkillErrorCode)
          : "UNAVAILABLE",
        error instanceof ControlFailure ? error.issues : [],
      );
    }
  }
  preview(input: SkillPackageInput) {
    return this.call<SkillPackagePreview>("/skills/packages/preview", input);
  }
  install(input: SkillPackageInput & { operationId: string; digest: string }) {
    return this.call<SkillPackageResult>("/skills/packages/install", input);
  }
  list(workspace: string) {
    return this.call<SkillCatalog>(
      "/skills?workspace=" + encodeURIComponent(workspace),
    );
  }
  content(workspace: string, id: string) {
    return this.call<SkillContent>(
      "/skills/content?workspace=" +
        encodeURIComponent(workspace) +
        "&id=" +
        encodeURIComponent(id),
    );
  }
  update(input: Parameters<NonNullable<NativeSkills["update"]>>[0]) {
    return this.call<SkillContent>("/skills/content", input);
  }
  set(input: Parameters<NativeSkills["set"]>[0]) {
    return this.call<SkillCatalog>("/skills/config", input);
  }
}
