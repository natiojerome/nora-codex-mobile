import { createHash } from "node:crypto";
import type { NativeVoice } from "../../../contracts/native-voice.js";
import { VoiceFailure } from "../../../contracts/voice.js";
import { CodexRpc, type RpcOptions, type RpcMessage } from "./rpc.js";
import { voicePermissions } from "./voice-permissions.js";
import { startNativeVoice } from "./realtime.js";
import { checkExecutionPermissions } from "./permissions.js";
import { retireVoiceThread } from "./voice-retirement.js";
type Reservation = { release(): Promise<void>; lost: AbortSignal };
export class CodexVoice implements NativeVoice {
  private current:
    | {
        id: string;
        hash: string;
        cancelled: boolean;
        controller: AbortController;
        successful?: boolean;
        broken?: boolean;
        turn?: string | undefined;
        rpc?: CodexRpc;
        lease?: Reservation;
        thread?: string;
        result?: Promise<{ sdp: string }>;
        timer?: ReturnType<typeof setTimeout>;
        closing?: Promise<void>;
        cleaning?: Promise<void>;
      }
    | undefined;
  private cancelled = new Map<string, number>();
  private idleRpc: CodexRpc | undefined;
  private idleTimer: ReturnType<typeof setTimeout> | undefined;
  private cooling: Promise<void> = Promise.resolve();
  private closed = false;
  constructor(
    private readonly options: Omit<RpcOptions, "args"> & {
      account(): Promise<{ connected: boolean; busy: boolean; model: string }>;
      reserve(): Promise<Reservation>;
      idleMs?: number;
      retirementMs?: number;
      timing?(data: {
        reused: boolean;
        preparationMs: number;
        negotiationMs: number;
      }): void;
    },
  ) {}
  get active() {
    return Boolean(this.current);
  }
  async status() {
    const account = await this.options.account();
    return {
      available: account.connected && !account.busy,
      engine: "Voix Codex · ChatGPT",
      maxSeconds: 30,
    };
  }
  async start(id: string, sdp: string) {
    if (this.closed) throw new VoiceFailure("VOICE_UNAVAILABLE");
    if (
      !/^[0-9a-f-]{36}$/i.test(id) ||
      !sdp.startsWith("v=0") ||
      sdp.length > 65536
    )
      throw new VoiceFailure("VOICE_INVALID");
    const hash = createHash("sha256").update(sdp).digest("hex");
    if ((this.cancelled.get(id) ?? 0) > Date.now())
      throw new VoiceFailure("VOICE_UNAVAILABLE");
    if (this.current) {
      if (
        this.current.id === id &&
        this.current.hash === hash &&
        this.current.result
      )
        return this.current.result;
      throw new VoiceFailure("VOICE_BUSY");
    }
    const current: NonNullable<CodexVoice["current"]> = {
      id,
      hash,
      cancelled: false,
      controller: new AbortController(),
    };
    this.current = current;
    current.timer = setTimeout(() => {
      void this.stop(id).catch(() => {});
    }, 60000);
    current.result = this.open(current, sdp)
      .then((result) => {
        current.successful = true;
        return result;
      })
      .catch((error) => {
        current.cancelled = true;
        current.broken = true;
        throw error instanceof VoiceFailure
          ? error
          : new VoiceFailure("VOICE_UNAVAILABLE");
      })
      .finally(async () => {
        if (current.cancelled) await this.cleanup(current);
      });
    return current.result;
  }
  private async open(current: NonNullable<CodexVoice["current"]>, sdp: string) {
    const account = await this.options.account();
    if (!account.connected) throw new VoiceFailure("VOICE_UNAVAILABLE");
    if (account.busy) throw new VoiceFailure("VOICE_BUSY");
    current.lease = await this.options.reserve();
    const lost = () => {
      current.broken = true;
      void current.rpc?.close();
      if (this.idleRpc === current.rpc) void this.cool();
      void this.stop(current.id).catch(() => {});
    };
    current.lease.lost.addEventListener("abort", lost, { once: true });
    if (current.cancelled || current.lease.lost.aborted)
      throw new VoiceFailure("VOICE_UNAVAILABLE");
    const started = performance.now();
    await this.cooling;
    if (current.cancelled) throw new VoiceFailure("VOICE_UNAVAILABLE");
    const reused = Boolean(this.idleRpc);
    clearTimeout(this.idleTimer);
    const rpc = this.idleRpc ?? (await this.createRpc(current));
    this.idleRpc = undefined;
    current.rpc = rpc;
    if (current.cancelled) throw new VoiceFailure("VOICE_UNAVAILABLE");
    // Fresh auth check even when the process has survived a previous capture.
    if (reused) {
      const auth = await rpc.call<{ account: { type: string } | null }>(
        "account/read",
        { refreshToken: false },
      );
      if (auth.account?.type !== "chatgpt")
        throw new VoiceFailure("VOICE_UNAVAILABLE");
    }
    const permissions = voicePermissions(
      this.options.env.CODEX_HOME ?? this.options.cwd,
      this.options.cwd,
    );
    const { thread } = await rpc.call<{ thread: { id: string } }>(
      "thread/start",
      {
        cwd: this.options.cwd,
        model: account.model,
        ephemeral: true,
        config: { thread_unload_delay_secs: 0 },
        permissions: permissions.name,
        approvalPolicy: "never",
        developerInstructions:
          "Dictée uniquement. Aucun outil, aucune commande, aucune délégation.",
      },
    );
    current.thread = thread.id;
    if (current.cancelled) throw new VoiceFailure("VOICE_UNAVAILABLE");
    const prepared = performance.now();
    const result = await startNativeVoice(
      rpc,
      {
        threadId: thread.id,
        version: "v3",
        outputModality: "audio",
        transport: { type: "webrtc", sdp },
        clientManagedHandoffs: true,
        includeStartupContext: false,
        prompt:
          "Transcris fidèlement la parole française. La demande sera envoyée séparément par Nora. Ne déclenche aucune action.",
      },
      AbortSignal.any([current.controller.signal, AbortSignal.timeout(20000)]),
    );
    if (current.cancelled || !result.sdp)
      throw new VoiceFailure("VOICE_UNAVAILABLE");
    this.options.timing?.({
      reused,
      preparationMs: Math.round(prepared - started),
      negotiationMs: Math.round(performance.now() - prepared),
    });
    return { sdp: result.sdp };
  }
  private async createRpc(current: NonNullable<CodexVoice["current"]>) {
    const permissions = voicePermissions(
      this.options.env.CODEX_HOME ?? this.options.cwd,
      this.options.cwd,
    );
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
        "features.in_app_voice=true",
        "-c",
        "features.apps=false",
        "-c",
        "features.plugins=false",
        "-c",
        "features.multi_agent=false",
        "-c",
        "features.shell_tool=false",
        "-c",
        "features.unified_exec=false",
        "-c",
        'web_search="disabled"',
        ...permissions.args,
      ],
    });
    current.rpc = rpc;
    rpc.onFailure(() => this.failed(rpc));
    rpc.onMessage((message) => this.message(rpc, message));
    try {
      await rpc.call("initialize", {
        clientInfo: { name: "nora_voice", version: "0.1.0" },
        capabilities: { experimentalApi: true },
      });
      rpc.notify("initialized");
      checkExecutionPermissions(
        await rpc.call("config/read", {
          cwd: this.options.cwd,
          includeLayers: false,
        }),
        permissions,
      );
      const nativeAccount = await rpc.call<{
        account: { type: string } | null;
      }>("account/read", { refreshToken: false });
      if (nativeAccount.account?.type !== "chatgpt")
        throw new VoiceFailure("VOICE_UNAVAILABLE");
      const servers = await rpc.call<{ data: unknown[] }>(
        "mcpServerStatus/list",
        { limit: 100 },
      );
      if (servers.data.length) throw new VoiceFailure("VOICE_UNAVAILABLE");
      return rpc;
    } catch (error) {
      await rpc.close();
      throw error;
    }
  }
  private failed(rpc: CodexRpc) {
    const current = this.current;
    if (current?.rpc === rpc && !current.cancelled) {
      current.broken = true;
      void this.stop(current.id).catch(() => {});
    } else if (this.idleRpc === rpc) void this.cool();
  }
  private message(rpc: CodexRpc, message: RpcMessage) {
    if (message.id !== undefined) rpc.reject(message.id);
    const current = this.current;
    const p = message.params as
      | { threadId?: string; turn?: { id?: string }; item?: { type?: string } }
      | undefined;
    // A supposedly empty warm process must never continue a previous capture.
    if (
      this.idleRpc === rpc &&
      /^(turn\/|item\/|thread\/realtime\/)/.test(message.method ?? "")
    ) {
      void this.cool();
      return;
    }
    if (
      !current ||
      current.rpc !== rpc ||
      (p?.threadId && p.threadId !== current.thread)
    )
      return;
    if (message.method === "turn/started") current.turn = p?.turn?.id;
    if (message.method === "turn/completed") current.turn = undefined;
    const forbidden =
      message.method === "item/started" &&
      p?.item?.type &&
      ![
        "userMessage",
        "agentMessage",
        "reasoning",
        "plan",
        "contextCompaction",
      ].includes(p.item.type);
    if (message.method === "thread/realtime/closed" && current.successful) {
      // The frontend owns WebRTC and can close its session just before POST stop.
      if (!current.cancelled) void this.stop(current.id).catch(() => {});
    } else if (
      forbidden ||
      ["thread/realtime/error", "thread/realtime/closed"].includes(
        message.method ?? "",
      )
    )
      this.failed(rpc);
  }
  /** Called before account/provider/skills mutations, and after the short idle TTL. */
  async cool() {
    clearTimeout(this.idleTimer);
    const rpc = this.idleRpc;
    this.idleRpc = undefined;
    if (rpc) this.cooling = this.cooling.then(() => rpc.close());
    await this.cooling;
  }
  async isActive(id: string) {
    return this.current?.id === id && !this.current.cancelled;
  }
  async stop(id: string) {
    this.cancelled.set(id, Date.now() + 90000);
    if (this.cancelled.size > 256)
      this.cancelled.delete(this.cancelled.keys().next().value!);
    const current = this.current;
    if (!current || current.id !== id) return;
    if (current.closing) return current.closing;
    current.cancelled = true;
    current.controller.abort();
    clearTimeout(current.timer);
    current.closing = (async () => {
      if (current.broken || !current.successful) await current.rpc?.close();
      await current.result?.catch(() => {});
      await this.cleanup(current);
    })();
    return current.closing;
  }
  private cleanup(current: NonNullable<CodexVoice["current"]>) {
    if (current.cleaning) return current.cleaning;
    clearTimeout(current.timer);
    current.cleaning = (async () => {
      try {
        const rpc = current.rpc;
        let reusable = Boolean(
          rpc && current.successful && !current.broken && !this.closed,
        );
        if (reusable && rpc && current.thread) {
          try {
            await retireVoiceThread(
              rpc,
              current.thread,
              () => current.turn,
              this.options.retirementMs,
            );
          } catch {
            reusable = false;
          }
        } else reusable = false;
        if (current.broken || this.closed) reusable = false;
        if (reusable && rpc) {
          this.idleRpc = rpc;
          this.idleTimer = setTimeout(() => {
            void this.cool();
          }, this.options.idleMs ?? 120000);
          this.idleTimer.unref();
        } else await rpc?.close();
      } finally {
        try {
          try {
            await current.lease?.release();
          } catch (error) {
            await this.cool();
            throw error;
          }
        } finally {
          if (this.current === current) this.current = undefined;
        }
      }
    })();
    return current.cleaning;
  }

  async close() {
    this.closed = true;
    if (this.current) await this.stop(this.current.id);
    await this.cool();
  }
}
