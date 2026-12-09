import type { AccountAccess, AccountIdentity } from "./account.js";
export type McpService =
  "projects" | "memory" | "conversations" | "vault" | "library" | "wallets";
export interface AccountProfiles extends AccountAccess {
  run(accountId: string | undefined, next: () => void): Promise<void>;
  list(): Promise<{ active: string; items: AccountIdentity[] }>;
  change(
    email: string,
    password: string,
    commit: (activate: () => Promise<void>) => Promise<void>,
  ): Promise<{ status: string; account?: AccountIdentity }>;
  disconnectService(name: McpService): Promise<{ status: string }>;
  reconnectService(
    name: McpService,
    password: string,
  ): Promise<{ status: string; account?: AccountIdentity }>;
  personalWorkspace(): Promise<string>;
  policyFolder(): string;
  legacyAccount(): string | undefined;
}
