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
  verifyPassword?(password: string): Promise<boolean>;
  privateVaultConnection?(
    password: string,
  ): Promise<{ url: string; token: string }>;

  state(): AccountState;
  connect(input: AccountCredentials): Promise<DirectLoginResult>;
  cancel(browser: string): void;
  start(intent: "login" | "register", browser: string): Promise<LoginFlow>;
  poll(flowId: string, browser: string): Promise<LoginResult>;
}

export interface AccountCredentials {
  intent: "login" | "register";
  email: string;
  password: string;
  name?: string;
}
export type DirectLoginResult =
  | { status: "connected"; account: AccountIdentity }
  | { status: "weak_password"; passwordMin: number }
  | {
      status:
        | "auth_failed"
        | "registration_denied"
        | "rate_limited"
        | "wrong_account"
        | "unavailable";
    };
