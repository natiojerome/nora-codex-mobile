import type {
  ProjectWorkspaces,
  ProjectWorkspaceInput,
} from "../../contracts/project-workspaces.js";
import { WorkspaceFailure } from "../../contracts/project-workspaces.js";
import { callControl, ControlFailure } from "./socket.js";
export class LocalProjectWorkspaceClient implements ProjectWorkspaces {
  constructor(
    private readonly socket = "/run/nora-engine-setup/control.sock",
  ) {}
  async prepare(input: ProjectWorkspaceInput) {
    try {
      return await callControl<{ workspace: string }>(
        this.socket,
        "/workspaces/project",
        input,
      );
    } catch (e) {
      throw new WorkspaceFailure(
        e instanceof ControlFailure && ["INVALID", "CONFLICT"].includes(e.code)
          ? "WORKSPACE_CONFLICT"
          : "WORKSPACE_UNAVAILABLE",
      );
    }
  }
}
