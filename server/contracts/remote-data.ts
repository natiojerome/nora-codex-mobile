export type DataService =
  "projects" | "conversations" | "memory" | "vault" | "library" | "wallets";
export interface ServiceCredential {
  url: string;
  token: string;
}
export type DataMethod =
  | "wallets_assets"
  | "wallets_list"
  | "wallets_get"
  | "wallets_backups_list"
  | "wallets_backup_get"
  | "library_blob_put"
  | "library_blob_get"
  | "library_commit"
  | "library_list"
  | "library_get"
  | "library_export"
  | "library_receipt"
  | "library_archive"
  | "projects_search"
  | "projects_overview"
  | "projects_create"
  | "projects_update"
  | "projects_items_list"
  | "projects_item_get"
  | "projects_item_create"
  | "projects_item_update"
  | "conversations_update"
  | "conversations_create"
  | "conversations_get"
  | "conversations_append"
  | "conversations_turn_start"
  | "conversations_turn_finish"
  | "conversations_list"
  | "conversations_messages"
  | "memory_search"
  | "memory_get"
  | "memory_create"
  | "memory_update"
  | "memory_forget"
  | "memory_revisions";
export interface RemoteData {
  status(): Promise<{
    services: {
      id: DataService;
      required?: boolean;
      configured: boolean;
      connected: boolean;
      tools: number;
      truncated?: boolean;
      toolDetails?: {
        name: string;
        description: string;
        readOnly: boolean | null;
      }[];
      error?: string;
    }[];
  }>;
  call(
    method: DataMethod,
    args: Record<string, unknown>,
  ): Promise<Record<string, unknown>>;
}
export class DataFailure extends Error {
  constructor(
    public readonly code:
      | "DATA_CONNECTION_REQUIRED"
      | "DATA_AUTH_REQUIRED"
      | "DATA_UNAVAILABLE"
      | "DATA_CONFLICT"
      | "DATA_GONE"
      | "DATA_LEASE_EXPIRED"
      | "DATA_ARCHIVED"
      | "DATA_NOT_FOUND"
      | "DATA_INVALID"
      | "DATA_OUTCOME_UNKNOWN",
  ) {
    super(code);
  }
}

export const dataMethods = new Set<DataMethod>([
  "wallets_assets",
  "wallets_list",
  "wallets_get",
  "wallets_backups_list",
  "wallets_backup_get",
  "library_blob_put",
  "library_blob_get",
  "library_commit",
  "library_list",
  "library_get",
  "library_export",
  "library_receipt",
  "library_archive",
  "conversations_update",
  "conversations_create",
  "conversations_get",
  "conversations_append",
  "conversations_turn_start",
  "conversations_turn_finish",
  "memory_search",
  "memory_get",
  "memory_create",
  "memory_update",
  "memory_forget",
  "memory_revisions",
  "projects_search",
  "projects_overview",
  "projects_create",
  "projects_update",
  "projects_items_list",
  "projects_item_get",
  "projects_item_create",
  "projects_item_update",
  "conversations_list",
  "conversations_messages",
]);
