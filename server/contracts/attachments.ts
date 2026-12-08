export const attachmentLimits = {
  file: 50_000_000,
  count: 20,
  total: 200_000_000,
  chunk: 512_000,
  workspace: 2_000_000_000,
} as const;
export interface AttachmentRecord {
  version: 1;
  id: string;
  name: string;
  size: number;
  offset: number;
  ready: boolean;
  path: string;
  mime: string;
  sha256?: string;
  textPath?: string;
  extraction?: string;
  reservedBy?: string;
  missionId?: string;
}
export type AttachmentCommand =
  | { action: "list" }
  | { action: "begin"; id: string; name: string; size: number }
  | { action: "chunk"; id: string; offset: number; data: string }
  | { action: "finish" | "remove" | "info"; id: string }
  | { action: "read"; id: string; offset: number }
  | { action: "reserve" | "release"; ids: string[]; key: string }
  | { action: "sent"; ids: string[]; key: string; missionId: string };
export interface AttachmentResult {
  items: AttachmentRecord[];
  data?: string;
}
export interface AttachmentStorage {
  run(
    workspace: string,
    session: string,
    command: AttachmentCommand,
  ): Promise<AttachmentResult>;
}
export class AttachmentFailure extends Error {
  constructor(
    readonly code:
      | "ATTACHMENT_INVALID"
      | "ATTACHMENT_LIMIT"
      | "ATTACHMENT_CONFLICT"
      | "ATTACHMENT_NOT_FOUND"
      | "ATTACHMENT_UNAVAILABLE"
      | "ATTACHMENT_BUSY",
  ) {
    super(code);
  }
}
export const attachmentMarker = "\n\n<NORA_ATTACHMENTS_V1>\n";
