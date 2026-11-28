const paths = {
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m6 6 12 12M18 6 6 18",
  home: "m3 11 9-8 9 8M5 10v11h5v-7h4v7h5V10",
  chat: "M4 4h16v12H9l-5 4ZM8 8h8M8 12h5",
  folder: "M3 6h7l2 3h9v11H3Z",
  cpu: "M6 6h12v12H6ZM9 9h6v6H9ZM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4",
  down: "m6 9 6 6 6-6",
  chevron: "m9 5 7 7-7 7",
  plus: "M12 4v16M4 12h16",
  mic: "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM6 11v1a6 6 0 0 0 12 0v-1M12 18v4M8 22h8",
  stop: "M6 6h12v12H6Z",
  attach: "m9 13 7-7a4 4 0 0 1 6 6L11 23a6 6 0 0 1-8-8L14 4",
  send: "m3 3 18 9-18 9 4-9ZM7 12h14",
  copy: "M8 8h13v13H8ZM16 4V2H2v14h2",
  retry: "M20 8a9 9 0 1 0 1 8M20 3v6h-6",
  pen: "m5 15 11-11 4 4L9 19l-5 1ZM14 6l4 4",
  check: "m5 12 4 4L20 5",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 6v6l4 3",
  file: "M6 3h8l4 4v14H6ZM14 3v5h4M9 12h6M9 16h6",
  search: "M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm6 14 5 5",
  team: "M5 7h14v13H5ZM9 3h6M12 3v4M2 11v5M22 11v5M8 12h1M15 12h1M9 16h6",
  puzzle:
    "M3 9V4h6a3 3 0 1 1 6 0h6v5a3 3 0 1 0 0 6v6h-6a3 3 0 1 0-6 0H3v-6a3 3 0 1 0 0-6Z",
  quote: "M4 6h6v7H6v5H3v-6ZM14 6h6v7h-4v5h-3v-6Z",
  plug: "M8 3v5M16 3v5M6 8h12v4a6 6 0 0 1-12 0ZM12 18v4",
  settings: "M4 6h16M4 12h16M4 18h16M9 3v6M15 9v6M7 15v6",
};
const icon = (name, size = 20) =>
  '<svg width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  (paths[name] || paths.file) +
  '"/></svg>';
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const names = [
  ["nora", "Nora"],
  ["lin", "Lin"],
  ["atlas", "Atlas"],
  ["iris", "Iris"],
  ["milo", "Milo"],
  ["oscar", "Oscar"],
  ["lea", "Léa"],
  ["sacha", "Sacha"],
  ["alma", "Alma"],
  ["jules", "Jules"],
  ["zoe", "Zoé"],
  ["adam", "Adam"],
];
const avatar = (id = "nora") =>
  '<span class="avatar avatar-' + id + '" aria-hidden="true"></span>';
const button = (action, label, ico, cls = "icon") =>
  '<button type="button" class="' +
  cls +
  '" data-action="' +
  action +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(ico) +
  (cls === "menu-item" ? "<span>" + label + "</span>" : "") +
  "</button>";
const link = (view, label, ico) =>
  '<a href="?screen=' +
  view +
  '" data-view="' +
  view +
  '">' +
  icon(ico) +
  "<span>" +
  label +
  "</span></a>";
const root = document.querySelector("#app"),
  panel = document.querySelector("#panel");
let view = new URLSearchParams(location.search).get("screen") || "today",
  draft = "",
  voice = false,
  filter = "all",
  projectQuery = "",
  defaultModel = "Équilibré",
  model = "Équilibré",
  picked = model,
  modelFilter = "all",
  modelQuery = "",
  conversationTitle = "La prochaine version";
