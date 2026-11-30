import { DomainError } from "../contracts/mission.js";
import type {
  SharedClaim,
  SharedTransition,
} from "../contracts/shared-conversations.js";
const uuid = (value: unknown) =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export function nextPublication(
  claim: SharedClaim,
  result: Record<string, unknown>,
  operationId: string,
): SharedTransition {
  const { job } = claim,
    conversationId = job.args.conversationId;
  if (job.method === "conversations_create" && uuid(result.id))
    return { kind: "created", remoteId: result.id as string };
  if (job.part === "lifecycle" && job.metadata?.status) {
    if (job.method === "conversations_get") {
      if (result.id !== job.args.id || !Number.isSafeInteger(result.version))
        throw new DomainError("INVALID", "INVALID_REMOTE_RESULT");
      if (job.metadata.emptyOnly && result.lastSequence !== 0)
        throw new DomainError("CONFLICT", "REMOTE_CHANGED");
      if (result.status === job.metadata.status)
        return {
          kind: "lifecycle",
          archived: job.metadata.status === "archived",
        };
      return {
        kind: "stage",
        method: "conversations_update",
        args: {
          id: job.args.id,
          expectedVersion: result.version,
          status: job.metadata.status,
          operationId,
        },
      };
    }
    if (
      job.method === "conversations_update" &&
      result.id === job.args.id &&
      result.status === job.metadata.status
    )
      return {
        kind: "lifecycle",
        archived: job.metadata.status === "archived",
      };
    throw new DomainError("INVALID", "INVALID_REMOTE_RESULT");
  }
  if (
    job.method === "conversations_get" &&
    job.part === "metadata" &&
    job.metadata
  ) {
    if (result.status === "archived")
      throw new DomainError("CONFLICT", "REMOTE_ARCHIVED");
    if (
      result.id !== job.args.id ||
      !Number.isSafeInteger(result.version) ||
      (result.version as number) < 1 ||
      result.lastSequence !== job.expectedSequence
    )
      throw new DomainError("CONFLICT", "REMOTE_CHANGED");
    return {
      kind: "stage",
      method: "conversations_update",
      args: {
        id: job.args.id,
        expectedVersion: result.version,
        operationId,
        ...job.metadata,
      },
    };
  }
  if (
    job.method === "conversations_update" &&
    job.part === "metadata" &&
    job.metadata
  ) {
    if (result.id !== job.args.id || result.title !== job.metadata.title)
      throw new DomainError("INVALID", "INVALID_REMOTE_RESULT");
    return { kind: "metadata", ...job.metadata };
  }
  if (job.method === "conversations_append") {
    if (result.sequence !== job.expectedSequence)
      throw new DomainError("CONFLICT", "REMOTE_CHANGED");
    if (job.part === "user")
      return { kind: "published", sequence: job.expectedSequence };
    return {
      kind: "stage",
      sequence: job.expectedSequence,
      method: "conversations_turn_start",
      args: { conversationId, operationId, leaseSeconds: 120 },
    };
  }
  if (job.method === "conversations_turn_start" && uuid(result.id))
    return {
      kind: "stage",
      method: "conversations_turn_finish",
      args: {
        conversationId,
        operationId,
        turnId: result.id,
        status: "completed",
        message: {
          role: "assistant",
          state: "completed",
          content: job.answer,
          attachments: [],
        },
      },
    };
  if (job.method === "conversations_turn_finish") {
    const message = result.message as { sequence?: unknown } | undefined;
    if (message?.sequence !== job.expectedSequence)
      throw new DomainError("CONFLICT", "REMOTE_CHANGED");
    return { kind: "published", sequence: job.expectedSequence };
  }
  throw new DomainError("INVALID", "INVALID_REMOTE_RESULT");
}
