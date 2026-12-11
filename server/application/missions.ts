import { DomainError } from "../contracts/mission.js";
import { createHash } from "node:crypto";
import type {
  EngineCapabilities,
  MissionStore,
  WorkspaceResolver,
} from "../contracts/ports.js";
import type {
  MissionSubmission,
  ExecutionPolicy,
} from "../contracts/mission.js";
import {
  validateMission,
  validateExecutionPolicy,
  type RuntimePolicy,
} from "../core/policy.js";
export class Missions {
  constructor(
    private readonly store: MissionStore,
    private readonly workspaces: WorkspaceResolver,
    private readonly limits: RuntimePolicy,
    readonly engine: EngineCapabilities,
  ) {}
  async submit(key: string, input: MissionSubmission) {
    validateMission(
      { ...input, policy: input.policy ?? "read-only" },
      this.limits,
      this.engine,
    );
    await this.workspaces.resolve(input.workspace);
    const fingerprint = createHash("sha256")
      .update(
        JSON.stringify({
          ...(input.automationRunId
            ? {
                automationRunId: input.automationRunId,
                ...(input.scriptId ? { scriptId: input.scriptId } : {}),
              }
            : {}),
          workspace: input.workspace,
          prompt: input.prompt,
          sessionId: input.sessionId ?? null,
          policy: input.policy ?? null,
          maxAttempts: input.maxAttempts,
          ...(input.engine ? { engine: input.engine } : {}),
          ...(input.displayPrompt
            ? { displayPrompt: input.displayPrompt }
            : {}),
        }),
      )
      .digest("hex");
    return this.store.submit(key, fingerprint, input, this.availablePolicies());
  }
  availablePolicies() {
    return this.engine.policies.filter(
      (p) => p === "read-only" || this.limits.allowWorkspaceWrite,
    );
  }
  async executionPreferences() {
    return {
      maxAttempts: this.limits.maxAttempts,
      defaultPolicy: await this.store.executionPolicy(),
      availablePolicies: this.availablePolicies(),
    };
  }
  async setExecutionPolicy(policy: ExecutionPolicy) {
    validateExecutionPolicy(policy, this.limits, this.engine);
    await this.store.setExecutionPolicy(policy);
    return this.executionPreferences();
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
  async updateSession(
    id: string,
    patch: {
      policy?: ExecutionPolicy | null;
      binding?: {
        workspace: string;
        project: import("../contracts/project-workspaces.js").ProjectContext;
      };
      title?: string;
      engine?: import("../contracts/mission.js").EngineSelection;
    },
  ) {
    if (patch.binding) await this.workspaces.resolve(patch.binding.workspace);
    if (patch.policy)
      validateExecutionPolicy(patch.policy, this.limits, this.engine);
    return this.store.updateSession(id, patch);
  }
  async get(id: string) {
    const value = await this.store.get(id);
    const origin = value.parentMissionId
      ? await this.store.get(value.parentMissionId)
      : value;
    await this.store.session(origin.sessionId);
    return value;
  }
  list(after: string | undefined, limit: number, sessionId?: string) {
    return this.store.list(after, limit, sessionId);
  }
  sessions(
    after: string | undefined,
    limit: number,
    projectId?: string,
    trash = false,
    archived?: boolean,
  ) {
    return this.store.sessions(after, limit, projectId, trash, archived);
  }
  async events(id: string, after: number, limit: number) {
    await this.get(id);
    return this.store.events(id, after, limit);
  }
  async cancel(id: string) {
    await this.get(id);
    return this.store.requestCancellation(id);
  }
  async retry(
    id: string,
    version: number,
    key: string,
    resolution: "safe-replay" | "effects-accounted-for" | "continue",
  ) {
    const mission = await this.get(id);
    validateExecutionPolicy(mission.policy, this.limits, this.engine);
    if (resolution === "continue" && !this.engine.sessions)
      throw new DomainError(
        "UNSUPPORTED",
        "Ce moteur ne prend pas en charge la reprise d’une conversation.",
      );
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
