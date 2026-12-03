import { assistantFields } from "./assistant-settings.js";
import { assistantName } from "./assistant.js";
import { toolsPage } from "./tools.js";
import { notificationsPage } from "./notifications.js";
import { automationsPage } from "./automations.js";
import { importedMessages } from "./conversation-import.js";
import { pendingProfileChanges } from "./store.js";
import { details } from "./conversations.js";
import { promptList, promptForm, applyPromptFilter } from "./prompts.js";
import { promptRouteIds } from "./route-paths.js";
import { executionSummary } from "./execution.js";
import { memoryPage } from "./memory.js";
import { personasPage } from "./personas.js";
import { skillsPage } from "./skills.js";
import { avatar, characterGallery } from "./avatars.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import {
  conversations,
  historyErrors,
  progressErrors,
  lastConversation,
} from "./conversations.js";
import {
  dataPage,
  dataRoute,
  sharedHistory,
  conversationSyncSummary,
  remoteConversationRows,
} from "./remote-data.js";
import { type Screen } from "./catalog.js";
import { state } from "./state.js";
import { route, href, goBack, closePrompts } from "./router.js";
import { prompts, preferences, archived } from "./store.js";
import { esc } from "./ui.js";
import { icon } from "./design-kit.js";
import {
  action,
  link,
  note,
  empty,
  access,
  frame,
  missionRows,
  missionStatus,
  sessionTitle,
  message,
  selected,
  input,
  stamp,
  busy,
} from "./components.js";
function conversationNotice() {
  const problem = historyErrors.get(state.session ?? "");
  const history = state.missions.filter((m) => m.sessionId === state.session);
  if (!history.length || problem?.missing) return "";
  const unavailable =
    problem || history.slice(-3).some((m) => progressErrors.has(m.id));
  return unavailable
    ? `<div class="conversation-read-status" role="status"><span>Actualisation indisponible. Brouillon conservé.</span><button class="iconbutton" data-action="conversation-retry" aria-label="Réessayer l’actualisation">${icon("refresh", 18)}</button></div>`
    : "";
}
function conversation() {
  const problem = historyErrors.get(state.session ?? "");
  const history = state.missions
    .filter((m) => m.sessionId === state.session)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  if (
    problem &&
    (problem.missing ||
      (!history.length && !details.get(state.session ?? "")?.imported))
  )
    return (
      empty(
        problem.missing
          ? "Conversation introuvable"
          : "Historique indisponible",
        problem.missing
          ? "Ce fil n’existe pas sur cette installation."
          : "Réessaie de charger ce fil. Aucun nouveau fil n’a été créé.",
      ) +
      action("conversation-retry", "Réessayer", "refresh") +
      link("S019", "Mes conversations", "book")
    );
  const imported = details.get(state.session ?? "")?.imported;
  if (!history.length && !imported && conversations.loading)
    return `<div class="conversation-loading" role="status"><span class="spinner"></span> Chargement de la conversation…</div>`;
  return history.length || imported
    ? importedMessages(imported) +
        (conversations.historyNext.get(state.session ?? "")
          ? action("conversation-more", "Messages précédents", "plus")
          : "") +
        history
          .map(
            (m) =>
              message(m, true) +
              (m.delegationPhase
                ? `<button class="button soft" data-action="delegation-open" data-mission="${esc(m.id)}">Travail de l’équipe</button>`
                : "") +
              message(m, false),
          )
          .join("")
    : `<div class="chat-empty">${avatar("nora", "empty-avatar")}<h2>Je t’écoute.</h2><p>Pose une question ou décris le résultat attendu.</p></div>`;
}
function detail() {
  const m = selected();
  return m
    ? `<span class="badge">${esc(missionStatus(m))}</span><h2>${esc(m.prompt)}</h2><p>${esc(stamp(m.createdAt))}</p>${m.result ? `<article class="doc"><p class="result-text">${esc(m.result)}</p></article>` : note(m.errorCode ? "La demande s’est interrompue : " + m.errorCode : "Le résultat n’est pas encore disponible.")}${link("S021", "Ouvrir la conversation", "book", { session: m.sessionId, mission: m.id })}${link("S040", "Ouvrir le journal", "terminal", { mission: m.id })}${busy(m) ? action("cancel", "Arrêter cette demande", "stop") : action("retry", "Relancer cette demande", "refresh")}`
    : empty(
        "Aucune demande sélectionnée",
        "Retrouve une demande dans Activité.",
      ) + link("S037", "Voir l’activité", "activity");
}
export function actual(meta: Screen): string | null {
  if (meta.id === "S156") return toolsPage(meta);
  if (meta.id === "S155") return notificationsPage(meta);
  if (meta.id === "S154") return automationsPage(meta);
  if (meta.id === "S153") return memoryPage(meta);
  if (meta.id === "S152") return personasPage(meta);
  if (meta.id === "S151") return skillsPage(meta);
  if (dataRoute(meta.id)) return dataPage(meta);

  let body = "",
    pageTitle = meta.title,
    chat = false,
    publicPage = false,
    footer = "";
  switch (meta.id) {
    case "S150":
      body = characterGallery();
      break;
    case "S125":
      publicPage = true;
      body =
        empty(
          "Ce lien a expiré ou a déjà été utilisé.",
          "Ouvre un nouveau lien personnel pour te connecter. Tes données sont conservées.",
        ) + action("connection", "Comment me connecter ?", "lock");
      break;
    case "S001":
      publicPage = true;
      body =
        access() +
        note(
          "Le lien personnel est temporaire et à usage unique. Il est nécessaire uniquement pour ouvrir une nouvelle session.",
        );
      break;
    case "S002":
      body =
        empty(
          "Ton espace est prêt à être raccordé",
          "Choisis tes connexions et tes préférences pour travailler avec Nora.",
        ) +
        link("S085", "Capacités du moteur", "server") +
        link("S079", "Mes préférences", "sliders");
      break;
    case "S006": // Compatibility while startup resolves the legacy menu URL.
    case "S003":
      publicPage = true;
      pageTitle = "Aujourd’hui";
      body =
        `<div class="home-welcome"><div><h2>Bonjour ${esc(preferences().name)}.</h2><p>Qu’est-ce qu’on fait avancer ?</p></div>${avatar("nora", "welcome-avatar")}</div>` +
        (state.authenticated
          ? `<div class="home-summary"><span>${state.missions.filter(busy).length} demande${state.missions.filter(busy).length > 1 ? "s" : ""} en cours</span><a href="${href("S037")}">${icon("activity", 16)}Journal des demandes</a></div>${state.missions.length ? `<h3>Dernièrement</h3>${missionRows(state.missions.slice(-3).reverse())}` : empty("On commence ?", "Ta première demande apparaîtra ici.")}`
          : access());
      if (state.session || lastConversation() || state.missions.length)
        body += `<div class="home-resume">${link("S021", "Reprendre la conversation", "book")}</div>`;
      break;
    case "S004":
      body = `<label class="field"><span>Rechercher dans les demandes chargées</span><input id="mission-search" type="search"></label><div id="mission-list">${missionRows(state.missions)}</div>`;
      break;
    case "S037":
      pageTitle = "Activité";
      body = state.missions.length
        ? missionRows([...state.missions].reverse())
        : empty(
            "Aucune demande envoyée",
            "Écris à " + assistantName() + " pour lancer une première mission.",
          );
      body += state.nextAfter
        ? action("load-more", "Charger d’autres demandes", "plus")
        : "";
      break;
    case "S019": {
      if (route().shared) {
        body = sharedHistory();
        break;
      }
      const ids = conversations.items
        .map((s) => s.id)
        .filter(
          (id) =>
            conversations.trash ||
            (state.showArchived
              ? archived().includes(id)
              : !archived().includes(id)),
        );
      body =
        (conversations.trash
          ? '<h2>Corbeille</h2><p class="hint">Les copies sur ton compte sont archivées. Restaurer réactive la sauvegarde.</p>'
          : conversationSyncSummary()) +
        action(
          "conversation-trash",
          conversations.trash ? "Mes conversations" : "Corbeille",
          "trash",
        ) +
        (conversations.trash
          ? ""
          : action(
              "show-archives",
              state.showArchived
                ? "Voir mes conversations"
                : "Voir les archives",
              "folder",
            )) +
        (ids.length
          ? ids
              .map(
                (id) =>
                  (() => {
                    const summary = conversations.items.find(
                      (s) => s.id === id,
                    );
                    if (conversations.trash)
                      return `<section class="card conversation-trash-item"><strong>${esc(summary?.title ?? "Conversation")}</strong><button class="button soft" data-action="conversation-restore" data-session="${id}">Restaurer</button></section>`;
                    return `<div class="conversation-list-item"><a class="route-row conversation-entry" href="${href("S021", { session: id })}"><span class="rowicon">${icon("book", 18)}</span><span class="conversation-row-copy"><strong>${esc(sessionTitle(id))}</strong><small>${summary?.project ? esc(summary.project.name) + " · " : ""}${summary ? esc(stamp(summary.updatedAt)) : ""}${summary?.engine ? " · " + esc(summary.engine.model) : ""}</small></span>${icon("chevron", 16)}</a><button class="iconbutton conversation-delete-trigger" data-action="conversation-delete" data-session="${id}" aria-label="Supprimer la conversation ${esc(sessionTitle(id))}">${icon("trash", 20)}</button></div>`;
                  })() +
                  (state.showArchived
                    ? `<button class="button text" data-action="restore-conversation" data-session="${id}">Restaurer sur cet appareil</button>`
                    : ""),
              )
              .join("")
          : empty(
              conversations.trash ? "Corbeille vide" : "Aucune conversation",
              conversations.trash
                ? "Les conversations supprimées apparaîtront ici."
                : "Commence un échange avec " + assistantName() + ".",
            )) +
        (conversations.next
          ? action("sessions-more", "Charger l’historique", "plus")
          : "") +
        remoteConversationRows();
      break;
    }
    case "S122":
    case "S021":
      chat = true;
      pageTitle =
        state.authenticated && state.session
          ? sessionTitle(state.session)
          : "Nouvelle conversation";
      body = conversation();
      break;
    case "S039":
      body = detail();
      break;
    case "S040":
      body = state.events.length
        ? state.events
            .map(
              (e) =>
                `<section class="card"><h2>${esc(e.kind)}</h2><small>${esc(stamp(e.createdAt))}</small><details><summary>Voir les données de l’événement</summary><pre class="code">${esc(JSON.stringify(e.data, null, 2))}</pre></details></section>`,
            )
            .join("")
        : empty(
            "Aucun événement chargé",
            "Ouvre une demande puis son journal.",
          );
      break;
    case "S115":
      body =
        `<p class="lead">Les fichiers restent dans ce navigateur jusqu’à l’envoi de la demande.</p><div class="actions">${action("choose-file", "Fichier texte", "attach", "primary")}</div>` +
        (state.attachments.length
          ? state.attachments
              .map(
                (f) =>
                  `<section class="card"><h2>${esc(f.name)}</h2><p>${f.bytes} octets</p><button class="button soft" data-action="remove-file" data-file="${f.id}">Retirer</button></section>`,
              )
              .join("")
          : empty(
              "Aucun fichier joint",
              "Texte, Markdown, code, CSV ou JSON · 100 Ko maximum par fichier.",
            )) +
        link("S021", "Revenir au message", "book");
      break;
    case "S079":
      pageTitle = "Réglages";
      body =
        action(
          "execution-global",
          "Mode d’exécution · " + executionSummary(),
          "shield",
        ) +
        note("Le nom et l’affichage sont enregistrés dans ton profil Nora.") +
        `${pendingProfileChanges().length ? action("profile-pending", "Modifications en attente (" + pendingProfileChanges().length + ")", "clock") : ""}<form id="preferences-form">${assistantFields(preferences().assistantName, preferences().assistantAvatar)}${input("name", "Ton prénom", preferences().name, "text", true)}<label class="field"><span>Taille du texte</span><select name="scale"><option value="normal" ${preferences().scale === "normal" ? "selected" : ""}>Normale</option><option value="large" ${preferences().scale === "large" ? "selected" : ""}>Grande</option></select></label><label class="checkrow"><input name="reduceMotion" type="checkbox" ${preferences().reduceMotion ? "checked" : ""}>Réduire les animations</label><button class="button primary">Enregistrer dans mon profil</button></form>${link("S152", "Personnalité de " + assistantName(), "persona", { session: "" })}${link("S083", "Ma session", "lock")}${link("S085", "Moteur et capacités", "server")}`;
      break;
    case "S083":
      body =
        empty(
          "Cette session est connectée",
          "Le cookie de session est privé et inaccessible au JavaScript. La liste des autres appareils n’est pas encore disponible.",
        ) + action("logout", "Se déconnecter de ce navigateur", "lock");
      break;
    case "S116":
    case "S121":
      body = `<p class="lead">Ces limites sont imposées par le moteur raccordé.</p>${action("model-open", "Modèle de cette conversation", "cpu")}${note("Le mode d’exécution et le modèle de ce fil peuvent être choisis séparément du défaut global.")}${link("S152", "Personnalité de ce fil", "persona")}${link("S113", "Prompts actifs", "file")}${link("S085", "Capacités disponibles", "server")}${link("S128", "Options de cette conversation", "sliders")}`;
      break;
    case "S085":
      body = `<section class="card"><h2>Codex CLI ${esc(state.engine?.version ?? "")}</h2><p>${state.engine?.available ? "Moteur joignable" : state.capabilities ? "API joignable · connexion du fournisseur à vérifier" : "Moteur indisponible"}</p><p>Fournisseur : ${esc(state.engine?.profile?.provider ?? "à configurer")}</p><p>Modèle : ${esc(state.engine?.profile?.model ?? "à choisir")}</p><p>Configuration : ${state.engine?.ready ? "terminée" : "incomplète"}</p></section>${link("S055", "Fournisseurs et modèles", "cpu")}${action("refresh", "Actualiser le diagnostic", "refresh")}${state.error ? note(state.error) : ""}`;
      break;
    case "S089":
      body =
        empty(
          "Exporter tes données chargées",
          "Le fichier contient les demandes et réponses actuellement chargées. Charge les pages précédentes si tu veux un historique plus complet.",
        ) + action("export", "Télécharger l’export JSON", "download");
      break;
    case "S109":
    case "S113":
      body = promptList(meta.id === "S113");
      break;
    case "S110":
    case "S111":
      body = promptList();
      break;
    case "S112": {
      const p = prompts().find((x) => x.id === route().prompt);
      body = p
        ? `<article class="doc"><h2>${esc(p.name)}</h2><p>${esc(p.body)}</p></article><button class="button primary" data-action="insert-prompt" data-prompt="${p.id}">Insérer dans le brouillon</button>`
        : empty(
            "Choisis un prompt",
            "Ouvre la bibliothèque pour choisir un prompt.",
          ) + link("S109", "Prompts", "file");
      break;
    }
    case "S128":
      body =
        action("rename", "Renommer cette conversation", "pen") +
        link("S152", "Personnalité de ce fil", "persona") +
        link("S113", "Prompts", "file") +
        action("export", "Exporter les demandes chargées", "download") +
        action("archive", "Masquer dans ce profil", "folder");
      break;
    default:
      return null;
  }
  if (["S115", "S116", "S128"].includes(meta.id)) {
    body = conversation();
    chat = true;
    pageTitle = state.session ? sessionTitle(state.session) : "Conversation";
  }
  return frame(meta, body, {
    title: pageTitle,
    chat,
    notice: chat ? conversationNotice() : "",
    private: !publicPage,
    footer,
    noNav: ["S006", "S039", "S040", "S085", "S125"].includes(meta.id),
  });
}

