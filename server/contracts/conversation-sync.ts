export interface ConversationSyncStatus {
  automatic: true;
  conversations: number;
  pending: number;
  errors: number;
  lastPublishedAt: string | null;
  bindings: {
    sessionId: string;
    imported?: boolean;
    remoteId: string | null;
    draft?: boolean;
    deleted?: boolean;
  }[];
}
export interface ConversationSynchronization {
  enroll(accountId: string, reconnect: boolean): Promise<void>;
  status(accountId: string): Promise<ConversationSyncStatus>;
}
