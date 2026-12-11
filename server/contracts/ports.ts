import type {
  AttemptOutcome,
  Claim,
  EngineCheckpoint,
  ExecutionPolicy,
  Mission,
  MissionEvent,
  MissionSubmission,
  MissionPage,
  ConversationSummary,
  Conversation,
  EngineSelection,
} from "./mission.js";
export interface MissionStore {
  executionPolicy(): Promise<ExecutionPolicy>;
  setExecutionPolicy(policy: ExecutionPolicy): Promise<ExecutionPolicy>;
  createSession(
    id: string,
    workspace: string,
    engine?: EngineSelection,
    project?: import("./project-workspaces.js").ProjectContext,
  ): Promise<Conversation>;
  session(id: string): Promise<Conversation>;
  updateSession(
    id: string,
    patch: {
      title?: string;
      engine?: EngineSelection;
      policy?: ExecutionPolicy | null;
      binding?: {
        workspace: string;
        project: import("./project-workspaces.js").ProjectContext;
      };
    },
  ): Promise<Conversation>;
  submit(
    key: string,
    fingerprint: string,
    input: MissionSubmission,
    allowedPolicies?: readonly ExecutionPolicy[],
  ): Promise<Mission>;
  get(id: string): Promise<Mission>;
  list(
    after: string | undefined,
    limit: number,
    sessionId?: string,
  ): Promise<MissionPage>;
  sessions(
    after: string | undefined,
    limit: number,
    projectId?: string,
    trash?: boolean,
    archived?: boolean,
  ): Promise<{ items: ConversationSummary[]; nextAfter: string | null }>;
  events(
    id: string,
    after: number,
    limit: number,
  ): Promise<{ items: MissionEvent[]; nextAfter: number | null }>;
  requestCancellation(id: string): Promise<Mission>;
  retry(
    id: string,
    version: number,
    key: string,
    resolution: "safe-replay" | "effects-accounted-for" | "continue",
  ): Promise<Mission>;
  reconcile(
    id: string,
    version: number,
    key: string,
    outcome: { status: "succeeded"; result: string } | { status: "cancelled" },
  ): Promise<Mission>;
  claim(
    worker: string,
    capacity: number,
    leaseSeconds: number,
  ): Promise<Claim | null>;
  heartbeat(
    claim: Claim,
    leaseSeconds: number,
  ): Promise<{ cancelRequested: boolean }>;
  checkpoint(claim: Claim, value: EngineCheckpoint): Promise<void>;
  record(
    claim: Claim,
    kind: string,
    data: Record<string, unknown>,
  ): Promise<void>;
  finish(claim: Claim, outcome: AttemptOutcome): Promise<void>;
}
export interface EngineCapabilities {
  name: string;
  policies: readonly ExecutionPolicy[];
  sessions: boolean;
  interruption: boolean;
  nativeSubagents: boolean;
  interactiveApprovals: boolean;
}
export interface Engine {
  readonly capabilities: EngineCapabilities;
  execute(input: {
    mission: Mission;
    directory: string;
    checkpoint: EngineCheckpoint | null;
    signal: AbortSignal;
    onCheckpoint(value: EngineCheckpoint): Promise<void>;
    onEvent(kind: string, data: Record<string, unknown>): Promise<void>;
  }): Promise<string>;
}
export interface WorkspaceResolver {
  resolve(name: string): Promise<string>;
}
