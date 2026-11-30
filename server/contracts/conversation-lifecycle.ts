export interface ConversationLifecycle {
  change(
    id: string,
    accountId: string,
    deleted: boolean,
  ): Promise<{ id: string; deletedAt: string | null }>;
}
