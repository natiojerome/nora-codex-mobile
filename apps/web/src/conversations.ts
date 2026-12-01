import { route } from "./router.js";
import { state } from "./state.js";
import { ApiError, request, type Mission, type Page } from "./api.js";
import { isNewSession, bindNewSession } from "./store.js";
export interface Selection {
  provider: "chatgpt" | "openai-api" | "openrouter";
  model: string;
  effort: string | null;
}
export interface Summary {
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
export async function readSession(id: string) {
  const value = await request<Conversation>("/sessions/" + id);
  details.set(id, value);
  historyErrors.delete(id);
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
  const session = state.session;
  const saved = await request<Conversation>("/sessions/" + session, "PATCH", {
    engine: value,
  });
  details.set(saved.id, saved);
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
    map.set(m.id, m);
    const record = details.get(m.sessionId);
    if (record?.title === "Nouvelle conversation")
      record.title = (m.displayPrompt ?? m.prompt).slice(0, 120);
  }
  state.missions = [...map.values()].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
}
let sessionListGeneration = 0;
export function selectConversationList(trash: boolean) {
  if (conversations.trash !== trash) {
    ++sessionListGeneration;
    conversations.trash = trash;
    conversations.items = [];
    conversations.next = null;
  }
}
export async function loadSessions(more = false, trash = conversations.trash) {
  const ticket = ++sessionListGeneration;
  const page = await request<{ items: Summary[]; nextAfter: string | null }>(
    "/sessions?" +
      new URLSearchParams({
        ...(trash ? { trash: "true" } : {}),
        ...(more && conversations.next ? { after: conversations.next } : {}),
      }),
  );
  if (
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
let historyRequest = 0;
export async function loadHistory(id: string, more = false) {
  if (isNewSession(id)) return;
  const ticket = ++historyRequest;
  conversations.loading = true;
  try {
    const cursor = more ? conversations.historyNext.get(id) : null;
    const page = await request<Page>(
      "/missions?sessionId=" +
        encodeURIComponent(id) +
        (cursor ? "&after=" + cursor : ""),
    );
    historyErrors.delete(id);
    merge(page.items);
    conversations.historyNext.set(id, page.nextAfter);
  } catch (e) {
    historyErrors.set(id, {
      message: e instanceof Error ? e.message : "Historique indisponible.",
      missing: e instanceof ApiError && e.status === 404,
    });
    throw e;
  } finally {
    if (ticket === historyRequest) conversations.loading = false;
  }
}
export function switchDraft(id: string) {
  if (state.session === id) return;
  if (state.session)
    sessionStorage.setItem("nora-draft:" + state.session, state.draft);
  state.session = id;
  state.draft = sessionStorage.getItem("nora-draft:" + id) ?? "";
  state.attachments = [];
}

export const historyErrors = new Map<
  string,
  { message: string; missing: boolean }
>();
export const progress = new Map<
  string,
  {
    after: number;
    text: string;
    tokens: number | null;
    inputTokens?: number;
    contextWindow?: number;
    done: boolean;
    restored?: { exchanges: number; truncated: boolean };
  }
>();
export async function loadProgress() {
  const missions = state.missions
    .filter((m) => m.sessionId === state.session)
    .slice(-3);
  await Promise.allSettled(
    missions.map(async (m) => {
      const value: NonNullable<ReturnType<typeof progress.get>> = progress.get(
        m.id,
      ) ?? {
        after: 0,
        text: "",
        tokens: null,
        done: false,
      };
      if (value.done) return;
      const page = await request<{
        items: {
          sequence: number;
          kind: string;
          data: Record<string, unknown>;
        }[];
        nextAfter: number | null;
      }>("/missions/" + m.id + "/events?after=" + value.after);
      for (const event of page.items) {
        if (event.kind === "engine.historyRestored")
          value.restored = {
            exchanges: Number(event.data.exchanges ?? 0),
            truncated: event.data.truncated === true,
          };
        value.after = Math.max(value.after, event.sequence);
        if (event.kind === "engine.text" && typeof event.data.text === "string")
          value.text = event.data.text;
        if (
          event.kind === "engine.usage" &&
          typeof event.data.totalTokens === "number"
        ) {
          value.tokens = event.data.totalTokens;
          if (typeof event.data.inputTokens === "number")
            value.inputTokens = event.data.inputTokens;
          if (typeof event.data.contextWindow === "number")
            value.contextWindow = event.data.contextWindow;
        }
      }
      value.done =
        !["queued", "running"].includes(m.status) && page.nextAfter === null;
      progress.set(m.id, value);
    }),
  );
}
