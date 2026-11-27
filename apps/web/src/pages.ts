import { dataPage, dataRoute, sharedHistory } from "./remote-data.js";
import { catalog, liveIds, type Screen } from "./catalog.js";
import { state } from "./state.js";
import { route, href } from "./router.js";
import { prompts, preferences, archived } from "./store.js";
import { esc, statuses } from "./ui.js";
import { icon } from "./design-kit.js";
import {
  action,
  link,
  note,
  empty,
  access,
  frame,
  missionRows,
  sessionTitle,
  message,
  counters,
  selected,
  input,
  stamp,
  busy,
} from "./components.js";
const localNote = () =>
  note(
    "Ces préférences et Prompts sont conservés sur cet appareil. Ils ne sont pas encore synchronisés avec le serveur.",
  );
const metrics = () =>
  empty(
    "Données non communiquées",
    "Le moteur raccordé ne fournit actuellement ni le contexte utilisé, ni les quotas, ni les prochains resets à cette interface. Aucune estimation n’est affichée.",
  ) + link("S085", "Voir les capacités du moteur", "server");
function menu() {
  return (
    `<div class="menu-profile"><img src="/assets/drone.png" alt=""><div><h2>${esc(preferences().name)}</h2><p>${state.authenticated ? "Espace privé connecté" : "Aperçu public"}</p></div></div>` +
    [
      ["S019", "Conversations", "book"],
      ["S007", "Projets", "folder"],
      ["S013", "Mes demandes", "check"],
      ["S031", "Agents", "team"],
      ["S049", "Tâches et routines", "calendar"],
      ["S052", "Workflows", "link"],
      ["S043", "Skills", "puzzle"],
      ["S109", "Prompts", "file"],
      ["S061", "Connexions", "link"],
      ["S055", "Modèles et fournisseurs", "cpu"],
      ["S079", "Réglages", "sliders"],
    ]
      .map(([id, label, ico]) => link(id!, label!, ico!))
      .join("") +
    `<div class="divider"></div>${link("catalogue", "Toutes les interfaces · 128 écrans", "layers")}` +
    (state.authenticated
      ? action("logout", "Se déconnecter", "lock")
      : action("connection", "Comment me connecter ?", "lock"))
  );
}
function promptList(currentOnly = false) {
  const items = prompts().filter(
    (p) =>
      p.usage === state.promptTab &&
      (!currentOnly ||
        p.scope !== "conversation" ||
        p.sessionId === state.session),
  );
  return (
    localNote() +
    `<div class="segment"><button data-action="prompt-tab" data-tab="insert" class="${state.promptTab === "insert" ? "selected" : ""}">À insérer</button><button data-action="prompt-tab" data-tab="active" class="${state.promptTab === "active" ? "selected" : ""}">Pour la conversation</button></div><label class="field"><span>Rechercher un prompt</span><input id="prompt-search" type="search"></label>${link("S110", "Créer un prompt", "plus")}` +
    (items.length
      ? `<div id="prompt-list">${items.map((p) => `<section class="card prompt-item" data-name="${esc(p.name.toLowerCase())}"><div class="flex between"><h2>${esc(p.name)}</h2><a class="iconbutton" aria-label="Modifier le prompt" href="${href("S111", { prompt: p.id })}">${icon("pen", 18)}</a></div><p>${esc(p.body.slice(0, 180))}</p><span class="badge">${p.usage === "insert" ? "À insérer" : "Pour la conversation"}</span><div class="actions">${p.usage === "insert" ? `<button class="button primary" data-action="insert-prompt" data-prompt="${p.id}">Insérer</button>` : `<button class="button soft" data-action="toggle-prompt" data-prompt="${p.id}">${p.active ? "Désactiver" : "Activer"}</button>`}</div></section>`).join("")}</div>`
      : empty(
          "Aucun prompt enregistré",
          "Crée un prompt, puis insère-le dans le brouillon ou active-le pour une conversation.",
        ))
  );
}
function promptForm(edit: boolean) {
  const p = edit ? prompts().find((x) => x.id === route().prompt) : undefined;
  return (
    localNote() +
    `<form id="prompt-form" data-prompt="${esc(p?.id ?? "")}">${input("name", "Nom du prompt", p?.name ?? "", "text", true)}${input("body", "Contenu du prompt", p?.body ?? "", "textarea", true)}<label class="field"><span>Usage</span><select name="usage"><option value="insert" ${p?.usage !== "active" ? "selected" : ""}>À insérer dans le brouillon</option><option value="active" ${p?.usage === "active" ? "selected" : ""}>Pour la conversation</option></select></label><label class="field"><span>Portée</span><select name="scope"><option value="personal" ${p?.scope !== "conversation" ? "selected" : ""}>Mes conversations sur cet appareil</option><option value="conversation" ${p?.scope === "conversation" ? "selected" : ""}>Cette conversation uniquement</option></select></label><button type="submit" class="button primary">Enregistrer le prompt</button>${p ? `<button type="button" class="button text" data-action="delete-prompt" data-prompt="${p.id}">Supprimer</button>` : ""}</form>`
  );
}
function conversation() {
  const history = state.missions
    .filter((m) => m.sessionId === state.session)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return (
    counters() +
    (history.length
      ? history.map((m) => message(m, true) + message(m, false)).join("")
      : `<div class="chat-empty"><img src="/assets/drone.png" alt=""><h2>Je t’écoute.</h2><p>Pose une question ou décris le résultat attendu.</p><small>Espace de test · lecture seule</small></div>`)
  );
}
function detail() {
  const m = selected();
  return m
    ? `<span class="badge">${esc(statuses[m.status] ?? m.status)}</span><h2>${esc(m.prompt)}</h2><p>${esc(stamp(m.createdAt))}</p>${m.result ? `<article class="doc"><p class="result-text">${esc(m.result)}</p></article>` : note(m.errorCode ? "La demande s’est interrompue : " + m.errorCode : "Le résultat n’est pas encore disponible.")}${link("S021", "Ouvrir la conversation", "book", { session: m.sessionId, mission: m.id })}${link("S040", "Ouvrir le journal", "terminal", { mission: m.id })}${link("S119", "Détail de la réponse", "cpu", { mission: m.id })}${busy(m) ? action("cancel", "Arrêter cette demande", "stop") : action("retry", "Relancer cette demande", "refresh")}`
    : empty(
        "Aucune demande sélectionnée",
        "Retrouve une demande dans Activité.",
      ) + link("S037", "Voir l’activité", "activity");
}
export function catalogPage() {
  const groups = [...new Set(catalog.map((s) => s.domain))];
  const html = `<p class="lead">128 écrans Station claire. Les aperçus affichent les maquettes avec des données d’exemple ; les écrans actifs utilisent les données disponibles.</p><label class="field"><span>Trouver un écran</span><input id="catalog-search" type="search" placeholder="Conversation, voix, Prompts…"></label>${groups
    .map(
      (group) =>
        `<section class="catalog-group"><h2>${esc(group)}</h2>${catalog
          .filter((s) => s.domain === group)
          .map(
            (s) =>
              `<a class="catalog-entry" data-name="${esc((s.title + " " + s.id + " " + s.domain).toLowerCase())}" href="${href(s.id)}"><span>${s.id} · ${esc(s.title)}</span><small>${liveIds.has(s.id) ? "Vue active" : "Aperçu"}</small></a>`,
          )
          .join("")}</section>`,
    )
    .join("")}`;
  return frame(
    {
      id: "catalogue",
      title: "Toutes les interfaces",
      domain: "Réglages",
      format: "mobile",
      html: "",
      destinations: [],
    },
    html,
    { private: false },
  );
}
export function actual(meta: Screen): string | null {
  if (dataRoute(meta.id)) return dataPage(meta);

  let body = "",
    pageTitle = meta.title,
    chat = false,
    publicPage = false,
    footer = "";
  switch (meta.id) {
    case "S125":
      publicPage = true;
      body =
        empty(
          "Ce lien a expiré ou a déjà été utilisé.",
          "Ouvre un nouveau lien personnel pour te connecter. Tes données sont conservées.",
        ) + action("connection", "Comment me connecter ?", "lock");
      break;
    case "S001":
    case "S126":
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
          "Le moteur natif et la session privée sont disponibles. Les connexions de données et la voix restent à configurer.",
        ) +
        link("S085", "Capacités du moteur", "server") +
        link("S079", "Mes préférences", "sliders");
      break;
    case "S003":
    case "S097":
      publicPage = true;
      pageTitle = "Le QG";
      body =
        `<div class="home-welcome"><div><h2>Bonjour ${esc(preferences().name)}.</h2><p>Qu’est-ce qu’on fait avancer ?</p></div><img src="/assets/drone.png" alt="Le drone de Nora"></div>` +
        (state.authenticated
          ? `<section class="card soft"><h3>Suivi des demandes</h3><p>${state.missions.filter(busy).length} en cours parmi les demandes chargées</p>${link("S037", "Voir l’activité", "activity")}</section>${state.missions.length ? `<h3>Dernièrement</h3>${missionRows(state.missions.slice(-3).reverse())}` : empty("On commence ?", "Ta première demande apparaîtra ici.")}`
          : access());
      body = `<div class="home-dashboard"><div>${body}</div><aside class="desktop-home-panel"><img src="/assets/drone.png" alt=""><h2>Parler à Nora</h2><p>Confie une demande, fais le point ou reprends une conversation.</p>${action("voice", "Démarrer la voix", "mic", "primary")}${link("S021", "Écrire à Nora", "pen")}${link("S019", "Mes conversations", "book")}</aside></div>`;
      footer = `<footer class="footer">${action("voice", "Parler à Nora", "mic", "primary")}${link("S021", "Écrire à Nora", "pen")}</footer>`;
      break;
    case "S006":
      body = menu();
      publicPage = true;
      break;
    case "S004":
      body = `<label class="field"><span>Rechercher dans les demandes chargées</span><input id="mission-search" type="search"></label><div id="mission-list">${missionRows(state.missions)}</div>`;
      break;
    case "S005":
      body = state.missions.length
        ? missionRows(state.missions.filter((m) => !busy(m)).reverse())
        : empty(
            "Aucun résultat à signaler",
            "Les résultats de tes demandes apparaîtront ici.",
          );
      break;
    case "S007":
    case "S009":
      body = `<p class="lead">Un espace est raccordé au moteur.</p><section class="card"><h2>Espace de test</h2><span class="badge">Lecture seule</span><p>Interroge les fichiers de démonstration sans les modifier.</p>${link("S122", "Ouvrir une conversation", "book")}</section>${note("Les projets MCP ne sont pas encore raccordés à cette interface.")}${link("S008", "Voir la création de projet · aperçu", "folder")}`;
      break;
    case "S013":
    case "S037":
      pageTitle = meta.id === "S013" ? "Mes demandes" : "Activité";
      body = state.missions.length
        ? missionRows([...state.missions].reverse())
        : empty(
            "Aucune demande envoyée",
            "Écris à Nora pour lancer une première mission.",
          );
      body += state.nextAfter
        ? action("load-more", "Charger d’autres demandes", "plus")
        : "";
      break;
    case "S019":
    case "S024": {
      const ids = [...new Set(state.missions.map((m) => m.sessionId))].filter(
        (id) =>
          state.showArchived
            ? archived().includes(id)
            : !archived().includes(id),
      );
      body =
        sharedHistory() +
        action(
          "show-archives",
          state.showArchived ? "Voir mes conversations" : "Voir les archives",
          "folder",
        ) +
        link("S122", "Nouvelle conversation", "newchat") +
        (ids.length
          ? ids
              .reverse()
              .map(
                (id) =>
                  link("S021", sessionTitle(id), "book", { session: id }) +
                  (state.showArchived
                    ? `<button class="button text" data-action="restore-conversation" data-session="${id}">Restaurer sur cet appareil</button>`
                    : ""),
              )
              .join("")
          : empty("Aucune conversation", "Commence un échange avec Nora.")) +
        (state.nextAfter
          ? action("load-more", "Charger l’historique", "plus")
          : "");
      break;
    }
    case "S020":
    case "S122":
    case "S021":
    case "S022":
    case "S023":
      chat = true;
      pageTitle =
        state.authenticated && state.session
          ? sessionTitle(state.session)
          : "Nouvelle conversation";
      body = conversation();
      break;
    case "S016":
    case "S039":
    case "S041":
    case "S042":
    case "S094":
    case "S095":
    case "S096":
      body = detail();
      break;
    case "S038":
      body =
        empty(
          "Capacité gérée côté serveur",
          "La file applique les limites de l’installation. Cette interface ne reçoit pas encore le détail des plafonds.",
        ) + link("S037", "Voir les demandes", "activity");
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
    case "S059":
    case "S117":
    case "S118":
    case "S123":
      body = metrics();
      break;
    case "S067":
    case "S068":
    case "S115":
      body =
        `<p class="lead">Les fichiers restent dans ce navigateur jusqu’à l’envoi de la demande.</p><div class="actions">${action("choose-file", "Fichier texte", "attach", "primary")}${action("photo", "Photo", "image")}</div>` +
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
        note(
          "Les photos et l’envoi d’images nécessitent un moteur compatible ; ils ne sont pas encore disponibles.",
        ) +
        link("S021", "Revenir au message", "book");
      break;
    case "S069":
      body = state.attachments.length
        ? state.attachments
            .map(
              (f) =>
                `<article class="doc"><h2>${esc(f.name)}</h2><pre class="code">${esc(f.text)}</pre></article>`,
            )
            .join("")
        : selected()?.result
          ? `<article class="doc"><pre class="result-text">${esc(selected()?.result)}</pre></article>`
          : empty(
              "Aucun document ouvert",
              "Joins un fichier texte ou ouvre un résultat.",
            );
      break;
    case "S079":
    case "S100":
      body =
        localNote() +
        `<form id="preferences-form">${input("name", "Nom affiché", preferences().name, "text", true)}<label class="field"><span>Taille du texte</span><select name="scale"><option value="normal" ${preferences().scale === "normal" ? "selected" : ""}>Normale</option><option value="large" ${preferences().scale === "large" ? "selected" : ""}>Grande</option></select></label><label class="checkrow"><input name="reduceMotion" type="checkbox" ${preferences().reduceMotion ? "checked" : ""}>Réduire les animations</label><button class="button primary">Enregistrer sur cet appareil</button></form>${link("S080", "Apparence", "image")}${link("S081", "Accessibilité", "eye")}${link("S082", "Notifications", "bell")}${link("S083", "Ma session", "lock")}${link("S085", "Moteur et capacités", "server")}${link("catalogue", "Toutes les interfaces", "layers")}`;
      break;
    case "S080":
    case "S081":
      publicPage = true;
      body =
        empty(
          "Station claire",
          "Thème lumineux, texte ajustable et préférence de mouvement respectée.",
        ) +
        action("font", "Basculer la taille du texte", "eye") +
        action("motion", "Basculer les animations", "sliders") +
        localNote();
      break;
    case "S082":
      body =
        empty(
          "Notifications de cet onglet",
          "Les notifications sont limitées au navigateur ouvert. Les notifications push mobiles ne sont pas encore raccordées.",
        ) + action("notifications", "Autoriser les notifications", "bell");
      break;
    case "S083":
      body =
        empty(
          "Cette session est connectée",
          "Le cookie de session est privé et inaccessible au JavaScript. La liste des autres appareils n’est pas encore disponible.",
        ) + action("logout", "Se déconnecter de ce navigateur", "lock");
      break;
    case "S084":
    case "S116":
    case "S121":
      body = `<p class="lead">Ces limites sont imposées par le moteur raccordé.</p>${link("S121", "Modèle · configuration serveur", "cpu")}${link("S043", "Skills · aperçu", "puzzle")}${link("S066", "Outils · aperçu", "tool")}${note("Lecture seule. Le fournisseur et le modèle par défaut se règlent dans Modèles. Les outils et autorisations avancés restent à raccorder.")}${link("S113", "Prompts actifs", "file")}${link("S085", "Capacités disponibles", "server")}`;
      break;
    case "S085":
    case "S088":
      body = `<section class="card"><h2>Codex CLI ${esc(state.engine?.version ?? "")}</h2><p>${state.engine?.available ? "Moteur joignable" : state.capabilities ? "API joignable · connexion du fournisseur à vérifier" : "Moteur indisponible"}</p><p>Fournisseur : ${esc(state.engine?.profile?.provider ?? "à configurer")}</p><p>Modèle : ${esc(state.engine?.profile?.model ?? "à choisir")}</p><p>Configuration : ${state.engine?.ready ? "terminée" : "incomplète"}</p><p>Voix : non raccordée</p><p>Outils MCP : non raccordés au moteur</p></section>${link("S055", "Fournisseurs et modèles", "cpu")}${action("refresh", "Actualiser le diagnostic", "refresh")}${state.error ? note(state.error) : ""}`;
      break;
    case "S089":
      body =
        empty(
          "Exporter tes données chargées",
          "Le fichier contient les demandes et réponses actuellement chargées. Charge les pages précédentes si tu veux un historique plus complet.",
        ) + action("export", "Télécharger l’export JSON", "download");
      break;
    case "S091":
      body =
        empty(
          "Aucun projet MCP raccordé",
          "L’espace de test reste disponible pour essayer le moteur.",
        ) + link("S007", "Ouvrir les projets", "folder");
      break;
    case "S093":
      body =
        empty(
          navigator.onLine ? "Connexion réseau présente" : "Tu es hors ligne",
          navigator.onLine
            ? "Si une demande échoue, réessaie après vérification. Le brouillon reste conservé."
            : "Le brouillon est conservé dans ce navigateur. Aucun envoi n’est tenté tant que la connexion manque.",
        ) + action("refresh", "Vérifier la connexion", "wifi");
      break;
    case "S098":
      body =
        empty(
          "La voix n’est pas encore raccordée",
          "Tu peux utiliser le clavier dès maintenant. Le micro sera activé uniquement après ton geste et l’autorisation de ton téléphone.",
        ) +
        link("S021", "Continuer par écrit", "pen") +
        link("S026", "Voir l’interface vocale · aperçu", "mic");
      break;
    case "S109":
    case "S113":
      body = promptList(meta.id === "S113");
      break;
    case "S110":
    case "S111":
      body = promptForm(meta.id === "S111");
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
    case "S114":
      body =
        note(
          "La portée se choisit dans l’éditeur : tes conversations sur cet appareil, ou cette conversation uniquement.",
        ) + link("S109", "Ouvrir les Prompts", "file");
      break;
    case "S119":
      body =
        metrics() +
        note(
          "La durée affichée dans une réponse terminée correspond au temps entre la création et la dernière mise à jour, attente comprise. Fournisseur, modèle et tokens ne sont pas encore communiqués.",
        );
      break;
    case "S120":
      body = detail();
      break;
    case "S127":
      body =
        link("S122", "Nouvelle conversation", "newchat") +
        link("S109", "Prompts", "file") +
        link("S115", "Ajouter du contenu", "attach") +
        link("S117", "Contexte et quotas", "cpu") +
        link("S116", "Réglages de conversation", "sliders");
      break;
    case "S128":
      body =
        action("rename", "Renommer cette conversation", "pen") +
        link("S113", "Prompts", "file") +
        link("S117", "Contexte", "file") +
        link("S118", "Quotas et resets", "clock") +
        action("export", "Exporter les demandes chargées", "download") +
        action("archive", "Archiver sur cet appareil", "folder");
      break;
    default:
      return null;
  }
  if (meta.id === "S116") {
    body = `<div class="sheet"><div class="handle"></div><h2>Réglages de conversation</h2><span class="badge">Configuration du serveur</span>${body}</div>`;
    footer =
      '<footer class="footer"><button class="button primary" data-go="S021">Terminé</button></footer>';
  }
  return frame(meta, body, {
    title: pageTitle,
    chat,
    private: !publicPage,
    footer,
    noNav: [
      "S110",
      "S111",
      "S112",
      "S114",
      "S115",
      "S116",
      "S117",
      "S118",
      "S119",
      "S120",
      "S121",
      "S123",
      "S125",
      "S126",
    ].includes(meta.id),
  });
}
