export type WebhookProtocol = "standard" | "github";
export interface WebhookDraft {
  name: string;
  protocol: WebhookProtocol;
  eventType: string;
  active: boolean;
  archived: boolean;
}
export interface WebhookSource extends WebhookDraft {
  id: string;
  version: number;
  keyVersion: number;
}
export interface WebhookReceipt {
  id: string;
  externalId: string;
  eventType: string;
  resourceId: string | null;
  eventId: string | null;
  status: "received" | "ignored";
  reason: string | null;
  createdAt: string;
}
export type WebhookErrorCode =
  | "AUTH"
  | "INVALID"
  | "CONFLICT"
  | "NOT_FOUND"
  | "DISABLED"
  | "RATE_LIMIT"
  | "UNAVAILABLE";
export class WebhookFailure extends Error {
  constructor(readonly code: WebhookErrorCode) {
    super(code);
  }
}
export interface VerifiedWebhook {
  externalId: string;
  eventType: string;
  resourceId: string | null;
  fingerprint: string;
}
export interface WebhookKeys {
  key(id: string, generation: number, protocol: WebhookProtocol): string;
  verify(
    protocol: WebhookProtocol,
    key: string,
    raw: Uint8Array,
    headers: Record<string, string | undefined>,
    now: Date,
  ): VerifiedWebhook;
}
export interface Webhooks {
  list(owner: string): Promise<WebhookSource[]>;
  get(
    owner: string,
    id: string,
  ): Promise<{ source: WebhookSource; receipts: WebhookReceipt[] }>;
  put(
    owner: string,
    id: string,
    version: number,
    value: WebhookDraft,
  ): Promise<WebhookSource>;
  rotate(
    owner: string,
    id: string,
    version: number,
    operationId: string,
  ): Promise<{ source: WebhookSource; secret: string }>;
  receive(
    id: string,
    raw: Uint8Array,
    headers: Record<string, string | undefined>,
    now?: Date,
  ): Promise<{
    receiptId: string;
    eventId: string | null;
    duplicate: boolean;
    status: "received" | "ignored";
  }>;
}
