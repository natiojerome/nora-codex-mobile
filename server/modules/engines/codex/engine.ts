import { z } from "zod";
import { DomainError } from "../../../contracts/mission.js";
import type { Engine } from "../../../contracts/ports.js";
import { CodexRpc, type RpcOptions, type RpcMessage } from "./rpc.js";
export const codexCapabilities = {
  name: "codex",
  policies: ["read-only", "workspace-write"],
  sessions: true,
  interruption: true,
  nativeSubagents: false,
  interactiveApprovals: false,
} as const;
export interface CodexOptions extends Omit<RpcOptions, "cwd" | "args"> {
  model?: string;
  provider?: string;
  instructions: string;
  effort?: string;
  extraArgs?: string[];
  redact(text: string): string;
}
const threadResponse = z.object({
  thread: z.object({ id: z.string().min(1) }),
});
const turnResponse = z.object({ turn: z.object({ id: z.string().min(1) }) });
const paramsSchema = z
  .object({
    threadId: z.string().optional(),
    turnId: z.string().optional(),
    item: z.record(z.string(), z.unknown()).optional(),
    turn: z.object({ id: z.string(), status: z.string() }).optional(),
  })
  .passthrough();
export class CodexEngine implements Engine {
  readonly capabilities = codexCapabilities;
  constructor(private readonly options: CodexOptions) {}
  async execute(input: Parameters<Engine["execute"]>[0]): Promise<string> {
    const { mission, directory, signal } = input;
    const rpc = new CodexRpc({
      ...this.options,
      cwd: directory,
      args: [
        "app-server",
        "--stdio",
        "-c",
        "features.multi_agent=false",
        "-c",
        "features.apps=false",
        "-c",
        "features.plugins=false",
        "-c",
        "features.memories=false",
        "-c",
        "features.browser_use=false",
        "-c",
        "features.image_generation=false",
        "-c",
        'web_search="disabled"',
        ...(this.options.extraArgs ?? []),
      ],
    });
    let threadId: string | null = null,
      turnId: string | null = null,
      lastText = "",
      eventWork = Promise.resolve();
    let unsupported: DomainError | undefined;
    let resolveDone!: (text: string) => void,
      rejectDone!: (error: Error) => void;
    const done = new Promise<string>((resolve, reject) => {
      resolveDone = resolve;
      rejectDone = reject;
    });
    void done.catch(() => {});
    const removeFailure = rpc.onFailure(rejectDone);
    const abort = () => {
      if (threadId && turnId)
        void rpc.call("turn/interrupt", { threadId, turnId }).catch(() => {});
      rejectDone(new Error("Execution interrupted"));
      void rpc.close();
    };
    const handle = async (message: RpcMessage) => {
      if (message.id !== undefined) {
        if (message.method === "item/permissions/requestApproval")
          rpc.reply(message.id, { permissions: {}, scope: "turn" });
        else if (message.method?.includes("requestApproval"))
          rpc.reply(message.id, { decision: "decline" });
        else if (message.method === "mcpServer/elicitation/request")
          rpc.reply(message.id, { action: "decline" });
        else if (message.method === "item/tool/requestUserInput")
          rpc.reply(message.id, { answers: {} });
        else rpc.reject(message.id);
        await input.onEvent("engine.approvalDenied", {
          method: message.method ?? "unknown",
        });
        unsupported = new DomainError(
          "UNSUPPORTED",
          "Cette version ne traite pas les demandes interactives.",
        );
        rejectDone(unsupported);
        void rpc.close();
        return;
      }
      const parsed = paramsSchema.safeParse(message.params);
      if (!parsed.success) return;
      const p = parsed.data;
      if (p.threadId && threadId && p.threadId !== threadId) return;
      if (message.method === "item/completed" && p.item) {
        if (p.item.type === "agentMessage" && typeof p.item.text === "string")
          lastText = p.item.text;
        if (typeof p.item.type === "string")
          await input.onEvent("engine.itemCompleted", {
            type: p.item.type,
            ...(typeof p.item.exitCode === "number"
              ? { exitCode: p.item.exitCode }
              : {}),
          });
      }
      if (message.method === "turn/completed" && p.turn) {
        if (turnId && p.turn.id !== turnId) return;
        if (p.turn.status === "completed")
          resolveDone(this.options.redact(lastText));
        else rejectDone(new Error("Codex turn did not complete"));
      }
    };
    const removeMessage = rpc.onMessage((message) => {
      eventWork = eventWork.then(() => handle(message)).catch(rejectDone);
    });
    signal.addEventListener("abort", abort, { once: true });
    try {
      if (signal.aborted) throw new Error("Execution interrupted");
      await rpc.call("initialize", {
        clientInfo: { name: "nora_harness", version: "0.1.0" },
        capabilities: { experimentalApi: false },
      });
      rpc.notify("initialized");
      const common = {
        cwd: directory,
        approvalPolicy: "never",
        sandbox: mission.policy,
        developerInstructions: this.options.instructions,
        ...(this.options.model ? { model: this.options.model } : {}),
        ...(this.options.provider
          ? { modelProvider: this.options.provider }
          : {}),
        excludeTurns: true,
      };
      const response = input.checkpoint
        ? await rpc.call("thread/resume", {
            ...common,
            threadId: input.checkpoint.threadId,
          })
        : await rpc.call("thread/start", common);
      threadId = threadResponse.parse(response).thread.id;
      await input.onCheckpoint({ threadId, turnId: null });
      // Native MCP tools can have external effects even with a filesystem read-only policy.
      // Until their authorization/budgets are integrated, refuse configured servers explicitly.
      const mcp = z.object({ data: z.array(z.unknown()) }).parse(
        await rpc.call("mcpServerStatus/list", {
          threadId,
          detail: "toolsAndAuthOnly",
        }),
      );
      if (mcp.data.length)
        throw new DomainError(
          "UNSUPPORTED",
          "Les MCP natifs doivent passer par une politique qualifiée avant exécution.",
        );
      const sandboxPolicy =
        mission.policy === "read-only"
          ? { type: "readOnly", networkAccess: false }
          : {
              type: "workspaceWrite",
              writableRoots: [directory],
              networkAccess: false,
              excludeSlashTmp: true,
              excludeTmpdirEnvVar: true,
            };
      const started = await rpc.call("turn/start", {
        threadId,
        input: [{ type: "text", text: mission.prompt, text_elements: [] }],
        cwd: directory,
        approvalPolicy: "never",
        sandboxPolicy,
        ...(this.options.effort ? { effort: this.options.effort } : {}),
      });
      turnId = turnResponse.parse(started).turn.id;
      await input.onCheckpoint({ threadId, turnId });
      const text = await done;
      await eventWork;
      if (signal.aborted) throw new Error("Execution interrupted");
      if (!text.trim()) throw new Error("No final answer");
      return text;
    } catch (error) {
      throw unsupported ?? error;
    } finally {
      signal.removeEventListener("abort", abort);
      removeMessage();
      removeFailure();
      await rpc.close();
      await eventWork;
    }
  }
}
