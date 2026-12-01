import { callControl, ControlFailure } from "./socket.js";
import {
  SetupFailure,
  type EngineSetup,
  type EngineSetupState,
  type ModelChoice,
  type ProviderId,
  type EngineProfile,
} from "../../contracts/engine-setup.js";
export class LocalEngineSetup implements EngineSetup {
  constructor(
    private readonly socket = "/run/nora-engine-setup/control.sock",
    private readonly profile: () => string | undefined = () => undefined,
  ) {}
  private async call<T>(path: string, body?: unknown): Promise<T> {
    try {
      return await callControl<T>(this.socket, path, body, this.profile());
    } catch (error) {
      const code = error instanceof ControlFailure ? error.code : "UNAVAILABLE";
      throw new SetupFailure(
        code === "BUSY_RUNS" ||
          code === "LOGIN_REQUIRED" ||
          code === "INVALID_KEY" ||
          code === "MODEL_NOT_AVAILABLE" ||
          code === "INVALID"
          ? code
          : "UNAVAILABLE",
      );
    }
  }
  telemetry(provider: ProviderId) {
    return this.call<import("../../contracts/routing.js").ProviderTelemetry>(
      "/telemetry?provider=" + provider,
    );
  }
  status() {
    return this.call<EngineSetupState>("/status");
  }
  models(provider: ProviderId, fresh = false) {
    return this.call<ModelChoice[]>(
      "/models?provider=" +
        encodeURIComponent(provider) +
        (fresh ? "&fresh=true" : ""),
    );
  }
  login() {
    return this.call("/login", {});
  }
  cancel() {
    return this.call("/cancel", {});
  }
  key(provider: "openai-api" | "openrouter", key?: string) {
    return this.call("/key", { provider, ...(key ? { key } : {}) });
  }
  save(input: Omit<EngineProfile, "version" | "completedAt">) {
    return this.call<EngineSetupState>("/save", input);
  }
}
