import type { ConversationSynchronization } from "../contracts/conversation-sync.js";
export class AutomaticConversationSync {
  private revision: string | null = null;
  private next = 0;
  constructor(
    private readonly store: ConversationSynchronization,
    private readonly binding: () => Promise<{
      accountId: string;
      revision: string;
    } | null>,
    private readonly now: () => number = Date.now,
  ) {}
  async once() {
    const current = await this.binding();
    if (!current) {
      this.revision = null;
      this.next = 0;
      return false;
    }
    const revision = current.accountId + ":" + current.revision;
    if (revision === this.revision && this.now() < this.next) return false;
    await this.store.enroll(current.accountId, revision !== this.revision);
    this.revision = revision;
    this.next = this.now() + 10000;
    return true;
  }
}
