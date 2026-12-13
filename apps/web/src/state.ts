import type { SessionState } from "./account.js";
import type { EngineState } from "./engine-setup.js";
import type { Mission } from "./api.js";
export interface Attachment {
  id: string;
  name: string;
  size: number;
  offset: number;
  ready: boolean;
  path: string;
  mime: string;
  extraction?: string;
  textPath?: string;
  reserved?: boolean;
  missionId?: string;
  bytes?: number;
}

export interface Capabilities {
  version: number;
  engine: unknown;
  voice: boolean;
  interactiveApprovals: boolean;
  remoteDataConnections: boolean;
}
export interface Event {
  sequence: number;
  kind: string;
  data: Record<string, unknown>;
  createdAt: string;
}
export const state = {
  globalDraft: sessionStorage.getItem("nora-global-draft") ?? "",
  authenticated: false,
  engine: null as EngineState | null,
  account: null as SessionState | null,
  showArchived: false,
  promptTab: "insert" as "insert" | "active",
  missions: [] as Mission[],
  activityIds: new Set<string>(),
  activityOwner: "",
  activityPaged: false,
  nextAfter: null as string | null,
  capabilities: null as Capabilities | null,
  events: [] as Event[],
  selectedMission: undefined as string | undefined,
  session: undefined as string | undefined,
  draft: sessionStorage.getItem("nora-draft") ?? "",
  missionQuery: undefined as
    { owner: string | undefined; value: string } | undefined,
  pending: false,
  submitKey: undefined as string | undefined,
  attachments: [] as Attachment[],
  attachmentUploading: false,
  attachmentTransfer: null as {
    session: string;
    account: string | undefined;
    name: string;
    progress: number;
    preparing: boolean;
  } | null,
  attachmentProgress: "",
  attachmentError: "",
  error: "",
  initialized: false,
};
