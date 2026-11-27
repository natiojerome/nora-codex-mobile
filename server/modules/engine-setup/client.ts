import http from "node:http";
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
  ) {}
  private call<T>(path: string, body?: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      const payload = body === undefined ? undefined : JSON.stringify(body);
      const req = http.request(
        {
          socketPath: this.socket,
          path,
          method: payload === undefined ? "GET" : "POST",
          headers: {
            "Content-Type": "application/json",
            ...(payload
              ? { "Content-Length": Buffer.byteLength(payload) }
              : {}),
          },
        },
        (res) => {
          let data = "";
          res.setEncoding("utf8");
          res.on("data", (s: string) => {
            data += s;
            if (Buffer.byteLength(data) > 2 * 1024 * 1024) req.destroy();
          });
          res.on("end", () => {
            try {
              const value = JSON.parse(data) as T & {
                error?: { code?: string };
              };
              if (res.statusCode !== 200) {
                const code = value.error?.code;
                reject(
                  new SetupFailure(
                    code === "BUSY_RUNS" ||
                      code === "LOGIN_REQUIRED" ||
                      code === "INVALID_KEY" ||
                      code === "MODEL_NOT_AVAILABLE" ||
                      code === "INVALID"
                      ? code
                      : "UNAVAILABLE",
                  ),
                );
              } else resolve(value);
            } catch {
              reject(new SetupFailure("UNAVAILABLE"));
            }
          });
        },
      );
      req.setTimeout(25000, () => req.destroy());
      req.on("error", () => reject(new SetupFailure("UNAVAILABLE")));
      req.end(payload);
    });
  }
  status() {
    return this.call<EngineSetupState>("/status");
  }
  models(provider: ProviderId) {
    return this.call<ModelChoice[]>(
      "/models?provider=" + encodeURIComponent(provider),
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
