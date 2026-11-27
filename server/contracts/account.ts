export interface AccountIdentity {
  id: string;
  email: string;
}
export interface AccountState {
  required: true;
  configured: boolean;
  server: string;
  account?: AccountIdentity;
  services?: string[];
}
export interface LoginFlow {
  flowId: string;
  userCode: string;
  url: string;
  interval: number;
  expiresIn: number;
}
export type LoginResult =
  | { status: "pending"; interval: number }
  | { status: "connected"; account: AccountIdentity }
  | { status: "expired" | "denied" | "wrong_account" | "unavailable" };
export interface AccountAccess {
  state(): AccountState;
  cancel(browser: string): void;
  start(intent: "login" | "register", browser: string): Promise<LoginFlow>;
  poll(flowId: string, browser: string): Promise<LoginResult>;
}
