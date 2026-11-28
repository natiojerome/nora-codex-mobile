import { callControl, ControlFailure } from "./socket.js";
import {
  SkillFailure,
  type NativeSkills,
  type SkillCatalog,
  type SkillErrorCode,
} from "../../contracts/skills.js";
const codes = new Set([
  "INVALID",
  "NOT_FOUND",
  "CONFLICT",
  "BUSY_RUNS",
  "UNSUPPORTED",
  "UNAVAILABLE",
  "OUTCOME_UNKNOWN",
]);
export class LocalSkills implements NativeSkills {
  constructor(
    private readonly socket = "/run/nora-engine-setup/control.sock",
  ) {}
  private async call<T>(path: string, body?: unknown): Promise<T> {
    try {
      return await callControl<T>(this.socket, path, body);
    } catch (error) {
      throw new SkillFailure(
        error instanceof ControlFailure && codes.has(error.code)
          ? (error.code as SkillErrorCode)
          : "UNAVAILABLE",
      );
    }
  }
  list(workspace: string) {
    return this.call<SkillCatalog>(
      "/skills?workspace=" + encodeURIComponent(workspace),
    );
  }
  set(input: Parameters<NativeSkills["set"]>[0]) {
    return this.call<SkillCatalog>("/skills/config", input);
  }
}
