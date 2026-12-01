import { normalizeQuotas } from "../../../core/routing.js";
import { createHash } from "node:crypto";
import { CodexSkills } from "./skills.js";
import type { WorkspaceResolver } from "../../../contracts/ports.js";
import path from "node:path";
import type {
  EngineSetup,
  EngineSetupState,
  EngineProfile,
  ProviderId,
  ModelChoice,
} from "../../../contracts/engine-setup.js";
import { CodexRpc, type RpcOptions } from "./rpc.js";
import {
  privateText,
  readProfile,
  writePrivate,
  selectionSchema,
} from "./profile.js";
import { SetupFailure } from "../../../contracts/engine-setup.js";
interface NativeAccount {
  type?: string;
  email?: string;
  planType?: string;
}
export class CodexSetup implements EngineSetup {
  private rpc: CodexRpc | undefined;
  private starting: Promise<CodexRpc> | undefined;
  private version: string | null = null;
  private loginState: EngineSetupState["login"] = null;
  private loginId: string | undefined;
  private changing = false;
  private verified = new Map<string, number>();
  private verifying = new Map<string, Promise<void>>();
  private modelCache = new Map<
    ProviderId,
    { at: number; models: ModelChoice[] }
  >();
  constructor(
    private readonly options: Omit<RpcOptions, "args"> & {
      profileFile: string;
      legacyKeyFile?: string;
      legacyModel?: string;
      idle: () => Promise<boolean>;
    },
    private readonly transport: typeof fetch = fetch,
  ) {}
  get canRetire() {
    return !this.changing && !this.loginId && !this.starting;
  }
  skills(workspaces: WorkspaceResolver, roots: readonly string[]) {
    return new CodexSkills(
      () => this.native(),
      workspaces,
      roots,
      path.join(this.options.env.CODEX_HOME ?? this.options.cwd, "config.toml"),
      (work) => this.mutation(work),
    );
  }
  skillMutation<T>(work: () => Promise<T>) {
    return this.mutation(work);
  }
  private native(): Promise<CodexRpc> {
    if (this.rpc) return Promise.resolve(this.rpc);
    if (!this.starting)
      this.starting = this.startNative().finally(() => {
        this.starting = undefined;
      });
    return this.starting;
  }
  private async startNative() {
    const rpc = new CodexRpc({
      ...this.options,
      args: [
        "app-server",
        "--stdio",
        "-c",
        'model_provider="openai"',
        "-c",
        'cli_auth_credentials_store="file"',
        "-c",
        "features.apps=false",
        "-c",
        "features.plugins=false",
        "-c",
        "features.multi_agent=false",
      ],
    });
    rpc.onMessage((m) => {
      if (m.id !== undefined) {
        rpc.reject(m.id);
        return;
      }
      if (
        m.method === "account/updated" ||
        m.method === "account/login/completed"
      ) {
        this.quotaEpoch++;
        this.quotaCache = undefined;
      }
      if (m.method === "account/login/completed") {
        const p = m.params as { loginId?: string; success?: boolean };
        if (p.loginId === this.loginId) {
          this.loginState = { status: p.success ? "connected" : "failed" };
          this.loginId = undefined;
          this.modelCache.clear();
        }
      }
    });
    rpc.onFailure(() => {
      if (this.rpc === rpc) this.rpc = undefined;
      if (this.loginId) {
        this.loginState = { status: "failed" };
        this.loginId = undefined;
      }
    });
    try {
      const init = await rpc.call<{ userAgent?: string }>("initialize", {
        clientInfo: { name: "nora_engine_setup", version: "0.1.0" },
        capabilities: { experimentalApi: false },
      });
      rpc.notify("initialized");
      this.version = init.userAgent?.match(/\b\d+\.\d+\.\d+\b/)?.[0] ?? null;
      this.rpc = rpc;
      return rpc;
    } catch {
      await rpc.close();
      throw new SetupFailure("UNAVAILABLE");
    }
  }
  private async account(): Promise<NativeAccount | null> {
    const rpc = await this.native();
    return (
      await rpc.call<{ account: NativeAccount | null }>("account/read", {
        refreshToken: false,
      })
    ).account;
  }
  private quotaEpoch = 0;
  private quotaCache:
    | {
        at: number;
        value: import("../../../contracts/routing.js").ProviderTelemetry;
      }
    | undefined;
  private quotaPending:
    | Promise<import("../../../contracts/routing.js").ProviderTelemetry>
    | undefined;
  async telemetry(provider: ProviderId) {
    if (provider !== "chatgpt" || this.changing || this.loginId)
      return normalizeQuotas(provider, null);
    if (this.quotaCache && Date.now() - this.quotaCache.at < 30000)
      return this.quotaCache.value;
    if (!this.quotaPending)
      this.quotaPending = (async () => {
        const epoch = this.quotaEpoch;
        try {
          const rpc = await this.native();
          const raw = await rpc.call("account/rateLimits/read", {});
          if (epoch !== this.quotaEpoch) return normalizeQuotas(provider, null);
          const value = normalizeQuotas(provider, raw);
          this.quotaCache = { at: Date.now(), value };
          return value;
        } catch {
          return normalizeQuotas(provider, null);
        }
      })().finally(() => {
        this.quotaPending = undefined;
      });
    return this.quotaPending;
  }
  async voiceAccount() {
    const [account, profile] = await Promise.all([
      this.account(),
      readProfile(this.options.profileFile),
    ]);
    const connected = account?.type === "chatgpt";
    return {
      connected,
      busy: this.changing || Boolean(this.loginId),
      model: connected
        ? profile?.provider === "chatgpt"
          ? profile.model
          : ((await this.models("chatgpt"))[0]?.id ?? "")
        : "",
    };
  }
  private keyFile(provider: "openai-api" | "openrouter") {
    return path.join(
      path.dirname(this.options.profileFile),
      provider === "openrouter" ? "openrouter.key" : "openai.key",
    );
  }
  private async credential(provider: "openai-api" | "openrouter") {
    const managed = await privateText(this.keyFile(provider));
    return (
      (
        managed ??
        (provider === "openrouter" && this.options.legacyKeyFile
          ? await privateText(this.options.legacyKeyFile)
          : null)
      )?.trim() ?? null
    );
  }
  private async json(url: string, key?: string) {
    const r = await this.transport(url, {
      headers: key ? { Authorization: "Bearer " + key } : {},
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
    if (!r.ok)
      throw new SetupFailure(
        r.status === 401 || r.status === 403 ? "INVALID_KEY" : "UNAVAILABLE",
      );
    const raw = await r.text();
    if (raw.length > 4 * 1024 * 1024) throw new SetupFailure("UNAVAILABLE");
    return JSON.parse(raw) as { data: unknown };
  }
  private verificationKey(provider: string, key: string) {
    return provider + ":" + createHash("sha256").update(key).digest("hex");
  }
  private async verify(provider: "openai-api" | "openrouter", key: string) {
    const cacheKey = this.verificationKey(provider, key),
      now = Date.now();
    for (const [id, at] of this.verified)
      if (at <= now - 30000) this.verified.delete(id);
    if (this.verified.has(cacheKey)) return;
    let pending = this.verifying.get(cacheKey);
    if (!pending) {
      pending = this.json(
        provider === "openrouter"
          ? "https://openrouter.ai/api/v1/key"
          : "https://api.openai.com/v1/models",
        key,
      )
        .then(() => {
          this.verified.set(cacheKey, Date.now());
        })
        .finally(() => {
          this.verifying.delete(cacheKey);
        });
      this.verifying.set(cacheKey, pending);
    }
    await pending;
  }
  async status(): Promise<EngineSetupState> {
    let available = true;
    const native = this.account().catch(() => {
      available = false;
      return null;
    });
    const [profile, routerKey, apiKey] = await Promise.all([
      readProfile(this.options.profileFile),
      this.credential("openrouter"),
      this.credential("openai-api"),
    ]);
    const [account] = await Promise.all([
      native,
      routerKey
        ? this.verify("openrouter", routerKey).catch(() =>
            this.verified.delete(this.verificationKey("openrouter", routerKey)),
          )
        : Promise.resolve(),
      apiKey
        ? this.verify("openai-api", apiKey).catch(() =>
            this.verified.delete(this.verificationKey("openai-api", apiKey)),
          )
        : Promise.resolve(),
    ]);
    const providers: EngineSetupState["providers"] = [
      {
        id: "chatgpt",
        name: "ChatGPT",
        configured: account?.type === "chatgpt",
        connected: account?.type === "chatgpt",
        ...(account?.type === "chatgpt" && account.email
          ? { email: account.email }
          : {}),
        ...(account?.type === "chatgpt" && account.planType
          ? { plan: account.planType }
          : {}),
      },
      {
        id: "openai-api",
        name: "OpenAI API",
        configured: !!apiKey,
        connected:
          !!apiKey &&
          this.verified.has(this.verificationKey("openai-api", apiKey)),
      },
      {
        id: "openrouter",
        name: "OpenRouter",
        configured: !!routerKey,
        connected:
          !!routerKey &&
          this.verified.has(this.verificationKey("openrouter", routerKey)),
      },
    ];
    const ready =
      available &&
      !!profile &&
      !!providers.find((p) => p.id === profile.provider)?.connected;
    return {
      required: !ready,
      busy: this.changing,
      ready,
      available,
      version: this.version,
      profile,
      providers,
      login: this.loginState,
    };
  }
  private async mutation<T>(work: () => Promise<T>) {
    if (this.changing) throw new SetupFailure("BUSY_RUNS");
    this.changing = true;
    try {
      if (!(await this.options.idle())) throw new SetupFailure("BUSY_RUNS");
      return await work();
    } finally {
      this.changing = false;
    }
  }
  async login() {
    return this.mutation(async () => {
      if (this.loginId) return this.loginState;
      const rpc = await this.native();
      const v = await rpc.call<{
        type: string;
        loginId: string;
        verificationUrl: string;
        userCode: string;
      }>("account/login/start", { type: "chatgptDeviceCode" });
      const url = new URL(v.verificationUrl);
      if (
        v.type !== "chatgptDeviceCode" ||
        url.protocol !== "https:" ||
        url.origin !== "https://auth.openai.com" ||
        !!url.username ||
        !!url.password ||
        !/^[-A-Z0-9]{4,32}$/.test(v.userCode) ||
        !v.loginId
      )
        throw new SetupFailure("UNAVAILABLE");
      this.loginId = v.loginId;
      this.loginState = { status: "pending", url: url.href, code: v.userCode };
      return this.loginState;
    });
  }
  async cancel() {
    if (this.loginId) {
      const rpc = await this.native();
      await rpc.call("account/login/cancel", { loginId: this.loginId });
    }
    this.loginId = undefined;
    this.loginState = { status: "cancelled" };
    return { ok: true };
  }
  async key(provider: "openai-api" | "openrouter", value?: string) {
    const key = value ?? (await this.credential(provider));
    if (!key) throw new SetupFailure("LOGIN_REQUIRED");
    if (!/^[^\s]{16,8192}$/.test(key)) throw new SetupFailure("INVALID_KEY");
    return this.mutation(async () => {
      for (const id of this.verified.keys())
        if (id.startsWith(provider + ":")) this.verified.delete(id);
      await this.verify(provider, key);
      await writePrivate(this.keyFile(provider), key);
      this.modelCache.delete(provider);
      return { ok: true };
    });
  }
  async models(provider: ProviderId, fresh = false): Promise<ModelChoice[]> {
    if (provider === "chatgpt") {
      const a = await this.account();
      if (provider === "chatgpt" ? a?.type !== "chatgpt" : a?.type !== "apiKey")
        throw new SetupFailure("LOGIN_REQUIRED");
    }
    if (fresh) this.modelCache.delete(provider);
    const cache = this.modelCache.get(provider);
    if (cache && cache.at > Date.now() - 60000) return cache.models;
    let result: ModelChoice[] = [];
    if (provider === "chatgpt") {
      const account = await this.account();
      if (
        provider === "chatgpt"
          ? account?.type !== "chatgpt"
          : account?.type !== "apiKey"
      )
        throw new SetupFailure("LOGIN_REQUIRED");
      const rpc = await this.native();
      let cursor: string | undefined;
      for (let page = 0; page < 5; page++) {
        const v = await rpc.call<{
          data: {
            id: string;
            model: string;
            displayName: string;
            supportedReasoningEfforts?: { reasoningEffort: string }[];
            defaultReasoningEffort?: string;
            isDefault?: boolean;
          }[];
          nextCursor?: string | null;
        }>("model/list", {
          modelProvider: "openai",
          limit: 100,
          includeHidden: false,
          ...(cursor ? { cursor } : {}),
        });
        result.push(
          ...v.data.map((m) => ({
            id: m.model,
            name: m.displayName || m.model,
            efforts:
              m.supportedReasoningEfforts?.map((e) => e.reasoningEffort) ?? [],
            defaultEffort: m.defaultReasoningEffort ?? null,
            isDefault: !!m.isDefault,
            source: "codex" as const,
          })),
        );
        if (!v.nextCursor) break;
        cursor = v.nextCursor;
      }
    } else if (provider === "openai-api") {
      const key = await this.credential(provider);
      if (!key) throw new SetupFailure("LOGIN_REQUIRED");
      await this.verify(provider, key);
      const value = await this.json("https://api.openai.com/v1/models", key);
      if (!Array.isArray(value.data)) throw new SetupFailure("UNAVAILABLE");
      const rpc = await this.native();
      const native = await rpc.call<{
        data: {
          model: string;
          displayName: string;
          supportedReasoningEfforts?: { reasoningEffort: string }[];
          defaultReasoningEffort?: string;
          isDefault?: boolean;
        }[];
      }>("model/list", {
        modelProvider: "openai",
        limit: 100,
        includeHidden: false,
      });
      const available = new Set(
        value.data
          .filter(
            (v): v is { id: string } =>
              !!v &&
              typeof v === "object" &&
              "id" in v &&
              typeof v.id === "string",
          )
          .map((v) => v.id),
      );
      result = native.data
        .filter((m) => available.has(m.model))
        .map((m) => ({
          id: m.model,
          name: m.displayName || m.model,
          efforts:
            m.supportedReasoningEfforts?.map((e) => e.reasoningEffort) ?? [],
          defaultEffort: m.defaultReasoningEffort ?? null,
          isDefault: !!m.isDefault,
          source: "provider" as const,
          isFree: false,
          pricing: null,
          tools: null,
          contextWindow: null,
        }));
    } else {
      const key = await this.credential(provider);
      if (!key) throw new SetupFailure("LOGIN_REQUIRED");
      await this.verify(provider, key);
      const value = await this.json("https://openrouter.ai/api/v1/models", key);
      if (!Array.isArray(value.data)) throw new SetupFailure("UNAVAILABLE");
      result = value.data
        .filter(
          (
            m: unknown,
          ): m is {
            id: string;
            name?: string;
            supported_parameters?: string[];
            pricing?: {
              prompt?: string;
              completion?: string;
              [key: string]: string | undefined;
            };
            context_length?: number;
          } =>
            !!m &&
            typeof m === "object" &&
            "id" in m &&
            typeof m.id === "string",
        )
        .map((m) => ({
          id: m.id,
          name: m.name || m.id,
          efforts: m.id === this.options.legacyModel ? ["low"] : [],
          defaultEffort: m.id === this.options.legacyModel ? "low" : null,
          isDefault: m.id === this.options.legacyModel,
          source: "provider" as const,
          isFree:
            m.pricing?.prompt === "0" &&
            m.pricing?.completion === "0" &&
            Object.values(m.pricing).every(
              (v) =>
                v !== undefined &&
                v !== null &&
                v !== "" &&
                Number.isFinite(Number(v)) &&
                Number(v) === 0,
            ),
          pricing:
            m.pricing?.prompt != null &&
            m.pricing?.completion != null &&
            Number.isFinite(Number(m.pricing.prompt)) &&
            Number.isFinite(Number(m.pricing.completion)) &&
            Number(m.pricing.prompt) >= 0 &&
            Number(m.pricing.completion) >= 0
              ? {
                  input: Number(m.pricing.prompt) * 1000000,
                  output: Number(m.pricing.completion) * 1000000,
                }
              : null,
          tools: m.supported_parameters
            ? m.supported_parameters.includes("tools")
            : null,
          contextWindow:
            typeof m.context_length === "number" &&
            Number.isFinite(m.context_length) &&
            m.context_length > 0
              ? m.context_length
              : null,
        }));
      result.sort(
        (a, b) =>
          Number(b.isDefault) - Number(a.isDefault) ||
          Number(b.id.endsWith(":free")) - Number(a.id.endsWith(":free")) ||
          a.name.localeCompare(b.name),
      );
    }
    result = result
      .filter((m) => /^[A-Za-z0-9._:/-]{1,200}$/.test(m.id))
      .slice(0, 1000);
    this.modelCache.set(provider, { at: Date.now(), models: result });
    return result;
  }
  async save(input: Omit<EngineProfile, "version" | "completedAt">) {
    const selected = selectionSchema.parse(input);
    return this.mutation(async () => {
      if (selected.provider === "chatgpt") {
        const account = await (
          await this.native()
        ).call<{ account: NativeAccount | null }>("account/read", {
          refreshToken: true,
        });
        if (account.account?.type !== "chatgpt")
          throw new SetupFailure("LOGIN_REQUIRED");
      }
      const models = await this.models(selected.provider),
        model = models.find((m) => m.id === selected.model);
      if (
        !model ||
        (selected.effort !== null && !model.efforts.includes(selected.effort))
      )
        throw new SetupFailure("MODEL_NOT_AVAILABLE");
      if (this.loginId) await this.cancel();
      await writePrivate(
        this.options.profileFile,
        JSON.stringify({
          ...selected,
          version: 1,
          completedAt: new Date().toISOString(),
        }),
      );
      return this.status();
    });
  }
  async close() {
    await this.cancel().catch(() => {});
    await this.rpc?.close();
    this.rpc = undefined;
  }
}
