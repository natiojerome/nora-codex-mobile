export type WorkspaceEntry = {
  name: string;
  path: string;
  kind: "directory" | "file";
  bytes?: number;
  modifiedAt?: string;
};
export type WorkspaceContent =
  | {
      kind: "directory";
      path: string;
      parent: string | null;
      entries: WorkspaceEntry[];
      truncated: boolean;
    }
  | {
      kind: "file";
      path: string;
      parent: string;
      name: string;
      mime: string;
      bytes: number;
      modifiedAt?: string;
      base64: string;
    };
export interface WorkspaceFileReader {
  read(workspace: string, requested: string): Promise<WorkspaceContent>;
}
export class FileFailure extends Error {
  constructor(
    readonly code:
      | "FILE_DENIED"
      | "FILE_NOT_FOUND"
      | "FILE_TOO_LARGE"
      | "FILE_UNAVAILABLE"
      | "FILE_BUSY",
  ) {
    super(code);
  }
}
