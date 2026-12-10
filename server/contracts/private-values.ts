export type PrivateScope = "account" | "project" | "conversation";
export interface PrivateField {
  id: string;
  label: string;
  type: "text" | "secret";
  required: boolean;
}
export interface PrivateContext {
  scope: PrivateScope;
  projectId: string | null;
  sessionId: string | null;
  purpose: "note" | "mcp-bearer";
  targetId: string | null;
  fields: PrivateField[];
}
export interface PrivateForm {
  id: string;
  title: string;
  fields: PrivateField[];
  sessionId: string | null;
  projectId: string | null;
  targetId: string | null;
  targetVersion: number | null;
  purpose: "note" | "mcp-bearer";
  createdAt: string;
  expiresAt: string;
  status: "pending" | "received" | "expired" | "cancelled";
  submission?: { retain: boolean; scope: PrivateScope };
  entryId?: string;
  scope?: PrivateScope;
}
export interface PrivateEntry {
  deleting?: boolean;
  id: string;
  label: string;
  version: number;
  context: PrivateContext;
  temporary?: boolean;
  expiresAt?: string;
}
export interface PrivateMetadata {
  version: 1;
  forms: PrivateForm[];
}
export interface PrivateMetadataStore {
  read(): Promise<PrivateMetadata>;
  update<T>(work: (data: PrivateMetadata) => T | Promise<T>): Promise<T>;
}
export interface PrivateVault {
  configured(): Promise<boolean>;
  connect(credential: { url: string; token: string }): Promise<void>;
  list(): Promise<PrivateEntry[]>;
  create(
    id: string,
    label: string,
    context: PrivateContext,
    values: Record<string, string>,
  ): Promise<{ id: string; version: number }>;
  read(id: string): Promise<Record<string, string>>;
  update(
    id: string,
    version: number,
    values: Record<string, string>,
    operationId?: string,
  ): Promise<void>;
  delete(id: string, version: number): Promise<void>;
}
export class PrivateFailure extends Error {
  constructor(
    public readonly code:
      | "INVALID"
      | "NOT_FOUND"
      | "EXPIRED"
      | "CONFLICT"
      | "REAUTH_REQUIRED"
      | "AUTH_FAILED"
      | "CONNECTION_REQUIRED"
      | "DENIED"
      | "UNAVAILABLE",
  ) {
    super(code);
  }
}
export interface PrivateRequestInput {
  id: string;
  title: string;
  fields: PrivateField[];
  targetId?: string | null | undefined;
  sessionId: string | null;
  projectId: string | null;
}
