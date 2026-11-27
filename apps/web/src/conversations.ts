import { state } from "./state.js";
import { ApiError, request, type Mission, type Page } from "./api.js";
import { isNewSession } from "./store.js";
export interface Selection {
  provider: "chatgpt" | "openai-api" | "openrouter";
  model: string;
  effort: string | null;
}
export interface Summary {
  id: string;
  prompt: string;
  engine: Selection | null;
  updatedAt: string;
}
export const conversations = {
  items: [] as Summary[],
  next: null as string | null,
  loading: false,
  historyNext: new Map<string, string | null>(),
};
const picks = new Map<string, Selection>();
export function selection(): Selection | null {
  const id = state.session ?? "new";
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
  for (const m of items) map.set(m.id, m);
  state.missions = [...map.values()].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
}
export async function loadSessions(more = false) {
  const page = await request<{ items: Summary[]; nextAfter: string | null }>(
    "/sessions" +
      (more && conversations.next ? "?after=" + conversations.next : ""),
  );
  conversations.items = more
    ? [...conversations.items, ...page.items]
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
  const unscoped = !state.session;
  state.session = id;
  state.draft =
    sessionStorage.getItem("nora-draft:" + id) ?? (unscoped ? state.draft : "");
  state.attachments = [];
}

export const historyErrors = new Map<
  string,
  { message: string; missing: boolean }
>();
export const progress = new Map<
  string,
  { after: number; text: string; tokens: number | null; done: boolean }
>();
export async function loadProgress() {
  const missions = state.missions
    .filter((m) => m.sessionId === state.session)
    .slice(-3);
  await Promise.allSettled(
    missions.map(async (m) => {
      const value = progress.get(m.id) ?? {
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
        value.after = Math.max(value.after, event.sequence);
        if (event.kind === "engine.text" && typeof event.data.text === "string")
          value.text = event.data.text;
        if (
          event.kind === "engine.usage" &&
          typeof event.data.totalTokens === "number"
        )
          value.tokens = event.data.totalTokens;
      }
      value.done =
        !["queued", "running"].includes(m.status) && page.nextAfter === null;
      progress.set(m.id, value);
    }),
  );
}
