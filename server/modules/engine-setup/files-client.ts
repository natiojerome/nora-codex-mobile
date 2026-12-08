import {
  FileFailure,
  type WorkspaceFileReader,
  type WorkspaceContent,
} from "../../contracts/workspace-files.js";
import { callControl, ControlFailure } from "./socket.js";
export class LocalWorkspaceFileClient implements WorkspaceFileReader {
  constructor(
    private readonly profile: () => string | undefined,
    private readonly socket = "/run/nora-engine-setup/control.sock",
  ) {}
  async read(workspace: string, path: string) {
    try {
      return await callControl<WorkspaceContent>(
        this.socket,
        "/workspaces/files",
        { workspace, path },
        this.profile(),
        12 * 1024 * 1024,
      );
    } catch (e) {
      const code = e instanceof ControlFailure ? e.code : "";
      throw new FileFailure(
        code === "FILE_BUSY"
          ? "FILE_BUSY"
          : code === "FILE_DENIED"
            ? "FILE_DENIED"
            : code === "FILE_NOT_FOUND"
              ? "FILE_NOT_FOUND"
              : code === "FILE_TOO_LARGE"
                ? "FILE_TOO_LARGE"
                : "FILE_UNAVAILABLE",
      );
    }
  }
}
