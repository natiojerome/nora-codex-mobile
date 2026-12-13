import { missionFailureMessage } from "./mission-errors.js";
import { durableWorkControl } from "./durable-work.js";
import { workPlanBlock, teamBlock, workActivity } from "./conversation-work.js";
import { pageRefreshFeedback } from "./page-toolbar.js";
import { composerSendDisabled } from "./composer.js";
import { messageAttachments } from "./attachments.js";
import { fileExplorerControl } from "./workspace-file-controls.js";
import { renderChatMessage } from "./chat-forms.js";
import { assistantName, assistantLabel } from "./assistant.js";
import { usageBadge } from "./usage.js";
import { compactNumber, fullNumber, shortTimestamp } from "./format.js";
import { executionLabel, executionIcon } from "./execution.js";
import { desktopNavigation, desktopContext } from "./desktop.js";
import { avatar } from "./avatars.js";
import { appHeader } from "./chrome.js";
import {
  selection,
  conversations,
  progress,
  historyErrors,
  details,
} from "./conversations.js";
import { voice, voiceButton } from "./voice.js";
import { icon } from "./design-kit.js";
import { esc, statuses } from "./ui.js";
import type { Mission } from "./api.js";
import { state } from "./state.js";
import { preferences, title } from "./store.js";
import { route, href } from "./router.js";
import type { Screen } from "./catalog.js";
export const busy = (m: Mission) => ["queued", "running"].includes(m.status);
export const action = (id: string, label: string, ico = "", type = "soft") =>
  `<button class="button ${type}" data-action="${id}" title="${esc(label)}">${ico ? icon(ico, 18) : ""}<span class="action-label">${esc(label)}</span></button>`;
export const link = (
  id: string,
  label: string,
  ico = "file",
  params: Record<string, string | undefined> = {},
) =>
  `<a class="route-row" href="${href(id, params)}"><span class="rowicon">${icon(ico, 20)}</span><span title="${esc(label)}">${esc(label)}</span>${icon("chevron", 16)}</a>`;
export const note = (text: string) =>
  `<div class="callout">${icon("info", 18)}<span>${esc(text)}</span></div>`;
export const empty = (heading: string, text: string) =>
  `<section class="empty-state"><h2>${esc(heading)}</h2><p>${esc(text)}</p></section>`;
export const access = () =>
  empty(
    "Ton espace est privé",
    "Ouvre ton lien personnel pour envoyer une demande et retrouver tes conversations.",
  ) + action("connection", "Comment me connecter ?", "lock");
