import type { DataMethod } from "./remote-data.js";
export interface SharedStatus {
  automatic?: boolean;
  publishedMessages?: number;
  enabled: boolean;
  remoteId: string | null;
  published: number;
  lastPublishedAt: string | null;
  error: string | null;
}
export interface SharedClaim {
  sessionId: string;
  accountId: string;
  token: string;
  job: {
    id: string;
    part?: "exchange" | "user" | "assistant" | "metadata";
    metadata?: { title: string; projectRef: Record<string, unknown> | null };
    method: DataMethod;
    args: Record<string, unknown>;
    answer: string | null;
    expectedSequence: number;
  };
}
export type SharedTransition =
  | { kind: "created"; remoteId: string }
  | {
      kind: "stage";
      method: DataMethod;
      args: Record<string, unknown>;
      sequence?: number;
    }
  | { kind: "published"; sequence: number }
  | {
      kind: "metadata";
      title: string;
      projectRef: Record<string, unknown> | null;
    };
export interface SharedConversations {
  read(sessionId: string, accountId: string): Promise<SharedStatus>;
  configure(
    sessionId: string,
    accountId: string,
    enabled: boolean,
  ): Promise<SharedStatus>;
  claim(): Promise<SharedClaim | null>;
  advance(claim: SharedClaim, transition: SharedTransition): Promise<void>;
  failed(claim: SharedClaim, code: string): Promise<void>;
}
