import { createHash } from "node:crypto";
import type {
  EngineCapabilities,
  MissionStore,
  WorkspaceResolver,
} from "../contracts/ports.js";
import type { MissionInput } from "../contracts/mission.js";
import { validateMission, type RuntimePolicy } from "../core/policy.js";
export class Missions {
  constructor(
    private readonly store: MissionStore,
    private readonly workspaces: WorkspaceResolver,
    private readonly limits: RuntimePolicy,
    readonly engine: EngineCapabilities,
  ) {}
  async submit(key: string, input: MissionInput) {
    validateMission(input, this.limits, this.engine);
    await this.workspaces.resolve(input.workspace);
    const fingerprint = createHash("sha256")
      .update(
        JSON.stringify({
          workspace: input.workspace,
          prompt: input.prompt,
          sessionId: input.sessionId ?? null,
          policy: input.policy,
          maxAttempts: input.maxAttempts,
          ...(input.engine ? { engine: input.engine } : {}),
          ...(input.displayPrompt
            ? { displayPrompt: input.displayPrompt }
            : {}),
        }),
      )
      .digest("hex");
    return this.store.submit(key, fingerprint, input);
  }
  async createSession(
    id: string,
    workspace: string,
    engine?: import("../contracts/mission.js").EngineSelection,
    project?: import("../contracts/project-workspaces.js").ProjectContext,
  ) {
    await this.workspaces.resolve(workspace);
    return this.store.createSession(id, workspace, engine, project);
  }
  session(id: string) {
    return this.store.session(id);
  }
  updateSession(
    id: string,
    patch: {
      title?: string;
      engine?: import("../contracts/mission.js").EngineSelection;
    },
  ) {
    return this.store.updateSession(id, patch);
  }
  get(id: string) {
    return this.store.get(id);
  }
  list(after: string | undefined, limit: number, sessionId?: string) {
    return this.store.list(after, limit, sessionId);
  }
  sessions(after: string | undefined, limit: number, projectId?: string) {
    return this.store.sessions(after, limit, projectId);
  }
  events(id: string, after: number, limit: number) {
    return this.store.events(id, after, limit);
  }
  cancel(id: string) {
    return this.store.requestCancellation(id);
  }
  retry(
    id: string,
    version: number,
    key: string,
    resolution: "safe-replay" | "effects-accounted-for",
  ) {
    return this.store.retry(id, version, key, resolution);
  }
  reconcile(
    id: string,
    version: number,
    key: string,
    outcome: { status: "succeeded"; result: string } | { status: "cancelled" },
  ) {
    return this.store.reconcile(id, version, key, outcome);
  }
}
