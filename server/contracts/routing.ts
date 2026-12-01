import type { EngineSelection, Mission } from "./mission.js";
import type { DelegationStep } from "./delegation.js";
export type AgentRouting =
  | { mode: "inherit" }
  | { mode: "fixed"; engine: EngineSelection }
  | { mode: "free" };
export interface RoutingLimits {
  readOnlyMaxAttempts?: number | undefined;
  apiAttemptsPerDay: number | null;
  allowPaidRouting: boolean;
}
export interface RoutingPlan {
  version: number;
  engines: {
    engine: EngineSelection;
    paidRoute: boolean;
    requiresFree?: boolean;
  }[];
}
export type ResolveRoutingPlan = (
  mission: Mission,
  steps: DelegationStep[],
) => Promise<RoutingPlan>;
export interface QuotaWindow {
  minutes: number;
  remainingPercent: number;
  resetsAt: string | null;
}
export interface ProviderTelemetry {
  provider: string;
  available: boolean;
  fetchedAt: string;
  limits: { id: string; name: string | null; windows: QuotaWindow[] }[];
}