export function messageDate(date: string) {
  return shortTimestamp(date, state.engine?.profile?.timezone);
}
export function stamp(date: string) {
  const d = new Date(date);
  return Number.isFinite(d.getTime())
    ? new Intl.DateTimeFormat("fr-FR", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone:
          state.engine?.profile?.timezone ??
          Intl.DateTimeFormat().resolvedOptions().timeZone,
      }).format(d)
    : "Date non communiquée";
}
export function sessionTitle(id: string) {
  if (
    conversations.loading &&
    !details.has(id) &&
    !conversations.items.some((s) => s.id === id)
  )
    return "Chargement…";
  return (
    details.get(id)?.title ??
    conversations.items.find((s) => s.id === id)?.title ??
    title(id) ??
    conversations.items.find((s) => s.id === id)?.prompt.slice(0, 80) ??
    (state.missions.find((m) => m.sessionId === id)
      ? "Conversation du " +
        stamp(state.missions.find((m) => m.sessionId === id)!.createdAt)
      : undefined) ??
    "Nouvelle conversation"
  );
}
export function selected() {
  const id = route().mission ?? state.selectedMission;
  return id ? state.missions.find((m) => m.id === id) : state.missions.at(-1);
}
export function missionRows(list: Mission[]) {
  return list
    .map(
      (m) =>
        `<a class="mission-entry" href="${href("S021", { session: m.sessionId, mission: m.id })}"><span class="rowicon">${icon(busy(m) ? "activity" : "file", 20)}</span><span class="rowmain"><strong>${esc(m.displayPrompt ?? m.prompt)}</strong><small>${esc(stamp(m.createdAt))}</small></span><span class="badge ${m.status === "failed" ? "bad" : ""}">${esc(missionStatus(m))}</span></a>`,
    )
    .join("");
}
export function missionStatus(m: Mission) {
  if (busy(m)) {
    if (m.delegationPhase === "planned") return "Délégation en préparation";
    if (m.delegationPhase === "waiting") return "En attente de l’équipe";
    if (m.delegationPhase === "ready")
      return m.status === "running"
        ? "Synthèse en cours"
        : "Synthèse en attente";
  }
  return statuses[m.status] ?? m.status;
}
export function message(m: Mission, user: boolean) {
  const id = esc(m.id);
  const elapsed =
    !user && !busy(m) && m.updatedAt
      ? Math.max(
          0,
          Math.round(
            (Date.parse(m.updatedAt) - Date.parse(m.createdAt)) / 1000,
          ),
        )
      : null;
  const text = user
    ? (m.displayPrompt ?? m.prompt)
    : (m.result ??
      (busy(m) ? progress.get(m.id)?.text || null : null) ??
      (m.status === "cancelled"
        ? "Demande annulée."
        : m.status === "failed"
          ? missionFailureMessage(m.errorCode)
          : m.status === "needs_reconciliation"
            ? m.errorCode === "EXTERNAL_TOOL_OUTCOME_UNKNOWN"
              ? "Une action externe n’a pas encore de résultat confirmé. Nora conserve le travail déjà effectué."
              : "Le travail s’est interrompu. Tu peux reprendre là où Nora s’est arrêtée."
            : busy(m) && m.delegationPhase === "waiting"
              ? "J’attends les rapports de l’équipe."
              : busy(m) && m.delegationPhase === "ready"
                ? "Les rapports sont prêts pour la synthèse."
                : busy(m) && m.delegationPhase === "planned"
                  ? "Je prépare le travail à confier à l’équipe."
                  : m.status === "queued"
                    ? "Ta demande est en file d’attente."
                    : "Je m’en occupe…"));
  return `<article data-mission="${id}" class="bubble ${user ? "user" : "nora"}">${user ? `<span class="user-initial">${esc(preferences().name.slice(0, 1))}</span>` : avatar("nora", "message-avatar")}<header class="message-head"><strong title="${esc(user ? preferences().name : assistantName())}">${esc(user ? preferences().name : assistantName())}</strong><time datetime="${esc(user ? m.createdAt : (m.updatedAt ?? m.createdAt))}" title="${esc(stamp(user ? m.createdAt : (m.updatedAt ?? m.createdAt)))} · ${esc(state.engine?.profile?.timezone ?? "Heure locale")}">${esc(messageDate(user ? m.createdAt : (m.updatedAt ?? m.createdAt)))}</time><div class="message-actions">${user && !m.scriptId ? `<button aria-label="${["failed", "cancelled", "needs_reconciliation"].includes(m.status) ? "Reprendre la demande" : "Relancer la demande"}" data-action="retry" data-mission="${id}">${icon("refresh", 15)}</button>` : ""}<button aria-label="Copier le message" data-action="copy" data-mission="${id}" data-who="${user ? "user" : "nora"}">${icon("copy", 15)}</button></div></header><div class="message-body">${!user ? workPlanBlock(m) : ""}${user ? esc(text) + messageAttachments(m) : (busy(m) ? workActivity(m) : "") + (busy(m) ? "" : renderChatMessage(m, text))}${!user ? teamBlock(m) : ""}${!user && ["failed", "cancelled", "needs_reconciliation"].includes(m.status) ? `<div class="message-status"><button class="button soft" data-action="continue-work" data-mission="${id}">Reprendre</button>${m.status === "needs_reconciliation" ? `<button class="button text" data-action="review-effects" data-mission="${id}">Détails de l’interruption</button>` : ""}</div>` : ""}</div>${!user ? `<footer class="message-meta ${m.engine && m.engine.model.length > 30 ? "long-model" : ""}">${m.scriptId ? `<span>Script</span><span class="message-model">Résumé du dossier</span>` : m.engine ? `<span>${esc(m.engine.provider === "chatgpt" ? "ChatGPT" : m.engine.provider === "openai-api" ? "OpenAI API" : "OpenRouter")}</span><span class="message-model" title="${esc(m.engine.model)}">${esc(m.engine.model)}</span>` : ""}${elapsed !== null ? `<span title="Durée totale, attente comprise">${elapsed} s</span>` : ""}${progress.get(m.id)?.tokens != null ? `<span class="message-tokens" title="${esc(fullNumber(progress.get(m.id)!.tokens!))} tokens" aria-label="${esc(fullNumber(progress.get(m.id)!.tokens!))} tokens utilisés">${esc(compactNumber(progress.get(m.id)!.tokens!))} tok</span>` : ""}${m.result ? `<button data-action="voice-read" data-mission="${id}" aria-label="${voice.speaking ? "Arrêter la lecture" : "Lire la réponse"}">${icon(voice.speaking ? "stop" : "speaker", 14)}</button>` : ""}</footer>` : ""}</article>`;
}
export function composer(global = false) {
  if (!global && (!state.session || !details.has(state.session)))
    return '<footer class="footer"><p class="conversation-loading" role="status">Ouverture de la conversation…</p></footer>';
  if (!global && historyErrors.get(state.session ?? "")?.missing) return "";
  const chosen = global ? state.engine?.profile : selection();
  return `<footer class="footer"><form id="${global ? "global-composer" : "composer"}" class="compose-stack">${!global ? `<div role="status" class="compose-feedback"></div>` : ""}${!global && voice.opening ? '<div class="voice-status" role="status"><span class="spinner"></span> Connexion à Codex…</div>' : ""}${!global && voice.processing ? '<div class="voice-status" role="status"><span class="spinner"></span> Finalisation de la dictée…</div>' : ""}${!global && voice.listening ? `<div class="voice-status" role="status"><span class="recording-dot"></span> Écoute… ${esc(voice.interim)}<button type="button" data-action="voice-toggle">Terminer</button></div>` : ""}${!global && state.attachmentUploading ? `<p class="attachment-progress" role="status">${esc(state.attachmentProgress || "Transfert des fichiers…")}</p>` : ""}<div class="compose-input"><textarea id="${global ? "global-prompt" : "prompt"}" rows="1" aria-label="Ta demande à ${esc(assistantName())}" placeholder="Écrire à ${esc(assistantName())}…" maxlength="40000" ${state.pending ? "disabled" : ""} ${!global && (voice.opening || voice.listening || voice.processing) ? "readonly" : ""}>${esc(global ? state.globalDraft : state.draft)}</textarea></div><div class="composer-toolbar"><button type="button" class="compose-model" data-action="${global ? "model-open-default" : "model-open"}" aria-label="${global ? "Modèle par défaut" : "Modèle de cette conversation"}">${icon("cpu", 14)}<span class="engine-model-label">${esc(chosen?.model ?? "Modèle")}</span>${icon("down", 12)}</button><div class="composer-actions"><button class="iconbutton" type="button" data-action="quick-prompts" data-global="${global}" ${!global && (voice.opening || voice.listening || voice.processing) ? "disabled" : ""} aria-label="Prompts rapides">${icon("spark", 20)}</button><button class="iconbutton attachment-tool" type="button" ${global ? 'data-action="global-attach"' : 'data-go="S115"'} ${!global && (voice.opening || voice.listening || voice.processing) ? "disabled" : ""} aria-label="Joindre des fichiers" ${!global && state.attachments.length ? `aria-description="${state.attachments.length} pièce${state.attachments.length > 1 ? "s" : ""} jointe${state.attachments.length > 1 ? "s" : ""}"` : ""}>${icon("attach", 20)}${!global && state.attachments.length ? `<span class="attachment-count" aria-hidden="true">${state.attachments.length}</span>` : ""}</button>${global ? `<button type="button" class="iconbutton voice-button" data-action="global-voice" aria-label="Dicter une demande">${icon("mic", 20)}</button>` : voiceButton()}<button type="submit" class="iconbutton send" aria-label="Envoyer" ${composerSendDisabled(global ? state.globalDraft : state.draft, global) ? "disabled" : ""}>${icon(state.pending ? "clock" : "send", 20)}</button></div></div></form></footer>`;
}
export function frame(
  meta: Screen,
  body: string,
  options: {
    chat?: boolean;
    notice?: string;
    title?: string;
    subtitle?: string;
    creationDisabled?: boolean;
    footer?: string;
    private?: boolean;
    noNav?: boolean;
  } = {},
) {
  const chat = options.chat === true;
  const title = options.title ?? assistantLabel(meta.title);
  const locked = options.private !== false && !state.authenticated;
  const creation = !locked
    ? meta.id === "S061" && state.account?.mcpConnections
      ? { action: "mcp-add", label: "Ajouter un serveur MCP" }
      : meta.id === "S153"
        ? { action: "memory-new", label: "Nouveau souvenir" }
        : ["S003", "S019"].includes(meta.id)
          ? { action: "new-chat", label: "Nouvelle conversation" }
          : meta.id === "S151"
            ? { action: "skills-package-open", label: "Ajouter un skill" }
            : meta.id === "S007"
              ? { route: "S008", label: "Nouveau projet" }
              : ["S109", "S113"].includes(meta.id)
                ? { route: "S110", label: "Créer un prompt" }
                : null
    : null;
  const fab = creation
    ? "action" in creation
      ? `<button class="creation-fab" ${options.creationDisabled ? "disabled" : ""} data-action="${creation.action}" aria-label="${creation.label}" title="${creation.label}">${icon("plus", 24)}</button>`
      : `<a class="creation-fab" href="${href(creation.route!, creation.route === "S110" ? { session: route().session ?? "" } : {})}" aria-label="${creation.label}" title="${creation.label}">${icon("plus", 24)}</a>`
    : "";
  const subtitles: Record<string, string> = {
    S003: new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "long",
    }).format(new Date()),
    S007: "Tes espaces de travail",
    S019: "Tes échanges avec Nora",
    S055: "Connexions et modèles par défaut",
    S061: "Serveurs et accès de ce profil",
    S109: "Ta bibliothèque de prompts",
    S079: "Ton espace Nora",
    S150: "Profils et délégation",
  };
  const workspace = state.session
    ? details.get(state.session)?.workspace
    : undefined;
  const subtitle =
    options.subtitle ??
    (chat
      ? state.session && details.get(state.session)?.project?.name
        ? details.get(state.session)!.project!.name
        : workspace === "demo"
          ? "Espace personnel"
          : (workspace ?? "Conversation")
      : assistantLabel(subtitles[meta.id] ?? meta.domain));
  let tools = "",
    headerActions = "";
  if (!locked) {
    const template = document.createElement("template");
    template.innerHTML = body;
    for (const control of template.content.querySelectorAll(
      "[data-page-refresh]",
    )) {
      headerActions += control.outerHTML;
      control.remove();
    }
    for (const selector of [
      "#settings-toolbar",
      "#conversation-toolbar",
      "#notification-toolbar",
      "#automation-toolbar",
      "#persona-toolbar",
      "#team-toolbar",
      "#memory-search-form",
      "#capability-toolbar",
      "#tools-toolbar",
      "#skills-toolbar",
      "#data-search-form",
      "label:has(#mission-search)",
      "label:has(#prompt-search)",
      ...(["S109", "S113"].includes(meta.id) ? [".segment"] : []),
    ]) {
      const control = template.content.querySelector(selector);
      if (control) {
        tools += control.outerHTML;
        control.remove();
      }
    }
    // Consecutive navigation rows form one list; page actions have their own rhythm.
    for (const selector of [".route-row", ".button"]) {
      for (const node of Array.from(template.content.children)) {
        if (node.parentNode !== template.content || !node.matches(selector))
          continue;
        const group = document.createElement("div");
        group.className =
          selector === ".route-row" ? "route-list" : "page-actions";
        node.before(group);
        let next: Element | null = node;
        while (next && next.matches(selector)) {
          const sibling: Element | null = next.nextElementSibling;
          group.append(next);
          next = sibling;
        }
      }
    }
    body = template.innerHTML;
  }
  const extra = chat
    ? `<div class="conversation-controls">${fileExplorerControl(true)}<button class="iconbutton execution-indicator" aria-haspopup="dialog" data-action="execution-conversation" aria-label="Mode d’exécution : ${esc(executionLabel())}" title="${esc(executionLabel())}">${executionIcon()}</button><button class="iconbutton rename-trigger" data-action="rename" aria-label="Renommer la conversation">${icon("pen", 20)}</button><button class="iconbutton" data-go="S116" aria-label="Réglages de la conversation">${icon("sliders", 20)}</button></div>${usageBadge()}${durableWorkControl()}${options.notice ?? ""}`
    : "";
  return `<div class="runtime-shell">${desktopNavigation()}<main class="app actual ${chat ? "conversation" : ""} ${fab ? "has-fab" : ""}" data-screen="${meta.id}">${appHeader({ title, subtitle, tools, extra, actions: headerActions })}<section class="content" tabindex="-1">${locked ? access() : pageRefreshFeedback() + body}</section>${!locked && chat ? composer() : (options.footer ?? "")}${fab}</main>${chat && !locked ? desktopContext() : ""}</div>`;
}
export function input(
  name: string,
  label: string,
  value = "",
  type = "text",
  required = false,
) {
  return `<label class="field"><span>${esc(label)}</span>${type === "textarea" ? `<textarea name="${name}" maxlength="16000" ${required ? "required" : ""}>${esc(value)}</textarea>` : `<input name="${name}" type="${type}" value="${esc(value)}" maxlength="120" ${required ? "required" : ""}>`}</label>`;
}
