export interface ProjectContext {
  id: string;
  accountId: string;
  name: string;
}
export interface ProjectWorkspaceInput extends ProjectContext {
  objective: string;
}
export interface ProjectWorkspaces {
  prepare(input: ProjectWorkspaceInput): Promise<{ workspace: string }>;
}

export class WorkspaceFailure extends Error {
  constructor(readonly code: "WORKSPACE_CONFLICT" | "WORKSPACE_UNAVAILABLE") {
    super(code);
  }
}
