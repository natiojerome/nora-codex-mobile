import type { RemoteData } from "../contracts/remote-data.js";
import { DataFailure } from "../contracts/remote-data.js";
import {
  ImportFailure,
  type ImportedHistory,
  type ImportedMessage,
} from "../contracts/conversation-import.js";
const uuid = (v: unknown): v is string =>
  typeof v === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const integer = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
export async function sourceThread(data: RemoteData, id: string) {
  const raw = await data.call("conversations_get", { id });
  if (
    raw.id !== id ||
    typeof raw.title !== "string" ||
    !raw.title.trim() ||
    raw.title.length > 200 ||
    !integer(raw.version) ||
    raw.version < 1 ||
    !integer(raw.lastSequence)
  )
    throw new DataFailure("DATA_INVALID");
  if (raw.status !== "active") throw new DataFailure("DATA_ARCHIVED");
  const turn = raw.lastTurn as
    | { status?: string; leaseExpired?: boolean; lease_expired?: boolean }
    | null
    | undefined;
  if (turn?.status === "running" && !(turn.leaseExpired ?? turn.lease_expired))
    throw new ImportFailure("IMPORT_BUSY");
  const ref = raw.projectRef as { namespace?: unknown; id?: unknown } | null;
  if (ref && (ref.namespace !== "nora-projects" || !uuid(ref.id)))
    throw new ImportFailure("IMPORT_PROJECT");
  return {
    id,
    title: raw.title,
    version: raw.version,
    lastSequence: raw.lastSequence,
    projectRef: ref
      ? { namespace: "nora-projects", id: ref.id as string }
      : null,
  };
}
export async function readImport(
  data: RemoteData,
  id: string,
  expected?: { version: number; through: number },
): Promise<ImportedHistory> {
  const source = await sourceThread(data, id);
  if (
    expected &&
    (expected.version !== source.version ||
      expected.through !== source.lastSequence)
  )
    throw new ImportFailure("IMPORT_SOURCE_CHANGED");
  if (!source.lastSequence) throw new ImportFailure("IMPORT_EMPTY");
  let after = Math.max(0, source.lastSequence - 64);
  const messages: ImportedMessage[] = [];
  for (let page = 0; page < 4 && after < source.lastSequence; page++) {
    const raw = await data.call("conversations_messages", {
      conversationId: id,
      after,
      through: source.lastSequence,
      limit: 16,
    });
    if (
      !Array.isArray(raw.items) ||
      raw.throughSequence !== source.lastSequence ||
      !raw.items.length ||
      raw.items.length > 16
    )
      throw new DataFailure("DATA_INVALID");
    for (const item of raw.items as Record<string, unknown>[]) {
      if (
        !uuid(item.id) ||
        item.sequence !== after + 1 ||
        !["user", "assistant", "tool", "system"].includes(String(item.role)) ||
        !["completed", "interrupted"].includes(String(item.state)) ||
        typeof item.content !== "string" ||
        typeof item.createdAt !== "string" ||
        !Number.isFinite(Date.parse(item.createdAt)) ||
        !Array.isArray(item.attachments)
      )
        throw new DataFailure("DATA_INVALID");
      messages.push({
        id: item.id,
        sequence: ++after,
        role: item.role as ImportedMessage["role"],
        state: item.state as ImportedMessage["state"],
        content: item.content,
        createdAt: item.createdAt,
        attachments: item.attachments.length,
      });
    }
    if (raw.nextAfter !== (after === source.lastSequence ? null : after))
      throw new DataFailure("DATA_INVALID");
  }
  if (after !== source.lastSequence) throw new DataFailure("DATA_INVALID");
  const latest = await sourceThread(data, id);
  if (
    latest.version !== source.version ||
    latest.lastSequence !== source.lastSequence
  )
    throw new ImportFailure("IMPORT_SOURCE_CHANGED");
  let characters = messages.reduce((n, m) => n + m.content.length, 0),
    truncated = messages[0]?.sequence !== 1;
  while (characters > 64000 && messages.length > 1) {
    characters -= messages.shift()!.content.length;
    truncated = true;
  }
  if (characters > 64000) {
    messages[0]!.content = messages[0]!.content.slice(-64000);
    truncated = true;
  }
  if (
    !messages.some(
      (m) => m.role === "user" && m.state === "completed" && m.content.trim(),
    )
  )
    throw new ImportFailure("IMPORT_EMPTY");
  return {
    format: 1,
    remoteId: id,
    title: source.title,
    sourceVersion: source.version,
    through: source.lastSequence,
    importedAt: new Date().toISOString(),
    projectRef: source.projectRef,
    truncated,
    attachments: messages.reduce((n, m) => n + m.attachments, 0),
    messages,
  };
}
export async function assertSourceCurrent(
  data: RemoteData,
  history: ImportedHistory,
  sequence: number,
) {
  const source = await sourceThread(data, history.remoteId);
  if (
    source.lastSequence !== sequence ||
    source.title !== history.title ||
    (source.projectRef?.id ?? null) !== (history.projectRef?.id ?? null) ||
    (source.projectRef?.namespace ?? null) !==
      (history.projectRef?.namespace ?? null)
  )
    throw new ImportFailure("IMPORT_SOURCE_CHANGED");
}
