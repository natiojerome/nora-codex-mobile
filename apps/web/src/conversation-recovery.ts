import { state } from "./state.js";
import { route } from "./router.js";
import {
  details,
  readSession,
  loadProgress,
  historyErrors,
} from "./conversations.js";
import { refresh } from "./actions.js";
import { notify } from "./ui.js";
let recovery: Promise<void> | undefined;
export function resetConversationRecovery() {
  recovery = undefined;
}
export function initConversationRecovery(render: () => void) {
  function recoverVisibleConversation() {
    if (!state.authenticated || document.hidden || !navigator.onLine)
      return Promise.resolve();
    if (recovery) return recovery;
    const owner = state.account?.account?.id,
      locationKey = location.pathname + location.search;
    const current = () =>
      state.authenticated &&
      owner === state.account?.account?.id &&
      locationKey === location.pathname + location.search;
    let task!: Promise<void>;
    task = (async () => {
      try {
        if (
          route().id === "S021" &&
          state.session &&
          !details.has(state.session)
        )
          await readSession(state.session);
        if (!current()) return;
        await refresh();
        if (!current()) return;
        if (route().id === "S021") await loadProgress();
      } catch {
        /* Cached messages and scoped errors remain visible. */
      } finally {
        if (current()) render();
        if (recovery === task) recovery = undefined;
      }
    })();
    recovery = task;
    return task;
  }
  window.addEventListener("online", () => {
    void recoverVisibleConversation();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void recoverVisibleConversation();
  });
  window.addEventListener("offline", () => {
    if (state.session && !historyErrors.get(state.session)?.missing)
      historyErrors.set(state.session, {
        missing: false,
        message: "Hors ligne.",
      });
    notify("Hors ligne. Le brouillon est conservé.");
    render();
  });
}
