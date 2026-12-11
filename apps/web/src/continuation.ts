import { request, ApiError, type Mission } from "./api.js";
import { merge, progress } from "./conversations.js";
import { state } from "./state.js";
import { notify } from "./ui.js";
const pending = new Set<string>();
export async function continueWork(id: string, render: () => void) {
  const owner = state.account?.account?.id,
    session = state.session,
    scope = owner + ":" + id;
  if (pending.has(scope)) return;
  pending.add(scope);
  const current = () =>
    state.authenticated &&
    state.account?.account?.id === owner &&
    state.session === session;
  try {
    const mission = await request<Mission>("/missions/" + id);
    if (!current()) return;
    if (["queued", "running", "succeeded"].includes(mission.status)) {
      merge([mission]);
      render();
      return;
    }
    if (!mission.version) throw Error("État de la demande indisponible.");
    const storage = "nora-continue:" + scope + ":" + mission.version;
    const key = sessionStorage.getItem(storage) ?? crypto.randomUUID();
    sessionStorage.setItem(storage, key);
    const next = await request<Mission>(
      "/missions/" + id + "/continue",
      "POST",
      { expectedVersion: mission.version },
      key,
    );
    if (!current()) return;
    sessionStorage.removeItem(storage);
    merge([next]);
    const old = progress.get(id);
    if (old) old.done = false;
    render();
    notify("Nora reprend le travail dans ce fil.");
  } catch (error) {
    if (current()) {
      const fresh = await request<Mission>("/missions/" + id).catch(() => null);
      if (!current()) return;
      if (fresh) {
        merge([fresh]);
        render();
        if (["queued", "running", "succeeded"].includes(fresh.status)) {
          notify("La reprise est déjà prise en compte.");
          return;
        }
      }
      notify(
        error instanceof ApiError &&
          error.code === "CONFLICT" &&
          fresh?.status === "needs_reconciliation"
          ? "L’état d’une action externe doit être établi avant de poursuivre."
          : error instanceof Error
            ? error.message
            : "La reprise est indisponible.",
      );
    }
  } finally {
    pending.delete(scope);
  }
}