export function closePageOverlay() {
  const id = route().id;
  if (promptRouteIds.has(id)) closePrompts();
  else if (["S115", "S116", "S128"].includes(id))
    goBack(href("S021", { session: state.session }));
}
export function renderPageOverlay() {
  const r = route();
  if (promptRouteIds.has(r.id) && !state.authenticated) {
    if (
      ["prompt-library", "prompt-preview", "prompt"].includes(
        overlayKind() ?? "",
      )
    )
      closeOverlay();
    return;
  }
  if (["S109", "S113"].includes(r.id)) {
    const template = document.createElement("template");
    template.innerHTML = promptList(r.id === "S113");
    const search = template.content.querySelector("label:has(#prompt-search)");
    const tabs = template.content.querySelector(".segment");
    const toolbar = (search?.outerHTML ?? "") + (tabs?.outerHTML ?? "");
    search?.remove();
    tabs?.remove();
    showOverlay("prompt-library", "Prompts", template.innerHTML, {
      tools: `<a class="iconbutton" href="${href("S110", { session: r.session ?? "" })}" aria-label="Créer un prompt">${icon("plus", 20)}</a>`,
      toolbar,
    });
    applyPromptFilter();
  } else if (["S110", "S111"].includes(r.id)) {
    showOverlay(
      "prompt",
      r.id === "S110" ? "Nouveau prompt" : "Modifier le prompt",
      promptForm(r.id === "S111"),
      {
        leading: `<button class="iconbutton" data-action="prompt-library-back" aria-label="Retour aux prompts">${icon("back", 20)}</button>`,
      },
    );
  } else if (r.id === "S112") {
    const p = prompts().find((x) => x.id === r.prompt);
    showOverlay(
      "prompt-preview",
      p?.name ?? "Prompt",
      p
        ? `<article class="doc preserve-lines">${esc(p.body)}</article>`
        : empty(
            "Prompt introuvable",
            "Ouvre la bibliothèque pour choisir un prompt.",
          ),
      {
        leading: `<button class="iconbutton" data-action="prompt-library-back" aria-label="Retour aux prompts">${icon("back", 20)}</button>`,
        footer: p
          ? `<button class="button primary" data-action="insert-prompt" data-prompt="${p.id}">Insérer dans le brouillon</button>`
          : "",
      },
    );
  } else if (r.id === "S115") {
    showOverlay(
      "attachments",
      "Pièces jointes",
      `<p class="overlay-caption">Fichiers texte · 100 Ko maximum par fichier.</p>${action("choose-file", "Choisir un fichier texte", "attach", "primary")}${state.attachments.length ? state.attachments.map((f) => `<div class="attached-row"><span>${esc(f.name)}<small>${f.bytes} octets</small></span><button class="iconbutton" data-action="remove-file" data-file="${f.id}" aria-label="Retirer ${esc(f.name)}">${icon("close", 18)}</button></div>`).join("") : '<p class="empty-prompts">Aucun fichier joint à cette demande.</p>'}`,
    );
  } else if (["S116", "S128"].includes(r.id)) {
    if (overlayKind() === "rename") return;
    showOverlay(
      "conversation-settings",
      "Cette conversation",
      `<p class="overlay-caption">${esc(state.session ? sessionTitle(state.session) : "")}</p>${action("execution-conversation", "Mode d’exécution", "shield")}${action("model-open", "Fournisseur et modèle", "cpu")}${!details.get(state.session ?? "")?.project ? action("conversation-project", "Associer à un projet", "folder") : ""}${link("S152", "Personnalité de ce fil", "persona")}${link("S113", "Prompts de ce fil", "file")}${action("shared-open", "Sauvegarde", "book")}${action("rename", "Renommer", "pen")}${action("export-conversation", "Exporter les messages", "download")}${action("archive", "Masquer dans ce profil", "folder")}${action("conversation-delete", "Supprimer la conversation", "trash")}`,
    );
  } else if (
    [
      "prompt-library",
      "prompt-preview",
      "prompt",
      "attachments",
      "conversation-settings",
    ].includes(overlayKind() ?? "")
  )
    closeOverlay();
}
