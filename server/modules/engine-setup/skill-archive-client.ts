import type { SkillArchive } from "../../contracts/skill-archive.js";
import { LibraryFailure } from "../../contracts/library.js";
import { callControl, ControlFailure } from "./socket.js";
export class LocalSkillArchiveClient implements SkillArchive {
  constructor(
    private readonly socket = "/run/nora-engine-setup/control.sock",
    private readonly profile: () => string | undefined = () => undefined,
  ) {}
  private async call<T>(path: string, body?: unknown): Promise<T> {
    try {
      return await callControl<T>(this.socket, path, body, this.profile());
    } catch (e) {
      throw new LibraryFailure(
        e instanceof ControlFailure
          ? e.code === "CONFLICT"
            ? "CONFLICT"
            : e.code === "BUSY_RUNS"
              ? "BUSY"
              : e.code === "NOT_FOUND"
                ? "NOT_FOUND"
                : e.code === "OUTCOME_UNKNOWN"
                  ? "OUTCOME_UNKNOWN"
                  : e.code === "INVALID" || e.code === "PACKAGE_INVALID"
                    ? "INVALID"
                    : "UNAVAILABLE"
          : "UNAVAILABLE",
      );
    }
  }
  workspaces() {
    return this.call<{ workspace: string; projectId: string }[]>(
      "/skills/archive/workspaces",
    );
  }
  inventory() {
    return this.call<Awaited<ReturnType<SkillArchive["inventory"]>>>(
      "/skills/archive",
    );
  }
  export(key: string) {
    return this.call<Awaited<ReturnType<SkillArchive["export"]>>>(
      "/skills/archive/export",
      { key },
    );
  }
  inspect(input: Parameters<SkillArchive["inspect"]>[0]) {
    return this.call<Awaited<ReturnType<SkillArchive["inspect"]>>>(
      "/skills/archive/inspect",
      input,
    );
  }
  restore(input: Parameters<SkillArchive["restore"]>[0]) {
    return this.call<Awaited<ReturnType<SkillArchive["restore"]>>>(
      "/skills/archive/restore",
      input,
    );
  }
}
