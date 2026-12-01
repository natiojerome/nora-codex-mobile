export type ProviderId = "chatgpt" | "openai-api" | "openrouter";
export interface ModelChoice {
  id: string;
  name: string;
  efforts: string[];
  defaultEffort: string | null;
  isDefault: boolean;
  source: "codex" | "provider";
  isFree?: boolean;
  pricing?: { input: number; output: number } | null;
  tools?: boolean | null;
  contextWindow?: number | null;
}
export interface EngineProfile {
  version: 1;
  provider: ProviderId;
  model: string;
  effort: string | null;
  name: string;
  timezone: string;
  completedAt: string;
}
export interface EngineSetupState {
  required: boolean;
  busy?: boolean;
  ready: boolean;
  available: boolean;
  version: string | null;
  profile: EngineProfile | null;
  providers: {
    id: ProviderId;
    name: string;
    configured: boolean;
    connected: boolean;
    email?: string;
    plan?: string;
  }[];
  login: {
    status: "pending" | "connected" | "failed" | "cancelled";
    url?: string;
    code?: string;
  } | null;
}
export interface EngineSetup {
  telemetry?(
    provider: ProviderId,
  ): Promise<import("./routing.js").ProviderTelemetry>;
  status(): Promise<EngineSetupState>;
  models(provider: ProviderId, fresh?: boolean): Promise<ModelChoice[]>;
  login(): Promise<unknown>;
  cancel(): Promise<unknown>;
  key(provider: "openai-api" | "openrouter", key?: string): Promise<unknown>;
  save(
    input: Omit<EngineProfile, "version" | "completedAt">,
  ): Promise<EngineSetupState>;
}

export class SetupFailure extends Error {
  constructor(
    readonly code:
      | "BUSY_RUNS"
      | "LOGIN_REQUIRED"
      | "INVALID_KEY"
      | "MODEL_NOT_AVAILABLE"
      | "UNAVAILABLE"
      | "INVALID",
  ) {
    super(code);
  }
}
