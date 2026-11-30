import { createHash } from "node:crypto";
import type { NativeVoice } from "../../../contracts/native-voice.js";
import { VoiceFailure } from "../../../contracts/voice.js";
import { CodexRpc, type RpcOptions } from "./rpc.js";
import { voicePermissions } from "./voice-permissions.js";
import { startNativeVoice } from "./realtime.js";
import { checkExecutionPermissions } from "./permissions.js";
type Reservation = { release(): Promise<void>; lost: AbortSignal };
export class CodexVoice implements NativeVoice {
  private current:
    | {
        id: string;
        hash: string;
        cancelled: boolean;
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
  constructor(
    private readonly options: Omit<RpcOptions, "args"> & {
      account(): Promise<{ connected: boolean; busy: boolean; model: string }>;
      reserve(): Promise<Reservation>;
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
    };
    this.current = current;
    current.timer = setTimeout(() => {
      void this.stop(id).catch(() => {});
    }, 60000);
    current.result = this.open(current, sdp)
      .catch((error) => {
        current.cancelled = true;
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
      void this.stop(current.id).catch(() => {});
    };
    current.lease.lost.addEventListener("abort", lost, { once: true });
    if (current.cancelled || current.lease.lost.aborted)
      throw new VoiceFailure("VOICE_UNAVAILABLE");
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
    rpc.onFailure(lost);
    rpc.onMessage((m) => {
      if (m.id !== undefined) rpc.reject(m.id);
      const item = (m.params as { item?: { type?: string } } | undefined)?.item;
      const forbidden =
        m.method === "item/started" &&
        item?.type &&
        ![
          "userMessage",
          "agentMessage",
          "reasoning",
          "plan",
          "contextCompaction",
        ].includes(item.type);
      if (
        forbidden ||
        ["thread/realtime/error", "thread/realtime/closed"].includes(
          m.method ?? "",
        )
      )
        lost();
    });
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
    const nativeAccount = await rpc.call<{ account: { type: string } | null }>(
      "account/read",
      { refreshToken: false },
    );
    if (nativeAccount.account?.type !== "chatgpt")
      throw new VoiceFailure("VOICE_UNAVAILABLE");
    const servers = await rpc.call<{ data: unknown[] }>(
      "mcpServerStatus/list",
      { limit: 100 },
    );
    if (servers.data.length) throw new VoiceFailure("VOICE_UNAVAILABLE");
    const { thread } = await rpc.call<{ thread: { id: string } }>(
      "thread/start",
      {
        cwd: this.options.cwd,
        model: account.model,
        ephemeral: true,
        permissions: permissions.name,
        approvalPolicy: "never",
        developerInstructions:
          "Dictée uniquement. Aucun outil, aucune commande, aucune délégation.",
      },
    );
    current.thread = thread.id;
    if (current.cancelled) throw new VoiceFailure("VOICE_UNAVAILABLE");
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
      AbortSignal.timeout(20000),
    );
    if (current.cancelled || !result.sdp)
      throw new VoiceFailure("VOICE_UNAVAILABLE");
    return { sdp: result.sdp };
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
    clearTimeout(current.timer);
    current.closing = (async () => {
      await current.rpc?.close();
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
        await current.rpc?.close();
      } finally {
        try {
          await current.lease?.release();
        } finally {
          if (this.current === current) this.current = undefined;
        }
      }
    })();
    return current.cleaning;
  }

  async close() {
    if (this.current) await this.stop(this.current.id);
  }
}