const messages = [
  { user: true, text: "Fais le point sur Nora mobile." },
  {
    user: false,
    text: "Les conversations reprennent correctement. Je te propose de valider le parcours d’accueil avant de continuer.",
    file: true,
  },
];
const projects = [
  [
    "Nora mobile",
    "Une assistante pour tes projets et ton quotidien.",
    "En cours",
    "active",
  ],
  ["Site Natio", "L’aperçu est prêt à être relu.", "À relire", "active"],
  ["Atelier", "Les prochaines idées à explorer.", "En pause", "paused"],
  ["Personnel", "Les petites choses qui comptent.", "En cours", "active"],
];
const models = [
  ["Équilibré", "Outils · Usage quotidien", false],
  ["Compact", "Gratuit · Outils", true],
  ["Approfondi", "Outils · Raisonnement", false],
  ["Rédaction", "Texte · Réponses rapides", true],
];
const info = {
  today: ["Aujourd’hui", "Samedi 28 novembre"],
  conversation: [() => conversationTitle, "Nora mobile"],
  projects: ["Projets", "Tes espaces de travail"],
  team: ["Personnages", "Une équipe, une seule interlocutrice"],
};
function toast(text) {
  const el = document.querySelector("#toast");
  el.textContent = text;
  el.classList.add("visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("visible"), 3500);
}
function close() {
  panel.close();
  panel.innerHTML = "";
}
function dialog(title, subtitle, body, footer = "") {
  panel.innerHTML =
    '<header class="dialog-head"><div><h2>' +
    title +
    "</h2><p>" +
    subtitle +
    "</p></div>" +
    button("close", "Fermer", "close") +
    "</header>" +
    body +
    (footer ? '<footer class="dialog-foot">' + footer + "</footer>" : "");
  if (!panel.open) panel.showModal();
}
function menu() {
  dialog(
    "Tes commandes",
    "Tout reste à portée de main",
    '<div class="dialog-body"><nav class="menu-main" aria-label="Navigation principale">' +
      [
        ["today", "Aujourd’hui", "home"],
        ["conversation", "Conversation", "chat"],
        ["projects", "Projets", "folder"],
      ]
        .map(
          ([v, n, i]) =>
            '<a href="?screen=' +
            v +
            '" data-view="' +
            v +
            '" class="' +
            (view === v ? "active" : "") +
            '">' +
            icon(i) +
            "<span>" +
            n +
            "</span></a>",
        )
        .join("") +
      '</nav><h3 class="menu-label">Avec Nora</h3><div class="menu-tools">' +
      link("team", "Personnages", "team") +
      button("demo-skills", "Skills", "puzzle", "menu-item") +
      button("demo-prompts", "Prompts", "quote", "menu-item") +
      button("models", "Modèles", "cpu", "menu-item") +
      button("demo-mcp", "Connexions MCP", "plug", "menu-item") +
      button("demo-routines", "Automatisations", "clock", "menu-item") +
      '</div><footer class="menu-footer"><span>' +
      avatar() +
      'Nora coordonne l’équipe</span><button data-action="demo-settings">Réglages</button></footer></div>',
  );
}
function home() {
  return (
    '<div class="intro">' +
    avatar() +
    '<p><strong>Bonjour Jérôme.</strong>On fait avancer quoi ?</p></div><div class="home-columns"><section><div class="section-title"><h2>À trancher</h2><span class="tag">1 décision</span></div><article class="decision"><div class="decision-top"><i></i>Nora mobile</div><div class="decision-body"><h3>L’accueil est prêt<br>à être relu.</h3><p>Valide le parcours ou dis à Nora ce qu’il faut ajuster.</p><a href="?screen=conversation" data-view="conversation" class="primary">Voir la proposition ' +
    icon("chevron", 16) +
    '</a></div></article></section><section><div class="section-title"><h2>Ça avance</h2>' +
    link("projects", "Tous les projets", "chevron") +
    '</div><a class="taskrow" href="?screen=conversation" data-view="conversation"><span class="tile">' +
    icon("chat") +
    '</span><span class="copy"><strong>Nora mobile</strong><small>Conversations · Vérification terminée</small></span><span class="tag lime">' +
    icon("check", 12) +
    '</span></a><a class="taskrow" href="?screen=projects" data-view="projects"><span class="tile">' +
    icon("folder") +
    '</span><span class="copy"><strong>Site Natio</strong><small>Un aperçu à relire</small></span>' +
    icon("chevron", 16) +
    '</a><div class="section-title upcoming"><h2>Ensuite</h2></div><div class="taskrow"><span class="tile">' +
    icon("clock") +
    '</span><span class="copy"><strong>Ton brief du matin</strong><small>Demain · 08:30</small></span><span class="tag orange">Prévu</span></div></section></div>'
  );
}
function chat() {
  return (
    messages
      .map(
        (m, i) =>
          '<article class="message ' +
          (m.user ? "user" : "nora") +
          '"><header class="message-head">' +
          (m.user ? "" : avatar()) +
          "<strong>" +
          (m.user ? "Jérôme" : "Nora") +
          "</strong><time>28 nov. · 10:" +
          String(12 + i).padStart(2, "0") +
          "</time>" +
          (m.user ? button("retry-" + i, "Relancer", "retry") : "") +
          button("copy-" + i, "Copier", "copy") +
          '</header><div class="message-body">' +
          esc(m.text) +
          (m.file
            ? '<a class="file" href="#preview" data-action="preview">' +
              icon("file", 18) +
              "Accueil — aperçu<small>Ouvrir</small></a>"
            : "") +
          "</div>" +
          (!m.user
            ? '<footer class="message-meta"><span>Démo</span><span>' +
              model +
              "</span><span>1,2 s</span><span>384 tok</span></footer>"
            : "") +
          "</article>",
      )
      .join("") +
    '<button class="progress" data-action="progress">' +
    icon("check", 18) +
    '<span class="copy">Nora a terminé la vérification</span><b>Voir</b>' +
    icon("chevron", 14) +
    '</button><button class="suggestion" data-action="suggest">Que reste-t-il à faire ?</button>'
  );
}
function projectRows() {
  const rows = projects.filter(
    (p) =>
      (filter === "all" || p[3] === filter) &&
      p
        .join(" ")
        .toLocaleLowerCase("fr")
        .includes(projectQuery.toLocaleLowerCase("fr")),
  );
  return rows.length
    ? rows
        .map(
          (p) =>
            '<article class="project-row"><span class="tile">' +
            icon("folder", 23) +
            '</span><div class="copy"><a href="?screen=conversation" data-view="conversation"><h2>' +
            p[0] +
            "</h2><p>" +
            p[1] +
            '</p><span class="tag ' +
            (p[3] === "paused" ? "orange" : "lime") +
            '">' +
            p[2] +
            '</span></a></div><span class="chevron">' +
            icon("chevron", 17) +
            "</span></article>",
        )
        .join("")
    : '<p class="gallery-note">Aucun projet dans cette sélection.</p>';
}
function gallery() {
  return (
    '<p class="gallery-note">Tu parles avec Nora. Les autres personnages apparaissent dans le suivi ; leurs spécialités restent à définir.</p><div class="gallery">' +
    names
      .map(
        ([id, n]) =>
          "<figure>" +
          avatar(id) +
          "<figcaption>" +
          n +
          "</figcaption></figure>",
      )
      .join("") +
    "</div>"
  );
}
function dock() {
  const activeModel = view === "conversation" ? model : defaultModel;
  return (
    '<footer class="dock"><form id="compose"><div class="dock-top"><button class="model" type="button" data-action="models">' +
    icon("cpu", 14) +
    "<span>" +
    activeModel +
    "</span>" +
    icon("down", 12) +
    '</button><button type="button" data-action="options">Options</button><span class="scope">' +
    (view === "conversation" ? "Ce fil" : "Tous mes projets") +
    "</span></div>" +
    (voice
      ? '<div class="voice-note"><span class="voice-dot"></span>Dictée de démonstration · Terminer pour ajouter le texte</div>'
      : "") +
    '<div class="entry"><div class="input-box"><textarea id="draft" rows="1" aria-label="Ta demande à Nora" placeholder="Écrire à Nora…">' +
    esc(draft) +
    "</textarea>" +
    button("attach", "Joindre", "attach") +
    '<button type="submit" class="icon send" aria-label="Envoyer">' +
    icon("send") +
    '</button></div><button type="button" class="voice ' +
    (voice ? "on" : "") +
    '" data-action="voice" aria-label="' +
    (voice ? "Terminer la dictée" : "Dicter une demande") +
    '">' +
    icon(voice ? "stop" : "mic", 23) +
    "</button></div></form></footer>"
  );
}
function render() {
  if (!info[view]) view = "today";
  const [heading, sub] = info[view];
  root.innerHTML =
    '<div class="shell"><aside class="side"><div class="brand"><span class="brand-mark">N</span>Nora</div>' +
    link("today", "Aujourd’hui", "home") +
    link("conversation", "Conversation", "chat") +
    link("projects", "Projets", "folder") +
    "<small>Avec Nora</small>" +
    link("team", "Personnages", "team") +
    '<button class="chip" data-action="models">Fournisseurs et modèles</button><small>Prototype interactif · Données fictives</small></aside><main class="app"><header class="brandbar"><a href="?screen=today" data-view="today" class="brand"><span class="brand-mark">N</span>Nora</a><button class="demo" data-action="about">Prototype</button>' +
    button("menu", "Menu", "menu") +
    '</header><header class="pagehead"><div class="heading"><h1>' +
    (typeof heading === "function" ? esc(heading()) : heading) +
    '</h1><div class="subtitle">' +
    (view === "conversation" ? icon("folder", 13) : "") +
    sub +
    "</div></div>" +
    (view === "conversation"
      ? button("rename", "Renommer la conversation", "pen")
      : "") +
    "</header>" +
    (view === "conversation"
      ? '<div class="metrics"><span>Contexte <b>12 %</b></span><span>Quota <b>64 %</b></span><span>Reset <b>18:00</b></span></div>'
      : "") +
    (view === "projects"
      ? '<div class="header-tools"><label class="search">' +
        icon("search", 16) +
        '<input type="search" id="project-search" aria-label="Rechercher un projet" placeholder="Rechercher un projet" value="' +
        esc(projectQuery) +
        '"></label><div class="chips"><button class="chip ' +
        (filter === "all" ? "selected" : "") +
        '" data-filter="all">Tous</button><button class="chip ' +
        (filter === "active" ? "selected" : "") +
        '" data-filter="active">En cours</button><button class="chip ' +
        (filter === "paused" ? "selected" : "") +
        '" data-filter="paused">En pause</button></div></div>'
      : "") +
    '<section class="content ' +
    (view === "conversation"
      ? "chat"
      : view === "projects"
        ? "project-content"
        : "") +
    '" id="content" tabindex="-1">' +
    (view === "today"
      ? home()
      : view === "projects"
        ? projectRows()
        : view === "team"
          ? gallery()
          : chat()) +
    "</section>" +
    (view === "projects"
      ? '<button class="fab" data-action="new-project" aria-label="Nouveau projet">' +
        icon("plus", 24) +
        "</button>"
      : "") +
    dock() +
    "</main></div>";
}
function navigate(v) {
  close();
  view = v;
  const url = new URL(location);
  url.searchParams.set("screen", v);
  history.replaceState(null, "", url);
  render();
}
function modelRows() {
  return models
    .filter(
      (m) =>
        (modelFilter === "all" || m[2]) &&
        m[0].toLowerCase().includes(modelQuery.toLowerCase()),
    )
    .map(
      ([n, desc]) =>
        '<button class="modelrow ' +
        (n === picked ? "selected" : "") +
        '" data-model="' +
        n +
        '">' +
        icon("cpu", 22) +
        '<span class="copy"><strong>' +
        n +
        "</strong><small>" +
        desc +
        ' · Exemple</small></span><span class="checkmark"></span></button>',
    )
    .join("");
}
function modelPanel() {
  picked = view === "conversation" ? model : defaultModel;
  modelQuery = "";
  modelFilter = "all";
  dialog(
    "Choisir le modèle",
    view === "conversation"
      ? "Pour ce fil uniquement · Simulation"
      : "Défaut des nouveaux fils · Simulation",
    '<div class="model-header-tools"><label class="search">' +
      icon("search", 16) +
      '<input id="model-search" aria-label="Rechercher un modèle" placeholder="Rechercher un modèle"></label><div class="chips"><button class="chip selected" data-model-filter="all">Tous</button><button class="chip" data-model-filter="free">Gratuits</button></div></div><div class="dialog-body" id="model-list">' +
      modelRows() +
      "</div>",
    '<button class="primary" data-action="apply-model">Appliquer dans la démo</button>',
  );
}
function send() {
  if (!draft.trim()) return;
  messages.push(
    { user: true, text: draft },
    {
      user: false,
      text: "Dans ce prototype, ta demande reste une simulation. Le rendu et les commandes sont bien ceux du navigateur.",
    },
  );
  draft = "";
  navigate("conversation");
  document.querySelector("#content").scrollTop = 999999;
}
document.addEventListener("input", (e) => {
  if (e.target.id === "draft") draft = e.target.value;
  if (e.target.id === "project-search") {
    projectQuery = e.target.value;
    document.querySelector("#content").innerHTML = projectRows();
  }
  if (e.target.id === "model-search") {
    modelQuery = e.target.value;
    document.querySelector("#model-list").innerHTML = modelRows();
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "compose") send();
  if (e.target.id === "rename") {
    conversationTitle =
      new FormData(e.target).get("title").trim() || conversationTitle;
    close();
    render();
  }
});
document.addEventListener("click", async (e) => {
  const el = e.target.closest(
    "[data-action],[data-view],[data-filter],[data-model],[data-model-filter]",
  );
  if (!el) return;
  e.preventDefault();
  if (el.dataset.view) return navigate(el.dataset.view);
  if (el.dataset.filter) {
    filter = el.dataset.filter;
    render();
    return;
  }
  if (el.dataset.model) {
    picked = el.dataset.model;
    document.querySelector("#model-list").innerHTML = modelRows();
    return;
  }
  if (el.dataset.modelFilter) {
    modelFilter = el.dataset.modelFilter;
    document
      .querySelectorAll("[data-model-filter]")
      .forEach((b) =>
        b.classList.toggle("selected", b.dataset.modelFilter === modelFilter),
      );
    document.querySelector("#model-list").innerHTML = modelRows();
    return;
  }
  const a = el.dataset.action;
  if (a === "menu") menu();
  else if (a === "close") close();
  else if (a === "models") modelPanel();
  else if (a === "apply-model") {
    if (view === "conversation") model = picked;
    else defaultModel = picked;
    close();
    render();
    toast("Modèle modifié dans la démonstration.");
  } else if (a === "voice") {
    voice = !voice;
    if (!voice) {
      draft +=
        (draft ? " " : "") + "Prépare le prochain point sur Nora mobile.";
      toast("Dictée simulée ajoutée au brouillon. Aucun micro ouvert.");
    }
    render();
  } else if (a === "rename")
    dialog(
      "Renommer le fil",
      "Le dossier reste Nora mobile",
      '<div class="dialog-body"><form id="rename"><input name="title" aria-label="Titre de conversation" value="' +
        esc(conversationTitle) +
        '" maxlength="120" required></form></div>',
      '<button form="rename" class="primary">Enregistrer</button>',
    );
  else if (a.startsWith("copy-")) {
    try {
      await navigator.clipboard.writeText(
        messages[Number(a.split("-")[1])].text,
      );
      toast("Message copié.");
    } catch {
      toast("Copie indisponible dans ce navigateur.");
    }
  } else if (a.startsWith("retry-")) {
    draft = messages[Number(a.split("-")[1])].text;
    render();
    toast("Demande remise dans le brouillon.");
  } else if (a === "suggest") {
    draft = "Que reste-t-il à faire ?";
    render();
  } else if (a === "progress")
    dialog(
      "En coulisses",
      "Exemple de répartition pour cette demande",
      '<div class="dialog-body"><div class="timeline">' +
        [
          ["nora", "Nora", "Coordonne la demande"],
          ["lin", "Lin", "Prépare les éléments"],
          ["milo", "Milo", "Vérifie le résultat"],
        ]
          .map(
            ([id, n, txt]) =>
              '<div class="timeline-row">' +
              avatar(id) +
              "<div><strong>" +
              n +
              "</strong><small>" +
              txt +
              '</small></div><span class="tag lime">Terminé</span></div>',
          )
          .join("") +
        "</div></div>",
    );
  else if (a === "about")
    dialog(
      "Un vrai rendu web",
      "Prototype Impulsion",
      '<div class="dialog-body"><p>Les captures présentées viennent exactement de ce HTML/CSS. Données, modèles, quotas et voix sont simulés. Aucun compte, serveur métier ou LLM n’est utilisé.</p></div>',
    );
  else if (a === "new-project")
    dialog(
      "Nouveau projet",
      "Formulaire de démonstration",
      '<div class="dialog-body"><p>Cette proposition montre l’agencement. La création de projet n’est pas raccordée dans ce prototype isolé.</p></div>',
    );
  else if (a === "attach")
    dialog(
      "Ajouter à la demande",
      "Dans le même fil",
      '<div class="dialog-body"><p>Dans le produit : joindre un fichier texte ou choisir un prompt. Ce prototype ne lit ni n’envoie tes fichiers.</p><div class="menu-tools">' +
        button("demo-file", "Fichier texte", "file", "menu-item") +
        button("demo-prompts", "Prompt", "quote", "menu-item") +
        "</div></div>",
    );
  else if (a === "options")
    dialog(
      "Options du fil",
      "Actions regroupées en overlay",
      '<div class="dialog-body"><div class="menu-tools">' +
        button("models", "Modèle", "cpu", "menu-item") +
        button("demo-prompts", "Prompts", "quote", "menu-item") +
        button("demo-skills", "Skills", "puzzle", "menu-item") +
        link("team", "Personnages", "team") +
        "</div></div>",
    );
  else if (a === "preview")
    toast("Aperçu de démonstration : aucun fichier réel.");
  else if (a.startsWith("demo-"))
    toast("Fonction présentée dans le prototype, sans connexion métier.");
});
panel.addEventListener("click", (e) => {
  if (e.target === panel) {
    const b = panel.getBoundingClientRect();
    if (
      e.clientX < b.x ||
      e.clientX > b.right ||
      e.clientY < b.y ||
      e.clientY > b.bottom
    )
      close();
  }
});
panel.addEventListener("keydown", (e) => {
  if (e.key !== "Tab") return;
  const els = [
      ...panel.querySelectorAll("button,a[href],input,textarea"),
    ].filter((x) => !x.disabled),
    first = els[0],
    last = els.at(-1);
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last?.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first?.focus();
  }
});
render();

const initialPanel = new URLSearchParams(location.search).get("panel");
if (initialPanel === "menu") menu();
if (initialPanel === "models") modelPanel();
