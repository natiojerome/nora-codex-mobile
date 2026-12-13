import { loadDurableWork, resetDurableWork } from "./durable-work.js";
import {
  loadConversationWork,
  resetConversationWork,
  observeWorkPlan,
} from "./conversation-work.js";
import { route } from "./router.js";
import { state, type Attachment } from "./state.js";
import { ApiError, request, type Mission, type Page } from "./api.js";
import { serverListsEnabled, isNewSession, bindNewSession } from "./store.js";
export interface Selection {
  provider: "chatgpt" | "openai-api" | "openrouter";
  model: string;
  effort: string | null;
}
export interface Summary {
  archived?: boolean;
  deletedAt?: string | null;
  project?: { id: string; accountId: string; name: string } | null;
  workspace?: string;
  id: string;
  title?: string;
  prompt: string;
  engine: Selection | null;
  updatedAt: string;
}
export const conversations = {
  trash: false,
  items: [] as Summary[],
  next: null as string | null,
  loading: false,
  historyNext: new Map<string, string | null>(),
};
export interface Conversation {
  imported?: import("./conversation-import.js").ImportedHistory | null;
  policy?: import("./execution.js").ExecutionPolicy | null;
  project?: { id: string; accountId: string; name: string } | null;
  id: string;
  workspace: string;
  title: string;
  engine: Selection | null;
  createdAt: string;
  updatedAt: string;
}
export const details = new Map<string, Conversation>();
const lastKey = () =>
  "nora-last-conversation:" + (state.account?.account?.id ?? "owner");
