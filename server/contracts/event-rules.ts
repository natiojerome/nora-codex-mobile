export type CompletionStatus = "succeeded" | "failed" | "cancelled";
export interface EventRuleDraft {
  name: string;
  source: { kind: "conversation" | "task"; id: string };
  status: CompletionStatus;
  targetTaskId: string;
  cooldownSeconds: number;
  active: boolean;
  archived: boolean;
}
export interface EventRule extends EventRuleDraft {
  id: string;
  version: number;
  armedAt: string;
  lastTriggeredAt: string | null;
}
export interface DomainEvent {
  specversion: "1.0";
  id: string;
  source: "urn:nora:missions";
  type: `nora.mission.${CompletionStatus}`;
  subject: string;
  time: string;
  datacontenttype: "application/json";
  data: {
    missionId: string;
    sessionId: string;
    taskId: string | null;
    status: CompletionStatus;
    attempt: number;
    rootId: string;
    taskPath: string[];
  };
}
export interface EventDelivery {
  event: DomainEvent;
  ruleVersion: number;
  status: "enqueued" | "ignored";
  reason: string | null;
  runId: string | null;
  runStatus: string | null;
  createdAt: string;
}
export interface EventRules {
  list(owner: string): Promise<EventRule[]>;
  get(
    owner: string,
    id: string,
  ): Promise<{ rule: EventRule; deliveries: EventDelivery[] }>;
  put(
    owner: string,
    id: string,
    version: number,
    value: EventRuleDraft,
  ): Promise<EventRule>;
}
export interface EventRouter {
  route(now?: Date): Promise<number>;
}
