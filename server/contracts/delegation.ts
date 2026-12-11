import type { Claim, Mission, MissionStatus } from "./mission.js";
export interface DelegationStep {
  agentId: string;
  objective: string;
  context?: string | undefined;
}
export interface SpecialistIdentity {
  toolGrantVersion?: 1;
  toolGrants?: import("./tool-capabilities.js").ToolGrant[];
  toolServices?: string[];
  avatar?: import("./team.js").AgentPortrait;
  freeRoute?: boolean;
  id: string;
  name: string;
  role: string;
}
export interface SpecialistSnapshot extends SpecialistIdentity {
  instructions: string;
  skills: string[];
}
export type DelegationPhase = "planned" | "waiting" | "ready";
export interface DelegationContext {
  currentWorkPlan?: import("./work-plan.js").WorkPlan | null;
  workPlan?: import("./work-plan.js").WorkPlan | null;
  parentId: string | null;
  specialist: SpecialistIdentity | null;
  phase: DelegationPhase | null;
  steps: {
    id: string;
    agentId: string;
    name: string;
    role: string;
    objective: string;
    engine?: import("./mission.js").EngineSelection | null;
    status: MissionStatus;
    result: string | null;
    resultTruncated: boolean;
    errorCode: string | null;
  }[];
}
export interface Delegation {
  readWorkPlans?(
    missionId: string,
    planId?: string,
    before?: string,
  ): Promise<Record<string, unknown>>;
  workPlanHistory?(
    sessionId: string,
    planId: string,
    before?: number,
  ): Promise<{
    items: {
      revision: number;
      missionId: string;
      plan: import("./work-plan.js").WorkPlan;
      createdAt: string;
    }[];
    next: number | null;
  }>;
  workPlans?(
    sessionId: string,
    before?: string,
  ): Promise<{
    items: import("./work-plan.js").WorkPlan[];
    next: string | null;
  }>;
  updateWorkPlan?(
    mission: Mission,
    expectedRevision: number,
    input: import("./work-plan.js").WorkPlanInput,
    planId?: string,
    amend?: boolean,
  ): Promise<import("./work-plan.js").WorkPlan>;
  plan(
    mission: Mission,
    steps: DelegationStep[],
  ): Promise<{ accepted: true; steps: number }>;
  yield(claim: Claim): Promise<boolean>;
  context(id: string): Promise<DelegationContext>;
}
