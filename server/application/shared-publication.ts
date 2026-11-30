import { randomUUID } from "node:crypto";
import { DataFailure, type RemoteData } from "../contracts/remote-data.js";
import { DomainError } from "../contracts/mission.js";
import type { SharedConversations } from "../contracts/shared-conversations.js";
import { nextPublication } from "../core/shared-conversations.js";
export class SharedPublication {
  constructor(
    private readonly store: SharedConversations,
    private readonly dataFor: (accountId: string) => Promise<RemoteData | null>,
  ) {}
  async once() {
    const claim = await this.store.claim();
    if (!claim) return false;
    try {
      const data = await this.dataFor(claim.accountId);
      if (!data) throw new DataFailure("DATA_CONNECTION_REQUIRED");
      if (
        new TextEncoder().encode(JSON.stringify(claim.job.args)).byteLength >
        3500000
      )
        throw new DataFailure("DATA_INVALID");
      let result;
      try {
        result = await data.call(claim.job.method, claim.job.args);
      } catch (e) {
        if (
          e instanceof DataFailure &&
          e.code === "DATA_CONFLICT" &&
          claim.job.part === "lifecycle" &&
          claim.job.method === "conversations_update"
        ) {
          await this.store.advance(claim, {
            kind: "stage",
            method: "conversations_get",
            args: { id: claim.job.args.id },
            delaySeconds: 10,
          });
          return true;
        }
        // A definitive lease refusal has no successful receipt. Never change UUID on timeout.
        if (
          e instanceof DataFailure &&
          e.code === "DATA_LEASE_EXPIRED" &&
          claim.job.method === "conversations_turn_finish"
        ) {
          await this.store.advance(claim, {
            kind: "stage",
            method: "conversations_turn_start",
            args: {
              conversationId: claim.job.args.conversationId,
              operationId: randomUUID(),
              leaseSeconds: 120,
            },
          });
          return true;
        }
        throw e;
      }
      await this.store.advance(
        claim,
        nextPublication(claim, result, randomUUID()),
      );
    } catch (e) {
      const code =
        e instanceof DataFailure
          ? e.code
          : e instanceof DomainError && e.message === "REMOTE_CHANGED"
            ? "REMOTE_CHANGED"
            : e instanceof DomainError && e.message === "REMOTE_ARCHIVED"
              ? "DATA_ARCHIVED"
              : e instanceof DomainError && e.code === "LEASE_LOST"
                ? "LEASE_LOST"
                : "DATA_OUTCOME_UNKNOWN";
      if (code !== "LEASE_LOST") await this.store.failed(claim, code);
    }
    return true;
  }
}
