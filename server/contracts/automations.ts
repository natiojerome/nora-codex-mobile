import type { EngineSelection, MissionSubmission } from "./mission.js";
export interface Schedule {
  frequency:
    "half_hourly" | "hourly" | "daily" | "weekdays" | "weekly" | "monthly";
  timezone: string;
  time?: string | undefined;
  minute?: number | undefined;
  weekday?: number | undefined;
  dayOfMonth?: number | undefined;
}
export interface AutomationDraft {
  name: string;
  prompt: string;
  sessionId: string;
  schedule: Schedule | null;
  action:
    | { kind: "agent"; engine: EngineSelection }
    | { kind: "script"; scriptId: "workspace-summary" };
  active: boolean;
  archived: boolean;
  notify: boolean;
}
export interface Automation extends AutomationDraft {
  id: string;
  version: number;
  workspace: string;
  nextAt: string | null;
  upcoming?: string[];
  unread: number;
}
export interface AutomationRun {
  id: string;
  taskId: string;
  scheduledAt: string;
  version: number;
  status: string;
  reason: string | null;
  missionId: string | null;
  result: string | null;
  errorCode: string | null;
  createdAt: string;
  seenAt: string | null;
}
export interface PendingAutomation {
  id: string;
  owner: string;
  taskId: string;
  definition: AutomationDraft & { workspace: string };
}
export interface Automations {
  list(owner: string): Promise<Automation[]>;
  get(
    owner: string,
    id: string,
    before?: string,
  ): Promise<{ task: Automation; runs: AutomationRun[]; next?: string | null }>;
  put(
    owner: string,
    id: string,
    version: number,
    value: AutomationDraft,
  ): Promise<Automation>;
  run(owner: string, id: string, key: string): Promise<{ id: string }>;
  seen(owner: string, id: string, allForTask?: boolean): Promise<{ ok: true }>;
}
export interface AutomationOutbox {
  tick(now?: Date): Promise<number>;
  pending(): Promise<PendingAutomation[]>;
  block(id: string, code: string): Promise<void>;
}
export type AutomationSubmit = (
  owner: string,
  key: string,
  input: MissionSubmission,
) => Promise<unknown>;
