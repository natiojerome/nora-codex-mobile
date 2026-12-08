import { voice } from "./voice.js";
import { showOverlay, closeOverlay } from "./overlays.js";
import { prompts } from "./store.js";
import { state } from "./state.js";
import { href } from "./router.js";
import { esc, notify } from "./ui.js";
let globalTarget = false;
function available() {
  return prompts().filter(
    (p) =>
      p.usage === "insert" &&
      (p.scope !== "conversation" ||
        (!globalTarget && p.sessionId === state.session)),
  );
}
export function composerSendDisabled(text: string, global = false) {
  return (
    state.pending ||
    (!global &&
      (state.attachmentUploading ||
        state.attachments.some((f) => !f.ready || f.reserved) ||
        voice.listening ||
        voice.processing ||
        voice.opening)) ||
    (!text.trim() && (global || !state.attachments.length))
  );
}
export function syncComposer() {
  document
    .querySelectorAll<HTMLTextAreaElement>("#prompt,#global-prompt")
    .forEach((node) => {
      node.style.height = "auto";
      node.style.height = `${Math.min(160, Math.max(48, node.scrollHeight))}px`;
      const send = node.form?.querySelector<HTMLButtonElement>(".send");
      if (send)
        send.disabled = composerSendDisabled(
          node.value,
          node.id === "global-prompt",
        );
    });
}
export function quickPrompts(global: boolean) {
  globalTarget = global;
  const items = available();
  showOverlay(
    "quick-prompts",
    "Prompts rapides",
    `<label class="quick-search field"><span>Rechercher</span><input id="quick-prompt-search" type="search" placeholder="Nom ou contenu du prompt" autocomplete="off"></label><div class="quick-prompts">${items.length ? items.map((p) => `<button type="button" class="quick-prompt" data-action="quick-prompt-insert" data-prompt="${p.id}"><strong>${esc(p.name)}</strong><small>${esc(p.body)}</small></button>`).join("") : '<p class="empty-prompts">Aucun prompt à insérer. Ajoute tes raccourcis dans la bibliothèque.</p>'}</div><a class="button soft" href="${href("S109")}" data-action="quick-prompt-manage" data-global="${global}">Gérer les prompts</a>`,
  );
}
export function filterQuickPrompts(query: string) {
  document.querySelectorAll<HTMLElement>(".quick-prompt").forEach((el) => {
    el.hidden = !el.textContent
      ?.toLocaleLowerCase("fr")
      .includes(query.toLocaleLowerCase("fr"));
  });
}
export function insertQuickPrompt(id: string) {
  const p = available().find((item) => item.id === id);
  if (!p) {
    notify("Ce prompt n’est plus disponible pour cette conversation.");
    return;
  }
  const previous = globalTarget ? state.globalDraft : state.draft;
  const text = previous + (previous ? "\n\n" : "") + p.body;
  if (globalTarget) {
    state.globalDraft = text;
    sessionStorage.setItem("nora-global-draft", text);
  } else {
    state.draft = text;
    sessionStorage.setItem("nora-draft", text);
    if (state.session)
      sessionStorage.setItem("nora-draft:" + state.session, text);
  }
  closeOverlay();
  const node = document.querySelector<HTMLTextAreaElement>(
    globalTarget ? "#global-prompt" : "#prompt",
  );
  if (node) {
    node.value = text;
    node.focus();
    node.setSelectionRange(text.length, text.length);
  }
  syncComposer();
  notify("Prompt inséré dans le brouillon.");
}