export function lastConversation() {
  const id = localStorage.getItem(lastKey());
  return id && /^[0-9a-f-]{36}$/i.test(id) ? id : undefined;
}
export function rememberConversation(id: string) {
  localStorage.setItem(lastKey(), id);
}
let readEpoch = 0;
const detailTickets = new Map<string, number>();
const histories = new Map<string, Promise<void>>();
const eventReads = new Map<string, Promise<void>>();
const headLoaded = new Set<string>();
const gaps = new Map<string, { resume: string | null; through: number }[]>();
const draftAttachments = new Map<string, Attachment[]>();
export const progressErrors = new Map<string, string>();
const owner = () => state.account?.account?.id;
function lease() {
  const account = owner(),
    epoch = readEpoch;
  return () =>
    state.authenticated && owner() === account && epoch === readEpoch;
}
export function resetConversationReads() {
  readEpoch++;
  state.activityIds.clear();
  state.activityPaged = false;
  state.nextAfter = null;
  resetConversationWork();
  resetDurableWork();
  detailTickets.clear();
  histories.clear();
  eventReads.clear();
  headLoaded.clear();
  gaps.clear();
  draftAttachments.clear();
  state.attachments = [];
  progressErrors.clear();
  conversations.loading = false;
  conversations.historyNext.clear();
  picks.clear();
}
function saveDetail(value: Conversation) {
  const old = details.get(value.id);
  if (!old || Date.parse(value.updatedAt) >= Date.parse(old.updatedAt))
    details.set(value.id, value);
}
export async function readSession(id: string) {
  const current = lease(),
    ticket = (detailTickets.get(id) ?? 0) + 1;
  detailTickets.set(id, ticket);
  const value = await request<Conversation>("/sessions/" + id);
  if (!current()) throw new ApiError("Lecture expirée.", 409, "STALE_PROFILE");
  if (detailTickets.get(id) === ticket) {
    saveDetail(value);
    historyErrors.delete(id);
  }
  return value;
}
export async function createConversation(id?: string, projectId?: string) {
  const key = "nora-create-thread:" + (projectId ?? "personal");
  const pending = id ?? sessionStorage.getItem(key) ?? crypto.randomUUID();
  if (!id) sessionStorage.setItem(key, pending);
  id = pending;
  const value = await request<Conversation>(
    "/sessions/" + id,
    "PUT",
    projectId ? { projectId } : { workspace: "demo" },
  );
  sessionStorage.removeItem(key);
  details.set(id, value);
  bindNewSession(id, id);
  historyErrors.delete(id);
  return value;
}
export async function saveSelection(value: Selection) {
  if (!state.session)
    throw Error("Ouvre une conversation avant de choisir son modèle.");
  const session = state.session,
    current = lease();
  detailTickets.set(session, (detailTickets.get(session) ?? 0) + 1);
  const saved = await request<Conversation>("/sessions/" + session, "PATCH", {
    engine: value,
  });
  if (!current()) return;
  detailTickets.set(session, (detailTickets.get(session) ?? 0) + 1);
  saveDetail(saved);
  if (state.session === session) selectForConversation(value);
}
export async function renameConversation(id: string, title: string) {
  const saved = await request<Conversation>("/sessions/" + id, "PATCH", {
    title,
  });
  details.set(id, saved);
  await loadSessions();
}
const picks = new Map<string, Selection>();
export function selection(): Selection | null {
  const id = state.session ?? "new";
  const saved = details.get(id);
  if (saved?.engine) return saved.engine;
  if (picks.has(id)) return picks.get(id)!;
  try {
    const value = sessionStorage.getItem("nora-selection:" + id);
    if (value) {
      const p = JSON.parse(value) as Selection;
      if (
        ["chatgpt", "openai-api", "openrouter"].includes(p.provider) &&
        typeof p.model === "string"
      )
        return p;
    }
  } catch {
    /* ignore corrupt draft */
  }
  const latest = state.missions
    .filter((m) => m.sessionId === state.session)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .at(-1);
  return (
    details.get(id)?.engine ??
    latest?.engine ??
    conversations.items.find((s) => s.id === id)?.engine ??
    state.engine?.profile ??
    null
  );
}
export function selectForConversation(value: Selection) {
  const id = state.session ?? "new";
  picks.set(id, value);
  sessionStorage.setItem("nora-selection:" + id, JSON.stringify(value));
}
export function bindSelection(from: string, to: string) {
  if (from === to) return;
  const value = picks.get(from);
  if (value) {
    picks.set(to, value);
    sessionStorage.setItem("nora-selection:" + to, JSON.stringify(value));
  }
  picks.delete(from);
  sessionStorage.removeItem("nora-selection:" + from);
}
export function merge(items: Mission[]) {
  const map = new Map(state.missions.map((m) => [m.id, m]));
  for (const m of items) {
    const old = map.get(m.id);
    if (old) {
      const comparableVersion =
        old.version !== undefined &&
        m.version !== undefined &&
        old.version !== m.version;
      if (
        comparableVersion
          ? old.version! > m.version!
          : Date.parse(old.updatedAt ?? old.createdAt) >
            Date.parse(m.updatedAt ?? m.createdAt)
      )
        continue;
    }
    map.set(m.id, m);
    const record = details.get(m.sessionId);
    if (record?.title === "Nouvelle conversation")
      record.title = (m.displayPrompt ?? m.prompt).slice(0, 120);
  }
  state.missions = [...map.values()].sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}
