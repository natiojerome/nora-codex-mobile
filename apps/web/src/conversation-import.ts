import { copyChatText } from "./chat-clipboard.js";
import { renderChatContent } from "./chat-content.js";
import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { route, go, href } from "./router.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc, notify } from "./ui.js";
import {
  switchDraft,
  readSession,
  rememberConversation,
} from "./conversations.js";
import { messageDate } from "./components.js";
import { icon } from "./design-kit.js";
export interface ImportedHistory {
  remoteId: string;
  through: number;
  truncated: boolean;
  importedAt: string;
  messages: {
    id: string;
    sequence: number;
    role: string;
    state: string;
    content: string;
    createdAt: string;
    attachments: number;
  }[];
}
interface Preview {
  existing: { sessionId: string; deleted: boolean } | null;
  title: string;
  version: number;
  through: number;
  messages: number;
  truncated: boolean;
  attachments: number;
  excluded: number;
  projectName: string | null;
}
interface ResumeDialog {
  id: string;
  busy: boolean;
  preview: Preview | null;
  error: string;
}
let dialog: ResumeDialog | null = null;
export function closeResume() {
  dialog = null;
  if (overlayKind() === "conversation-resume") closeOverlay();
}
export function renderResume() {
  const d = dialog;
  if (!d) return;
  if (!state.authenticated || route().shared !== d.id) {
    dialog = null;
    if (overlayKind() === "conversation-resume") closeOverlay();
    return;
  }
  const p = d.preview;
  showOverlay(
    "conversation-resume",
    "Poursuivre dans Nora",
    (d.error ? '<p role="alert">' + esc(d.error) + "</p>" : "") +
      (!p
        ? '<p role="status">Lecture de la conversation…</p>'
        : p.existing
          ? p.existing.deleted
            ? '<p>Ce fil est déjà dans ta corbeille. Restaure-le pour le poursuivre.</p><a class="button soft" href="' +
              href("S019", { trash: "true" }) +
              '">Ouvrir la corbeille</a>'
            : "<p>Ce fil est déjà disponible sur cette installation.</p>"
          : "<h3>" +
            esc(p.title) +
            "</h3><p>" +
            esc(p.projectName ?? "Espace personnel") +
            " · " +
            p.messages +
            " messages retenus</p><p>Le fil reste lié à la conversation de ton compte. Les anciens messages ne seront pas envoyés à nouveau.</p>" +
            (p.truncated
              ? '<p class="hint">Historique limité aux derniers messages et à 64 000 caractères.</p>'
              : "") +
            (p.attachments
              ? '<p class="hint">' +
                p.attachments +
                " pièce(s) jointe(s) dans l’original, non importée(s).</p>"
              : "") +
            (p.excluded
              ? '<p class="hint">Les messages système, outils ou interrompus ne servent pas d’instructions au modèle.</p>'
              : "") +
            '<p class="hint">Ton modèle actuel sera utilisé. Le fil commence en lecture seule ; tu pourras changer ses réglages.</p>'),
    {
      footer:
        p && !p.existing?.deleted
          ? '<button class="button primary" data-action="resume-confirm" ' +
            (d.busy ? 'disabled aria-busy="true"' : "") +
            ">" +
            (d.busy
              ? "Ouverture…"
              : p.existing
                ? "Ouvrir le fil"
                : "Poursuivre cette conversation") +
            "</button>"
          : !p && !d.busy
            ? '<button class="button soft" data-action="resume-open">Réessayer</button>'
            : "",
    },
  );
}
export async function resumeAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "import-copy" || action === "import-reuse") {
    const item = state.session
      ? (await readSession(state.session)).imported?.messages.find(
          (m) => m.id === target.dataset.message,
        )
      : undefined;
    if (!item) return;
    if (action === "import-copy") {
      await copyChatText(item.content);
    } else {
      state.draft = item.content.slice(0, 40000);
      sessionStorage.setItem("nora-draft", state.draft);
      sessionStorage.setItem("nora-draft:" + state.session, state.draft);
      render();
      notify("Demande placée dans le brouillon.");
    }
    return;
  }
  if (action === "resume-open") {
    if (dialog?.busy) return;
    const id = route().shared;
    if (!id) return;
    const d: ResumeDialog = { id, busy: true, preview: null, error: "" };
    dialog = d;
    renderResume();
    try {
      const p = await request<Preview>(
        "/shared-conversations/" + id + "/resume",
      );
      if (dialog === d) d.preview = p;
    } catch (e) {
      if (dialog === d)
        d.error =
          e instanceof ApiError
            ? e.message
            : "La connexion a été interrompue. Réessaie : le même fil sera retrouvé.";
    } finally {
      if (dialog === d) {
        d.busy = false;
        renderResume();
      }
    }
  } else if (action === "resume-confirm") {
    const d = dialog,
      p = d?.preview;
    if (!d || !p || d.busy || p.existing?.deleted) return;
    d.busy = true;
    renderResume();
    const origin = location.href;
    try {
      const result =
        p.existing ??
        (await request<{ sessionId: string }>(
          "/shared-conversations/" + d.id + "/resume",
          "POST",
          { version: p.version, through: p.through },
        ).catch(async (error) => {
          if (error instanceof ApiError && error.status < 500) throw error;
          const receipt = await request<Preview>(
            "/shared-conversations/" + d.id + "/resume",
          ).catch(() => null);
          if (receipt?.existing && !receipt.existing.deleted)
            return receipt.existing;
          throw error;
        }));
      if (dialog === d && location.href === origin) {
        dialog = null;
        closeOverlay();
        await readSession(result.sessionId);
        switchDraft(result.sessionId);
        rememberConversation(result.sessionId);
        go("S021", { session: result.sessionId });
      } else notify("La conversation est prête dans tes conversations.");
    } catch (e) {
      if (
        dialog === d &&
        e instanceof ApiError &&
        e.code === "IMPORT_SOURCE_CHANGED"
      )
        d.preview = null;
      if (dialog === d)
        d.error =
          e instanceof ApiError
            ? e.message
            : "La connexion a été interrompue. Réessaie : le même fil sera retrouvé.";
    } finally {
      if (dialog === d) {
        d.busy = false;
        renderResume();
      }
    }
  }
}
export function importedMessages(history: ImportedHistory | null | undefined) {
  if (!history) return "";
  return (
    '<div class="history-restored"><a href="' +
    href("S019", { shared: history.remoteId }) +
    '">Historique du compte</a> · ' +
    history.messages.length +
    " messages" +
    (history.truncated ? " · historique limité" : "") +
    "</div>" +
    history.messages
      .map(
        (m) =>
          '<article id="import-' +
          esc(m.id) +
          '" class="bubble ' +
          (m.role === "user" ? "user" : "nora") +
          '" data-import-message="' +
          esc(m.id) +
          '"><span class="user-initial">' +
          icon("book", 16) +
          '</span><header class="message-head"><strong>' +
          ({
            user: "Toi",
            assistant: "Assistant",
            system: "Système",
            tool: "Outil",
          }[m.role] ?? "Message") +
          '</strong><time datetime="' +
          esc(m.createdAt) +
          '">' +
          esc(messageDate(m.createdAt)) +
          '</time><div class="message-actions">' +
          (m.role === "user"
            ? '<button data-action="import-reuse" data-message="' +
              esc(m.id) +
              '" aria-label="Réutiliser la demande">' +
              icon("refresh", 15) +
              "</button>"
            : "") +
          '<button data-action="import-copy" data-message="' +
          esc(m.id) +
          '" aria-label="Copier le message">' +
          icon("copy", 15) +
          '</button></div></header><div class="message-body preserve-lines">' +
          (m.role === "assistant"
            ? renderChatContent(m.content)
            : esc(m.content)) +
          '</div><footer class="message-meta"><span>Importé</span><span>' +
          m.sequence +
          "</span>" +
          (m.state === "interrupted" ? "<span>Interrompu</span>" : "") +
          (m.attachments
            ? "<span>" + m.attachments + " pièce(s) jointe(s)</span>"
            : "") +
          "</footer></article>",
      )
      .join("")
  );
}
