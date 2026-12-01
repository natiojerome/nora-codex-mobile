import type { EngineSelection } from "./mission.js";
import type { ProjectContext } from "./project-workspaces.js";
export interface ImportedMessage {
  id: string;
  sequence: number;
  role: "user" | "assistant" | "tool" | "system";
  state: "completed" | "interrupted";
  content: string;
  createdAt: string;
  attachments: number;
}
export interface ImportedHistory {
  format: 1;
  remoteId: string;
  title: string;
  sourceVersion: number;
  through: number;
  importedAt: string;
  truncated: boolean;
  attachments: number;
  messages: ImportedMessage[];
  projectRef: { namespace: string; id: string } | null;
}
export interface ImportReceipt {
  sessionId: string;
  deleted: boolean;
}
export interface ImportState {
  history: ImportedHistory;
  expectedSequence: number;
  sourceTitle: string;
  sourceProject: { namespace: string; id: string } | null;
  busy: boolean;
  error: string | null;
}
export interface ConversationImports {
  hasRequest(key: string): Promise<boolean>;
  lookup(accountId: string, remoteId: string): Promise<ImportReceipt | null>;
  create(
    accountId: string,
    history: ImportedHistory,
    binding: { workspace: string; project?: ProjectContext },
    engine: EngineSelection,
  ): Promise<ImportReceipt>;
  read(sessionId: string): Promise<ImportedHistory | null>;
  state(
    sessionId: string,
    excludeMissionId?: string,
  ): Promise<ImportState | null>;
  conflict(sessionId: string): Promise<void>;
}
export class ImportFailure extends Error {
  constructor(
    readonly code:
      | "IMPORT_SOURCE_CHANGED"
      | "IMPORT_BUSY"
      | "IMPORT_TRASH"
      | "IMPORT_EMPTY"
      | "IMPORT_PROJECT"
      | "IMPORT_TOO_LARGE",
  ) {
    super(code);
  }
}
