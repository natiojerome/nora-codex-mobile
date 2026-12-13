import { sendSlot } from "./pending-send.js";
import { request, ApiError } from "./api.js";
import { conversations, details, loadSessions } from "./conversations.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { state } from "./state.js";
import { route, go } from "./router.js";
import { esc, notify } from "./ui.js";
let pending: {
  id: string;
  title: string;
  busy: boolean;
  error: string;
} | null = null;
export function closeConversationTrash() {
  pending = null;
  if (overlayKind() === "conversation-delete") closeOverlay();
}
export function renderConversationTrash() {
  const p = pending;
  if (!p) return;
  if (!state.authenticated) {
    closeConversationTrash();
    return;
  }
  showOverlay(
    "conversation-delete",
    "Mettre à la corbeille",
    `<form id="conversation-delete-form"><p><strong>${esc(p.title)}</strong></p><p>Ce fil sera déplacé dans la corbeille sur tous tes appareils. Si une copie existe sur le compte, elle sera archivée.</p><p class="hint">Tu pourras le restaurer. Aucun fichier du projet ne sera supprimé.</p>${p.error ? `<p role="alert" class="account-error">${esc(p.error)}</p>` : ""}<button class="button primary danger" ${p.busy ? "disabled" : ""}>${p.busy ? "Déplacement…" : "Mettre à la corbeille"}</button><button type="button" class="button text" data-action="delete-cancel" ${p.busy ? "disabled" : ""}>Annuler</button></form>`,
  );
}
export function openConversationTrash(id: string) {
  if (pending?.busy) return;
  const record =
    details.get(id) ?? conversations.items.find((s) => s.id === id);
  if (!record) throw Error("Conversation indisponible. Actualise la liste.");
  pending = {
    id,
    title: record.title ?? "Conversation",
    busy: false,
    error: "",
  };
  renderConversationTrash();
}
export async function submitConversationTrash(render: () => void) {
  const p = pending;
  if (!p || p.busy) return;
  p.busy = true;
  p.error = "";
  renderConversationTrash();
  let confirmed = false;
  try {
    await request("/sessions/" + p.id, "DELETE", {});
    confirmed = true;
  } catch (e) {
    // A lost response can be acknowledged by the durable server trash, never by guessing.
    try {
      const trash = await request<{ items: { id: string }[] }>(
        "/sessions?trash=true",
      );
      confirmed = trash.items.some((s) => s.id === p.id);
    } catch {
      /* Keep the operation reviewable. */
    }
    if (!confirmed)
      p.error =
        e instanceof ApiError && e.status === 409
          ? "Termine ou vérifie la demande en cours avant de supprimer ce fil."
          : (e as Error).message;
  }
  if (confirmed) {
    try {
      const send = JSON.parse(sessionStorage.getItem(sendSlot(p.id)) ?? "null");
      if (send?.localSession === p.id || send?.payload?.sessionId === p.id)
        sessionStorage.removeItem(sendSlot(p.id));
    } catch {
      /* Ignore corrupt browser state. */
    }
    details.delete(p.id);
    state.missions = state.missions.filter((m) => m.sessionId !== p.id);

    const last =
      "nora-last-conversation:" + (state.account?.account?.id ?? "owner");
    if (localStorage.getItem(last) === p.id) localStorage.removeItem(last);
    if (state.session === p.id) {
      state.session = undefined;
      state.draft = "";
      state.attachments = [];
    }
    closeConversationTrash();
    await loadSessions(false, false);
    if (route().session === p.id || route().id === "S019")
      go("S019", { session: "", trash: "" });
    render();
    notify("Conversation déplacée dans la corbeille.");
  } else {
    p.busy = false;
    renderConversationTrash();
  }
}
export async function toggleConversationTrash(_render: () => void) {
  state.showArchived = false;
  go("S019", { session: "", trash: route().trash ? "" : "true" });
}
export async function restoreConversation(id: string, render: () => void) {
  await request("/sessions/" + id + "/restore", "POST", {});
  await loadSessions(false, true);
  render();
  notify("Conversation restaurée.");
}
