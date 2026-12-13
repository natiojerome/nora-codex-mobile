import type { ProjectContext } from "./project-workspaces.js";
export type MissionStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled"
  | "needs_reconciliation";
export type ExecutionPolicy = "read-only" | "workspace-write" | "yolo";
export interface EngineSelection {
  provider: "chatgpt" | "openai-api" | "openrouter";
  model: string;
  effort: string | null;
}
export interface Conversation {
  imported?: import("./conversation-import.js").ImportedHistory | null;
  policy?: ExecutionPolicy | null;
  project: ProjectContext | null;
  id: string;
  workspace: string;
  title: string;
  engine: EngineSelection | null;
  createdAt: string;
  updatedAt: string;
}
export interface ConversationSummary {
  archived?: boolean;
  workspace: string;
  project: ProjectContext | null;
  title: string;
  id: string;
  prompt: string;
  updatedAt: string;
  engine: EngineSelection | null;
}
export interface MissionInput {
  automationRunId?: string;
  scriptId?: "workspace-summary";
  engine?: EngineSelection;
  displayPrompt?: string;
  workspace: string;
  prompt: string;
  sessionId?: string;
  policy: ExecutionPolicy;
  maxAttempts: number;
}
export type MissionSubmission = Omit<MissionInput, "policy"> & {
  policy?: ExecutionPolicy;
};
export interface Mission extends MissionInput {
  parentMissionId?: string;
  delegationPhase?: "planned" | "waiting" | "ready";
  persona?: import("./personas.js").PersonaSnapshot;
  id: string;
  sessionId: string;
  status: MissionStatus;
  attempt: number;
  version: number;
  cancelRequested: boolean;
  result: string | null;
  errorCode: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface EngineCheckpoint {
  missionId?: string;
  phase?: "work" | "synthesis";
  clientMessageId?: string;
  instructionsRevision?: string;
  recoveryPending?: boolean;
  permissionProfile?: string;
  provider?: string;
  model?: string;
  threadId: string;
  turnId: string | null;
}
export interface Claim {
  mission: Mission;
  token: string;
  checkpoint: EngineCheckpoint | null;
}
export interface MissionEvent {
  sequence: number;
  kind: string;
  data: Record<string, unknown>;
  createdAt: string;
}
export interface MissionPage {
  items: Mission[];
  nextAfter: string | null;
}
export type AttemptOutcome =
  | { status: "succeeded"; result: string }
  | {
      status: "failed" | "needs_reconciliation" | "cancelled";
      errorCode: string;
    };
export class DomainError extends Error {
  constructor(
    public readonly code:
      | "INVALID"
      | "NOT_FOUND"
      | "CONFLICT"
      | "UNSUPPORTED"
      | "LEASE_LOST"
      | "CONTEXT_BUDGET",
    message: string,
  ) {
    super(message);
  }
}