let sessionListGeneration = 0;
let sessionListMode = "";
function listMode(trash: boolean) {
  const view = route();
  return JSON.stringify([
    owner(),
    trash,
    view.id === "S019" && serverListsEnabled() ? !!view.archives : null,
  ]);
}
export function selectConversationList(trash: boolean) {
  const mode = listMode(trash);
  if (sessionListMode !== mode) {
    sessionListMode = mode;
    ++sessionListGeneration;
    conversations.trash = trash;
    conversations.items = [];
    conversations.next = null;
  }
}
export async function loadSessions(more = false, trash = conversations.trash) {
  selectConversationList(trash);
  const mode = sessionListMode,
    current = lease();
  const ticket = ++sessionListGeneration;
  const page = await request<{ items: Summary[]; nextAfter: string | null }>(
    "/sessions?" +
      new URLSearchParams({
        ...(trash
          ? { trash: "true" }
          : route().id === "S019" && serverListsEnabled()
            ? { archived: String(!!route().archives) }
            : {}),
        ...(more && conversations.next ? { after: conversations.next } : {}),
      }),
  );
  if (
    !current() ||
    mode !== listMode(trash) ||
    ticket !== sessionListGeneration ||
    (route().id === "S019" && route().trash !== trash)
  )
    return;
  conversations.trash = trash;
  conversations.items = more
    ? [
        ...new Map(
          [...conversations.items, ...page.items].map((s) => [s.id, s]),
        ).values(),
      ]
    : page.items;
  conversations.next = page.nextAfter;
}
export function loadHistory(id: string, more = false): Promise<void> {
  if (isNewSession(id)) return Promise.resolve();
  const cursor = more ? conversations.historyNext.get(id) : null;
  if (more && !cursor) return Promise.resolve();
  const key = id + ":" + JSON.stringify(cursor ?? null),
    existing = histories.get(key);
  if (existing) return existing;
  const current = lease();
  const other = [...histories.entries()].find(([k]) =>
    k.startsWith(id + ":"),
  )?.[1];
  if (other)
    return other.then(() => (current() ? loadHistory(id, more) : undefined));
  if (state.session === id) conversations.loading = true;
  let read!: Promise<void>;
  read = (async () => {
    const seen = new Set<string>();
    let next = cursor,
      older = more;
    try {
      do {
        if (next) {
          if (seen.has(next))
            throw new ApiError(
              "La pagination de ce fil n’avance plus. Réessaie de le charger.",
              502,
              "INVALID_CURSOR",
            );
          seen.add(next);
        }
        const page = await request<Page>(
          "/missions?sessionId=" +
            encodeURIComponent(id) +
            (next ? "&after=" + encodeURIComponent(next) : ""),
        );
        if (!current()) return;
        const known = state.missions.filter((m) => m.sessionId === id);
        const ids = new Set(known.map((m) => m.id));
        const stack = gaps.get(id) ?? [];
        const oldest = Math.min(
          ...page.items.map((m) => Date.parse(m.createdAt)),
        );
        if (
          !older &&
          headLoaded.has(id) &&
          known.length &&
          page.items.length &&
          page.nextAfter &&
          !page.items.some((m) => ids.has(m.id))
        ) {
          stack.push({
            resume: conversations.historyNext.get(id) ?? null,
            through: Math.max(...known.map((m) => Date.parse(m.createdAt))),
          });
          gaps.set(id, stack);
          conversations.historyNext.set(id, page.nextAfter);
        } else if (older) {
          let remaining = page.nextAfter;
          if (remaining === null) stack.length = 0;
          else
            while (stack.length && oldest <= stack.at(-1)!.through)
              remaining = stack.pop()!.resume;
          conversations.historyNext.set(id, remaining);
        } else if (!headLoaded.has(id))
          conversations.historyNext.set(id, page.nextAfter);
        historyErrors.delete(id);
        merge(page.items);
        headLoaded.add(id);
        next = conversations.historyNext.get(id);
        older = true;
      } while (
        gaps.get(id)?.length &&
        next &&
        state.session === id &&
        route().id === "S021" &&
        !document.hidden &&
        navigator.onLine
      );
    } catch (e) {
      if (!current()) return;
      historyErrors.set(id, {
        message: e instanceof Error ? e.message : "Historique indisponible.",
        missing: e instanceof ApiError && e.status === 404,
      });
      throw e;
    } finally {
      if (histories.get(key) === read) histories.delete(key);
      if (
        current() &&
        state.session === id &&
        ![...histories.keys()].some((k) => k.startsWith(id + ":"))
      )
        conversations.loading = false;
    }
  })();
  histories.set(key, read);
  return read;
}
export function confirmBackgroundDraft(session: string, draft: string) {
  if (
    state.session !== session &&
    sessionStorage.getItem("nora-draft:" + session) === draft
  ) {
    sessionStorage.removeItem("nora-draft:" + session);
    draftAttachments.delete(session);
  }
}
export function switchDraft(id: string) {
  if (state.session === id) return;
  if (state.session) {
    sessionStorage.setItem("nora-draft:" + state.session, state.draft);
    draftAttachments.set(state.session, [...state.attachments]);
  }
  state.session = id;
  state.draft = sessionStorage.getItem("nora-draft:" + id) ?? "";
  state.attachments = [...(draftAttachments.get(id) ?? [])];
}

export const historyErrors = new Map<
  string,
  { message: string; missing: boolean }
