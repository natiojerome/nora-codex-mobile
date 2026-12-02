export type NotificationKind = "completed" | "failed" | "attention" | "test";
export interface NotificationItem {
  id: string;
  seq: string;
  kind: NotificationKind;
  sessionId: string | null;
  missionId: string | null;
  title: string;
  status: string | null;
  createdAt: string;
  readAt: string | null;
}
export interface NotificationPreferences {
  completed: boolean;
  failed: boolean;
  attention: boolean;
  pushEnabled: boolean;
}
export interface PushSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}
export interface PushJob {
  id: string;
  token: string;
  owner: string;
  browserHash: string;
  subscription: PushSubscription;
  notificationId: string;
}
export type PushOutcome =
  "accepted" | "gone" | "retry" | "rejected" | "stale" | "skipped";
export interface Notifications {
  list(
    owner: string,
    before?: string,
    unreadOnly?: boolean,
  ): Promise<{
    items: NotificationItem[];
    unread: number;
    next: string | null;
    through: string;
  }>;
  get(owner: string, id: string): Promise<NotificationItem>;
  seen(owner: string, id: string): Promise<{ ok: true }>;
  seenThrough(owner: string, seq: string): Promise<{ ok: true }>;
  preferences(
    owner: string,
  ): Promise<{ version: number; value: NotificationPreferences }>;
  savePreferences(
    owner: string,
    version: number,
    value: NotificationPreferences,
  ): Promise<unknown>;
  browser(
    owner: string,
    hash: string,
  ): Promise<{
    active: boolean;
    devices: number;
    expiresAt: string | null;
    lastTest: string | null;
  }>;
  subscribe(
    owner: string,
    hash: string,
    expiresAt: string,
    value: PushSubscription,
    version: number,
  ): Promise<{ ok: true }>;
  unsubscribe(owner: string, hash: string): Promise<{ ok: true }>;
  test(owner: string, hash: string, id: string): Promise<{ id: string }>;
  ready(id: string, token: string): Promise<boolean>;
  claim(): Promise<PushJob[]>;
  finish(
    id: string,
    token: string,
    outcome: PushOutcome,
    retryAfter?: number,
  ): Promise<{ ok: true }>;
}

export interface PushSender {
  send(job: PushJob): Promise<{ outcome: PushOutcome; retryAfter?: number }>;
}
