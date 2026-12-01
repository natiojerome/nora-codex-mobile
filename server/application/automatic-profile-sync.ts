import type { ConversationSynchronization } from "../contracts/conversation-sync.js";
import { AutomaticConversationSync } from "./automatic-conversation-sync.js";
interface Binding {
  accountId: string;
  revision: string;
}
/** Keep each account's reconnect/backoff clock independent of other accounts. */
export class AutomaticProfileSync {
  private readonly accounts = new Map<
    string,
    { set: (binding: Binding) => void; sync: AutomaticConversationSync }
  >();
  constructor(
    private readonly store: ConversationSynchronization,
    private readonly bindings: () => Promise<Binding[]>,
    private readonly now: () => number = Date.now,
  ) {}
  async once() {
    const bindings = await this.bindings(),
      present = new Set(bindings.map((b) => b.accountId));
    for (const id of this.accounts.keys())
      if (!present.has(id)) this.accounts.delete(id);
    let changed = false,
      failed = 0;
    for (const binding of bindings) {
      let entry = this.accounts.get(binding.accountId);
      if (!entry) {
        let current = binding;
        entry = {
          set: (binding) => {
            current = binding;
          },
          sync: new AutomaticConversationSync(
            this.store,
            async () => current,
            this.now,
          ),
        };
        this.accounts.set(binding.accountId, entry);
      }
      entry.set(binding);
      try {
        changed = (await entry.sync.once()) || changed;
      } catch {
        failed++;
      }
    }
    return { changed, failed };
  }
}
