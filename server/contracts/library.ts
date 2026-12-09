export interface LibraryFileRef {
  path: string;
  digest: string;
  size: number;
}
export interface LibraryArtifact {
  id: string;
  kind: "skill" | "agent" | "assistant";
  name: string;
  scope: "profile" | "project";
  projectId?: string | undefined;
  metadata: Record<string, unknown>;
  dependencies: string[];
  files: LibraryFileRef[];
}
export interface LibraryManifest {
  schema: "nora-library/v1";
  artifacts: LibraryArtifact[];
}
export interface LibrarySnapshot {
  id: string;
  installationId: string;
  sourceLabel: string;
  revision: number;
  version: number;
  digest: string;
  createdAt: string;
  archived: boolean;
  artifactCount: number;
  byteCount: number;
}
export interface LibraryRemote {
  available(): boolean;
  putBlob(digest: string, base64: string): Promise<void>;
  getBlob(digest: string): Promise<{ base64: string; size: number }>;
  head(installationId: string): Promise<LibrarySnapshot | null>;
  commit(input: {
    operationId: string;
    installationId: string;
    sourceLabel: string;
    expectedRevision: number;
    manifest: LibraryManifest;
  }): Promise<LibrarySnapshot>;
  receipt(operationId: string): Promise<LibrarySnapshot | null>;
  list(
    cursor?: string,
  ): Promise<{ items: LibrarySnapshot[]; nextCursor: string | null }>;
  get(id: string): Promise<LibrarySnapshot & { manifest: LibraryManifest }>;
}
export interface LibraryLocalEntry {
  key: string;
  kind: LibraryArtifact["kind"];
  name: string;
  scope: LibraryArtifact["scope"];
  projectId?: string | undefined;
  metadata: Record<string, unknown>;
  dependencies: string[];
  files: { path: string; base64: string }[];
}
export type LibraryInspection = {
  action: "create" | "same" | "conflict" | "unavailable";
  fingerprint: string;
  reason?: string | undefined;
};
export interface LibraryLocal {
  capture(): Promise<LibraryLocalEntry[]>;
  inspect(
    artifact: LibraryArtifact,
    files: { path: string; base64: string }[],
  ): Promise<LibraryInspection>;
  restore(
    artifact: LibraryArtifact,
    files: { path: string; base64: string }[],
    input: { operationId: string; expectedFingerprint: string },
  ): Promise<{ key: string }>;
}
export interface LibraryPending {
  operationId: string;
  expectedRevision: number;
  sourceLabel: string;
  digest: string;
  manifest: LibraryManifest;
}
export interface LibraryIndex {
  version: 1;
  installationId: string;
  identities: Record<string, string>;
  confirmed?: LibrarySnapshot | undefined;
  pending?: LibraryPending | undefined;
  dirty: boolean;
  error?: string | undefined;
  previews: string[];
  jobs: string[];
  activeJob?: string | undefined;
}
export interface LibraryPreviewItem extends LibraryInspection {
  id: string;
  name: string;
  kind: LibraryArtifact["kind"];
  scope: LibraryArtifact["scope"];
  projectId?: string | undefined;
}
export interface LibraryPreview {
  id: string;
  snapshot: LibrarySnapshot;
  manifest: LibraryManifest;
  items: LibraryPreviewItem[];
  expiresAt: string;
}
export interface LibraryJob {
  id: string;
  previewId: string;
  snapshotId: string;
  selected: string[];
  replacements: string[];
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  createdAt: string;
  checkpointId?: string | undefined;
  applied: { id: string; key: string }[];
  error?: string | undefined;
}
export interface LibraryState {
  collect(keep: {
    previews: string[];
    jobs: string[];
    digests: string[];
  }): Promise<void>;
  read(): Promise<LibraryIndex>;
  write(value: LibraryIndex): Promise<void>;
  putBlob(digest: string, base64: string): Promise<void>;
  getBlob(digest: string): Promise<string>;
  readPreview(id: string): Promise<LibraryPreview>;
  writePreview(value: LibraryPreview): Promise<void>;
  readJob(id: string): Promise<LibraryJob>;
  writeJob(value: LibraryJob): Promise<void>;
}
export interface LibraryStatus {
  state:
    "not_connected" | "pending" | "saving" | "saved" | "error" | "restoring";
  lastSavedAt?: string | undefined;
  lastSnapshotId?: string | undefined;
  error?: string | undefined;
  job?: LibraryJob | undefined;
}
export class LibraryFailure extends Error {
  constructor(
    public readonly code:
      | "UNAVAILABLE"
      | "CONNECTION_REQUIRED"
      | "INVALID"
      | "CONFLICT"
      | "LIMIT"
      | "NOT_FOUND"
      | "BUSY"
      | "OUTCOME_UNKNOWN",
  ) {
    super(code);
  }
}
