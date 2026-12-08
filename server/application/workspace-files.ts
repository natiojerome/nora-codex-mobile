import type { MissionStore } from "../contracts/ports.js";
import type { WorkspaceFileReader } from "../contracts/workspace-files.js";
export class WorkspaceFiles {
  constructor(
    private readonly sessions: Pick<MissionStore, "session">,
    private readonly reader: WorkspaceFileReader,
  ) {}
  async read(sessionId: string, requested: string) {
    const session = await this.sessions.session(sessionId);
    return this.reader.read(session.workspace, requested);
  }
}
