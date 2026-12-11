import { ToolOutcomeUnknown } from "../contracts/agent-tool.js";
import { ProviderFailure } from "../core/routing.js";
import { randomUUID } from "node:crypto";
import type {
  Engine,
  MissionStore,
  WorkspaceResolver,
} from "../contracts/ports.js";
import { DomainError } from "../contracts/mission.js";
export interface WorkerOptions {
  capacity: number;
  leaseSeconds: number;
  heartbeatMs: number;
  /** Optional total duration; zero leaves active work running until it finishes or is stopped. */
  missionTimeoutMs: number;
}
export class Worker {
  readonly id = randomUUID();
  constructor(
    private readonly store: MissionStore,
    private readonly engine: Engine,
    private readonly workspaces: WorkspaceResolver,
    private readonly options: WorkerOptions,
    private readonly delegation?: Pick<
      import("../contracts/delegation.js").Delegation,
      "yield"
    >,
  ) {}
  async once(shutdown: AbortSignal): Promise<boolean> {
    if (shutdown.aborted) return false;
    const claim = await this.store.claim(
      this.id,
      this.options.capacity,
      this.options.leaseSeconds,
    );
    if (!claim) return false;
    const controller = new AbortController();
    let leaseLost = false,
      cancelled = false,
      timeout = false;
    const stop = () => controller.abort();
    shutdown.addEventListener("abort", stop, { once: true });
    const deadline =
      this.options.missionTimeoutMs > 0
        ? setTimeout(() => {
            timeout = true;
            controller.abort();
          }, this.options.missionTimeoutMs)
        : undefined;
    // No overlapping heartbeat queries; losing authority interrupts the engine immediately.
    let heartbeatWork: Promise<void> = Promise.resolve();
    let ticking = false;
    const heartbeat = setInterval(() => {
      if (ticking) return;
      ticking = true;
      heartbeatWork = this.store
        .heartbeat(claim, this.options.leaseSeconds)
        .then((state) => {
          if (state.cancelRequested) {
            cancelled = true;
            controller.abort();
          }
        })
        .catch(() => {
          leaseLost = true;
          controller.abort();
        })
        .finally(() => {
          ticking = false;
        });
    }, this.options.heartbeatMs);
    try {
      if (shutdown.aborted) controller.abort();
      if (await this.delegation?.yield(claim)) return true;
      const directory = await this.workspaces.resolve(claim.mission.workspace);
      const result = await this.engine.execute({
        mission: claim.mission,
        directory,
        checkpoint: claim.checkpoint,
        signal: controller.signal,
        onCheckpoint: (value) => this.store.checkpoint(claim, value),
        onEvent: (kind, data) => this.store.record(claim, kind, data),
      });
      clearInterval(heartbeat);
      await heartbeatWork;
      if (leaseLost) return true;
      if (controller.signal.aborted) throw new Error("Interrupted");
      if (await this.delegation?.yield(claim)) return true;
      await this.store.finish(claim, { status: "succeeded", result });
    } catch (error) {
      clearInterval(heartbeat);
      await heartbeatWork;
      if (leaseLost) return true;
      const code =
        error instanceof ToolOutcomeUnknown
          ? "EXTERNAL_TOOL_OUTCOME_UNKNOWN"
          : error instanceof ProviderFailure
            ? error.kind
            : error instanceof DomainError
              ? error.code
              : cancelled
                ? "CANCEL_REQUESTED"
                : timeout
                  ? "TIMEOUT"
                  : shutdown.aborted
                    ? "WORKER_STOPPED"
                    : "ENGINE_FAILED";
      try {
        await this.store.finish(claim, {
          status:
            error instanceof ToolOutcomeUnknown ||
            claim.mission.policy !== "read-only"
              ? "needs_reconciliation"
              : cancelled
                ? "cancelled"
                : "failed",
          errorCode: code,
        });
      } catch (error) {
        if (!(error instanceof DomainError && error.code === "LEASE_LOST"))
          throw error;
      }
    } finally {
      clearInterval(heartbeat);
      clearTimeout(deadline);
      shutdown.removeEventListener("abort", stop);
      await heartbeatWork;
    }
    return true;
  }
}