>();
export const progress = new Map<
  string,
  {
    after: number;
    more?: boolean;
    text: string;
    tokens: number | null;
    inputTokens?: number;
    cachedInputTokens?: number | null;
    cacheWriteInputTokens?: number | null;
    contextWindow?: number;
    done: boolean;
    restored?: {
      exchanges: number;
      truncated: boolean;
      total: number | undefined;
      summaryRevision: number | null;
      assumed: boolean;
    };
  }
>();
export function hasPendingProgress() {
  return state.missions
    .filter((m) => m.sessionId === state.session)
    .slice(-3)
    .some((m) => !progress.get(m.id)?.done);
}
export async function loadProgress() {
  if (!state.authenticated || document.hidden) return;
  const missions = state.missions
    .filter((m) => m.sessionId === state.session)
    .slice(-3);
  const currentWork = lease(),
    workSession = state.session;
  if (workSession)
    await loadDurableWork(
      workSession,
      () => currentWork() && state.session === workSession,
    );
  await loadConversationWork(
    state.missions.filter((m) => m.sessionId === workSession),
    () => currentWork() && state.session === workSession,
  );
  await Promise.allSettled(
    missions.map((m) => {
      const existing = eventReads.get(m.id);
      if (existing) return existing;
      const value = {
        ...(progress.get(m.id) ?? {
          after: 0,
          text: "",
          tokens: null,
          done: false,
        }),
      };
      if (value.done && !["queued", "running"].includes(m.status))
        return Promise.resolve();
      value.done = false;
      const current = lease();
      let read!: Promise<void>;
      read = (async () => {
        try {
          const page = await request<{
            items: {
              sequence: number;
              kind: string;
              data: Record<string, unknown>;
            }[];
            nextAfter: number | null;
          }>("/missions/" + m.id + "/events?after=" + value.after);
          if (!current()) return;
          for (const event of [...page.items].sort(
            (a, b) => a.sequence - b.sequence,
          )) {
            if (event.sequence <= value.after) continue;
            value.after = event.sequence;
            if (event.kind === "work.planUpdated")
              observeWorkPlan(
                m.id,
                event.data.changedTaskIds
                  ? {
                      ...(event.data.plan as object),
                      contributionTaskIds: event.data.changedTaskIds,
                    }
                  : event.data.plan,
              );
            if (event.kind === "engine.historyRestored")
              value.restored = {
                exchanges: Number(event.data.exchanges ?? 0),
                truncated: event.data.truncated === true,
                total: (event.data.archive as { total?: number } | undefined)
                  ?.total,
                summaryRevision:
                  typeof event.data.summaryRevision === "number"
                    ? event.data.summaryRevision
                    : null,
                assumed:
                  (event.data.budget as { assumed?: boolean } | undefined)
                    ?.assumed === true,
              };
            if (
              event.kind === "engine.text" &&
              typeof event.data.text === "string"
            )
              value.text = event.data.text;
            if (
              event.kind === "engine.usage" &&
              typeof event.data.totalTokens === "number"
            ) {
              value.tokens = event.data.totalTokens;
              value.cachedInputTokens =
                typeof event.data.cachedInputTokens === "number"
                  ? event.data.cachedInputTokens
                  : null;
              value.cacheWriteInputTokens =
                typeof event.data.cacheWriteInputTokens === "number"
                  ? event.data.cacheWriteInputTokens
                  : null;
              if (typeof event.data.inputTokens === "number")
                value.inputTokens = event.data.inputTokens;
              if (typeof event.data.contextWindow === "number")
                value.contextWindow = event.data.contextWindow;
            }
          }
          const status = state.missions.find((x) => x.id === m.id)?.status;
          value.done =
            !!status &&
            !["queued", "running"].includes(m.status) &&
            !["queued", "running"].includes(status) &&
            page.nextAfter === null;
          progress.set(m.id, { ...value, more: page.nextAfter != null });
          progressErrors.delete(m.id);
        } catch (e) {
          if (current())
            progressErrors.set(
              m.id,
              e instanceof Error ? e.message : "Événements indisponibles.",
            );
        } finally {
          if (eventReads.get(m.id) === read) eventReads.delete(m.id);
        }
      })();
      eventReads.set(m.id, read);
      return read;
    }),
  );
}
