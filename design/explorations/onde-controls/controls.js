import { icon } from "./assets/design-kit.js";
const app = document.querySelector("#app"),
  sheet = document.querySelector("#sheet");
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const I = (n, s = 18) => icon(n, s);
const state = {
  project: null,
  model: "GPT-6.1",
  provider: "OpenRouter",
  effort: "Équilibré",
  sort: "Pertinence",
  draft: "",
  name: "Jérôme",
  query: "",
  filter: "Tous",
  loaded: 60,
  created: false,
  title: "Préparer la V1",
  limit: "20",
};
const projects = [
  {
    name: "Nora",
    detail: "Assistante et interface mobile",
    date: "Aujourd’hui",
  },
  { name: "Nora MCPs", detail: "Mémoire et services partagés", date: "Hier" },
  {
    name: "Natio Connect — portail clients et automatisations",
    detail: "Services et automatisations",
    date: "Hier",
  },
  { name: "Site Natio", detail: "Site et contenus", date: "Lundi" },
  { name: "Maison", detail: "Les projets du quotidien", date: "Vendredi" },
  { name: "Support clients", detail: "Demandes et suivi", date: "Jeudi" },
  ...Array.from({ length: 214 }, (_, i) => ({
    name: "Projet " + (i + 7),
    detail: "Dossier de travail",
    date: "Plus ancien",
  })),
];
const baseModels = [
  {
    name: "Qwen3 Coder",
    provider: "Qwen",
    meta: "Outils · 128k de contexte",
    price: "Gratuit",
  },
  {
    name: "Gemini Flash",
    provider: "Google",
    meta: "Outils · Images · 1m de contexte",
    price: "Payant",
  },
  {
    name: "DeepSeek",
    provider: "DeepSeek",
    meta: "Outils · Raisonnement",
    price: "Payant",
  },
  {
    name: "Llama",
    provider: "Meta",
    meta: "Outils · 128k de contexte",
    price: "Gratuit",
  },
];
const models = Array.from({ length: 384 }, (_, i) => ({
  ...baseModels[i % 4],
  name:
    baseModels[i % 4].name +
    (i < 4 ? "" : " / variante " + (Math.floor(i / 4) + 1)),
}));
const iconbutton = (name, label, panel) =>
  '<button class="icon" aria-label="' +
  label +
  '" data-panel="' +
  panel +
  '">' +
  I(name, 20) +
  "</button>";
const heading = (title, sub) =>
  '<div class="head"><header class="top"><a class="brand" href="#chat" aria-label="Nora · Conversation"><span class="avatar"></span><span>Nora</span></a><div class="heading"><h1>' +
  title +
  "</h1><p>" +
  sub +
  "</p></div>" +
  iconbutton("bell", "Notifications", "notifications") +
  iconbutton("menu", "Menu", "menu") +
  "</header>";
function resourceStrip() {
  return (
    '<button class="resources" data-panel="resources" aria-label="Contexte, quotas et réinitialisations"><span>' +
    I("layers", 14) +
    'Contexte <b>28 %</b></span><span><i class="resource-dot"></i>Quota <b>74 %</b></span><span class="reset">Reset 18:40 ' +
    I("chevron", 12) +
    "</span></button>"
  );
}
function chat() {
  const content = state.created
    ? '<div class="empty"><span class="avatar"></span><h2>Je t’écoute.</h2><p>Que fait-on avancer ?</p></div>'
    : '<article class="message user"><header><strong>Jérôme</strong><time>02/12 15:08</time><div class="tools"><button aria-label="Relancer la demande" data-toast="La proposition ne relance aucun modèle.">' +
      I("refresh", 14) +
      '</button><button aria-label="Copier le message" data-copy="On prépare la première version de Nora ?">' +
      I("copy", 14) +
      '</button></div></header><p>On prépare la première version de Nora ?</p></article><article class="message nora"><header><span class="avatar"></span><strong>Nora</strong><time>02/12 15:08</time><button aria-label="Copier la réponse" data-copy="Je te propose de valider la navigation et les petits écrans avant de poursuivre.">' +
      I("copy", 14) +
      '</button></header><p>Je te propose de valider la navigation et les petits écrans avant de poursuivre.</p><div class="chat-check">' +
      I("check", 16) +
      'Navigation et retour arrière</div><div class="chat-check">' +
      I("check", 16) +
      "Conversations et modèles</div><footer><span>ChatGPT</span><span>GPT-6.1</span><span>2,4 s</span><span>1,2k tokens</span></footer></article>";
  app.innerHTML =
    heading(
      state.title,
      state.project?.name ??
        (state.created ? "Espace personnel" : "Nora · Interface mobile"),
    ) +
    resourceStrip() +
    '</div><section class="chat">' +
    content +
    '</section><footer class="composer"><div class="quick"><button class="chip" data-draft="Fais le point sur le projet.">Faire le point</button><button class="chip" data-draft="Quelles sont les prochaines étapes ?">Prochaines étapes</button><button class="chip" data-draft="Résume cette conversation.">Résumer</button></div><label class="field"><textarea id="draft" spellcheck="false" rows="2" placeholder="Écrire à Nora…" aria-label="Ta demande à Nora">' +
    esc(state.draft) +
    '</textarea></label><div class="compose-tools"><button class="model" data-panel="models" aria-label="Modèle de cette conversation">' +
    I("cpu", 16) +
    " " +
    esc(state.model) +
    " " +
    I("chevron", 12) +
    "</button>" +
    iconbutton("plus", "Ajouter à la demande", "attachments") +
    iconbutton("mic", "Dictée", "voice") +
    '<button class="icon send" aria-label="Envoyer" data-toast="Ton texte reste dans ce prototype. Aucun message n’est envoyé.">' +
    I("send", 19) +
    "</button></div></footer>";
}
function form() {
  app.innerHTML =
    heading(
      "Réglages du fil",
      state.project?.name ??
        (state.created ? "Espace personnel" : "Nora · Interface mobile"),
    ) +
    '</div><section class="settings"><h2>La conversation</h2><label class="label" for="conversation-title">Titre</label><label class="field"><input id="conversation-title" spellcheck="false" value="' +
    esc(state.title) +
    '" autocomplete="off"></label><button class="picker" data-panel="providers" aria-haspopup="dialog">' +
    I("link", 18) +
    '<span>Fournisseur</span><span class="value">' +
    state.provider +
    "</span>" +
    I("chevron", 16) +
    '</button><button class="picker" data-panel="effort" aria-haspopup="dialog">' +
    I("cpu", 18) +
    '<span>Raisonnement</span><span class="value" id="effort-value">' +
    state.effort +
    "</span>" +
    I("chevron", 16) +
    '</button><button class="picker" data-panel="projects" aria-haspopup="dialog">' +
    I("folder", 18) +
    '<span>Projet</span><span class="value">' +
    esc(state.project?.name ?? "Espace personnel") +
    "</span>" +
    I("chevron", 16) +
    '</button><p class="footnote">Ces choix s’appliquent à cette conversation.</p><button class="primary" data-save-settings>Enregistrer</button></section>';
}
const titles = {
  resources: "Contexte et quotas",
  models: "Modèle du fil",
  new: "Nouvelle conversation",
  projects: "Choisir un projet",
  effort: "Raisonnement",
  providers: "Fournisseur",
  sort: "Trier les modèles",
  menu: "Explorer",
  notifications: "Notifications",
  attachments: "Ajouter à la demande",
  voice: "Dictée",
};
let scene = "chat",
  parent = "new",
  providerParent = "form",
  browsing = false,
  projectLimit = 20;
function shell(
  title,
  body,
  { size = "medium", toolbar = "", footer = "", back = "" } = {},
) {
  sheet.className = size;
  sheet.setAttribute("aria-label", title);
  sheet.innerHTML =
    '<div class="grip"></div><header class="sheet-head">' +
    (back
      ? '<button class="icon back" aria-label="Retour" data-panel="' +
        back +
        '">' +
        I("back", 20) +
        "</button>"
      : "") +
    "<h2>" +
    title +
    "</h2>" +
    iconbutton("close", "Fermer", back || "chat") +
    "</header>" +
    toolbar +
    '<section class="sheet-body">' +
    body +
    "</section>" +
    (footer ? '<footer class="sheet-foot">' + footer + "</footer>" : "");
  if (!sheet.open) sheet.showModal();
}
function metric(title, value, description, bar, type = "") {
  return (
    '<section class="metric"><div class="metric-head"><h3>' +
    title +
    "</h3><strong>" +
    value +
    '</strong></div><progress class="' +
    type +
    '" value="' +
    bar +
    '" max="100"></progress><p class="hint">' +
    description +
    "</p></section>"
  );
}
function resources() {
  shell(
    titles.resources,
    metric(
      "Contexte utilisé",
      "28 %",
      "36k / 128k tokens<br>Dernier contexte transmis à ce modèle.",
      28,
    ) +
      '<section class="metric"><div class="metric-head"><h3>Quota restant</h3><strong>74 %</strong></div><progress class="quota" value="74" max="100"></progress><div class="metric-line"><span>Fenêtre de 5 h</span><span>Reset à 18:40</span></div><div class="metric-line"><span>Fenêtre de 7 jours</span><span>89 % restants</span></div><small>Prochain reset hebdomadaire : lundi à 14:00</small></section><p class="hint">Les limites dépendent du fournisseur. Une valeur non communiquée reste indiquée comme indisponible.</p>',
    {
      size: "short",
      footer:
        '<button class="secondary" data-panel="limits">' +
        I("sliders", 17) +
        "Limites du profil</button>",
    },
  );
}
function picker(type, values, value, descriptions) {
  shell(
    titles[type],
    '<fieldset aria-label="' +
      titles[type] +
      '">' +
      values
        .map(
          (v, i) =>
            '<label class="choice"><input type="radio" name="choice" value="' +
            v +
            '" ' +
            (v === value ? "checked" : "") +
            ' data-choice="' +
            type +
            '"><span class="text"><strong>' +
            v +
            "</strong><small>" +
            descriptions[i] +
            '</small></span><span class="tick">' +
            I("check", 14) +
            "</span></label>",
        )
        .join("") +
      "</fieldset>",
    {
      size: "short",
      back:
        type === "sort"
          ? "models"
          : type === "providers"
            ? providerParent
            : "form",
    },
  );
}
function newConversation() {
  shell(
    titles.new,
    '<p class="hint">Projet facultatif</p><div class="new-project"><button class="picker" data-panel="projects" aria-haspopup="dialog"><span class="project-symbol">' +
      I(state.project ? "folder" : "persona", 19) +
      '</span><span><span class="main-value">' +
      esc(state.project?.name ?? "Espace personnel") +
      '</span><span class="sub">' +
      esc(state.project?.detail ?? "Sans projet associé") +
      "</span></span>" +
      I("chevron", 17) +
      '</button></div><div class="conversation-note">' +
      I("book", 19) +
      "<p>Tu peux commencer sans projet et l’associer plus tard.</p></div>",
    {
      size: "short",
      footer:
        '<button class="primary" data-create>Créer la conversation ' +
        I("chevron", 17) +
        "</button>",
    },
  );
}
function projectRows(query = "") {
  const results = query
    ? projects
        .filter((p) =>
          (p.name + " " + p.detail).toLowerCase().includes(query.toLowerCase()),
        )
        .slice(0, 20)
    : projects.slice(0, browsing ? projectLimit : 5);
  return (
    '<p class="section-title">' +
    (query
      ? results.length + " résultats"
      : browsing
        ? "Tous les projets"
        : "Derniers projets") +
    "</p>" +
    results
      .map(
        (p) =>
          '<button class="project-option" data-project="' +
          esc(p.name) +
          '"><span class="project-symbol">' +
          I("folder", 18) +
          "</span><span><strong>" +
          esc(p.name) +
          "</strong><small>" +
          esc(p.detail) +
          "</small></span>" +
          I(state.project?.name === p.name ? "check" : "chevron", 16) +
          "</button>",
      )
      .join("") +
    (!results.length
      ? '<p class="hint empty">Aucun projet trouvé. Essaie un autre nom.</p>'
      : "") +
    (!query && (!browsing || projectLimit < projects.length)
      ? '<div class="pager"><button class="secondary" data-browse>' +
        (browsing ? "20 projets suivants" : "Parcourir les 220 projets") +
        " " +
        I("chevron", 16) +
        "</button></div>"
      : "")
  );
}
function projectPicker() {
  shell(
    titles.projects,
    '<button class="project-option" data-personal><span class="project-symbol">' +
      I("persona", 18) +
      "</span><span><strong>Espace personnel</strong><small>Sans projet associé</small></span>" +
      I(!state.project ? "check" : "chevron", 16) +
      '</button><div id="project-results">' +
      projectRows() +
      "</div>",
    {
      size: "tall",
      toolbar:
        '<div class="sheet-toolbar"><label class="field">' +
        I("search", 18) +
        '<input type="search" id="project-search" placeholder="Rechercher parmi 220 projets" autocomplete="off" aria-label="Rechercher un projet"></label></div>',
      back: parent,
    },
  );
}
function modelRows() {
  const filtered = models.filter(
    (m) =>
      (state.filter !== "Gratuits" || m.price === "Gratuit") &&
      m.name.toLowerCase().includes(state.query.toLowerCase()),
  );
  return (
    filtered
      .slice(0, state.loaded)
      .map(
        (m) =>
          '<button class="model-row" data-model="' +
          esc(m.name) +
          '"><span class="copy"><strong>' +
          esc(m.name) +
          "</strong><small>" +
          esc(m.provider) +
          " · " +
          esc(m.meta) +
          '</small></span><span class="price">' +
          m.price +
          "</span></button>",
      )
      .join("") +
    '<div class="pager"><div class="pager-top"><span>' +
    state.loaded +
    ' sur 384 modèles</span><progress max="' +
    filtered.length +
    '" value="' +
    Math.min(state.loaded, filtered.length) +
    '"></progress></div><button class="secondary" data-more>' +
    I("chevron", 16) +
    "<span>60 modèles suivants</span></button></div>"
  );
}
function modelsView() {
  shell(titles.models, '<div id="model-results">' + modelRows() + "</div>", {
    size: "tall",
    toolbar:
      '<div class="sheet-toolbar"><button class="picker provider-picker" data-panel="providers" aria-haspopup="dialog">' +
      I("link", 18) +
      '<span>Fournisseur</span><span class="value">' +
      state.provider +
      "</span>" +
      I("chevron", 15) +
      '</button><label class="field">' +
      I("search", 18) +
      '<input type="search" id="model-search" placeholder="Rechercher un modèle" aria-label="Rechercher un modèle" value="' +
      esc(state.query) +
      '"></label><div class="chips"><button class="chip ' +
      (state.filter === "Tous" ? "active" : "") +
      '" data-filter="Tous">Tous</button><button class="chip ' +
      (state.filter === "Gratuits" ? "active" : "") +
      '" data-filter="Gratuits">Gratuits</button><button class="chip" data-panel="sort">' +
      I("sliders", 13) +
      " " +
      state.sort +
      "</button></div></div>",
    footer:
      '<p class="selected-info">Choix actuel : ' +
      esc(state.model) +
      '</p><button class="primary" data-panel="chat">Garder ce modèle</button>',
  });
}
function show(next) {
  const previous = scene;
  scene = next;
  sheet.close();
  if (next === "form" || next === "effort") form();
  else chat();
  if (next === "chat" || next === "form") {
    if (
      next === "form" &&
      ["effort", "projects", "providers"].includes(previous)
    )
      app
        .querySelector('[data-panel="' + previous + '"]')
        ?.focus({ preventScroll: true });
    return;
  }
  if (next === "resources") resources();
  else if (next === "models") modelsView();
  else if (next === "new") newConversation();
  else if (next === "projects") projectPicker();
  else if (next === "effort")
    picker("effort", ["Rapide", "Équilibré", "Approfondi"], state.effort, [
      "Pour les demandes simples",
      "Un compromis pour le quotidien",
      "Pour les sujets complexes",
    ]);
  else if (next === "providers")
    picker(
      "providers",
      ["ChatGPT", "OpenRouter", "OpenAI API"],
      state.provider,
      [
        "Abonnement connecté",
        "Catalogue multi-fournisseurs",
        "Accès API personnel",
      ],
    );
  else if (next === "sort")
    picker(
      "sort",
      ["Pertinence", "Prix croissant", "Prix décroissant", "Nom"],
      state.sort,
      [
        "Ordre du catalogue",
        "Les moins chers en premier",
        "Les plus chers en premier",
        "Ordre alphabétique",
      ],
    );
  else if (next === "limits")
    shell(
      "Limites du profil",
      '<p class="hint">Les réglages restent séparés de l’état du modèle.</p><p class="section-title">Départs API par jour</p><label class="field"><input type="number" value="' +
        state.limit +
        '" id="limit" min="0" aria-label="Départs API maximum par jour"></label><p class="footnote">Une limite de départs ne garantit pas un plafond monétaire.</p>',
      {
        size: "short",
        back: "resources",
        footer:
          '<button class="primary" data-toast="Choix conservé dans la proposition, sans modifier ton compte.">Conserver</button>',
      },
    );
  else if (next === "menu")
    shell(
      "Explorer",
      '<button class="picker" data-panel="new">' +
        I("plus", 18) +
        "<span>Nouvelle conversation</span>" +
        I("chevron", 16) +
        '</button><button class="picker" data-panel="form">' +
        I("sliders", 18) +
        "<span>Réglages du fil</span>" +
        I("chevron", 16) +
        '</button><button class="picker" data-panel="models">' +
        I("cpu", 18) +
        "<span>Modèle du fil</span>" +
        I("chevron", 16) +
        "</button>",
      { size: "short" },
    );
  else if (next === "notifications")
    shell(
      "Notifications",
      '<p class="hint">Aucune nouvelle notification dans cette proposition.</p>',
      { size: "short" },
    );
  else if (next === "attachments")
    shell(
      "Ajouter à la demande",
      '<label class="picker">' +
        I("file", 18) +
        '<span>Choisir un fichier</span><input type="file" id="attach" hidden></label>',
      { size: "short" },
    );
  else if (next === "voice")
    shell(
      "Dictée",
      '<p class="hint">Le microphone n’est pas utilisé dans cette proposition graphique.</p>',
      { size: "short" },
    );
}
function go(next) {
  if (next === "providers")
    providerParent = scene === "models" ? "models" : "form";
  if (next === "projects") parent = scene === "form" ? "form" : "new";
  if (location.hash === "#" + next) show(next);
  else location.hash = next;
}
let timer;
function toast(message) {
  const n = document.querySelector("#notice");
  n.textContent = message;
  n.className = "visible";
  clearTimeout(timer);
  timer = setTimeout(() => (n.className = ""), 2800);
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button,a");
  if (!b) return;
  if (b.dataset.panel) {
    go(b.dataset.panel);
    return;
  }
  if (b.dataset.draft) {
    state.draft = b.dataset.draft;
    show("chat");
    return;
  }
  if (b.dataset.toast) {
    toast(b.dataset.toast);
    return;
  }
  if (b.dataset.copy) {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      toast("Texte copié");
    } catch {
      toast("Copie indisponible dans ce navigateur.");
    }
    return;
  }
  if (b.hasAttribute("data-create")) {
    state.created = true;
    state.title = "Nouvelle conversation";
    go("chat");
    return;
  }
  if (b.dataset.project) {
    state.project = projects.find((p) => p.name === b.dataset.project);
    go(parent);
    return;
  }
  if (b.hasAttribute("data-personal")) {
    state.project = null;
    go(parent);
    return;
  }
  if (b.hasAttribute("data-browse")) {
    if (browsing) projectLimit = Math.min(220, projectLimit + 20);
    browsing = true;
    document.querySelector("#project-results").innerHTML = projectRows();
    return;
  }
  if (b.dataset.model) {
    state.model = b.dataset.model;
    go("chat");
    return;
  }
  if (b.dataset.filter) {
    state.filter = b.dataset.filter;
    modelsView();
    return;
  }
  if (b.hasAttribute("data-more")) {
    b.disabled = true;
    b.querySelector("span").textContent = "Chargement…";
    b.setAttribute("aria-busy", "true");
    setTimeout(() => {
      state.loaded = Math.min(384, state.loaded + 60);
      document.querySelector("#model-results").innerHTML = modelRows();
      toast("60 modèles ajoutés à la liste");
    }, 450);
    return;
  }
  if (b.hasAttribute("data-save-settings")) {
    toast("Choix conservés dans cette proposition.");
    return;
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "limit") state.limit = e.target.value;
  if (e.target.id === "conversation-title") state.title = e.target.value;
  if (e.target.id === "draft") {
    state.draft = e.target.value;
    e.target.style.height = "auto";
    e.target.style.height = Math.min(126, e.target.scrollHeight) + "px";
  }
  if (e.target.id === "project-search")
    document.querySelector("#project-results").innerHTML = projectRows(
      e.target.value,
    );
  if (e.target.id === "model-search") {
    state.query = e.target.value;
    document.querySelector("#model-results").innerHTML = modelRows();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "attach") {
    toast("Fichier sélectionné localement, sans envoi.");
    return;
  }
  const type = e.target.dataset.choice;
  if (!type) return;
  if (type === "effort") {
    state.effort = e.target.value;
    go("form");
  }
  if (type === "providers") {
    state.provider = e.target.value;
    go(providerParent);
  }
  if (type === "sort") {
    state.sort = e.target.value;
    go("models");
  }
});
const backFor = () =>
  scene === "effort"
    ? "form"
    : scene === "projects"
      ? parent
      : scene === "providers"
        ? providerParent
        : scene === "sort"
          ? "models"
          : scene === "limits"
            ? "resources"
            : "chat";
sheet.addEventListener("cancel", (e) => {
  e.preventDefault();
  go(backFor());
});
sheet.addEventListener("click", (e) => {
  if (e.target !== sheet) return;
  const r = sheet.getBoundingClientRect();
  if (
    e.clientY < r.top ||
    e.clientY > r.bottom ||
    e.clientX < r.left ||
    e.clientX > r.right
  )
    go(backFor());
});
let dragStart = null,
  dragDistance = 0;
sheet.addEventListener("pointerdown", (e) => {
  if (!e.target.matches(".grip") || innerWidth >= 700) return;
  dragStart = e.clientY;
  dragDistance = 0;
  sheet.setPointerCapture(e.pointerId);
});
sheet.addEventListener("pointermove", (e) => {
  if (dragStart === null) return;
  dragDistance = Math.max(0, e.clientY - dragStart);
  sheet.style.transform = "translateY(" + dragDistance + "px)";
});
sheet.addEventListener("pointerup", () => {
  if (dragStart === null) return;
  dragStart = null;
  sheet.style.transform = "";
  if (dragDistance > 80) go(backFor());
});
sheet.addEventListener("pointercancel", () => {
  dragStart = null;
  sheet.style.transform = "";
});
window.addEventListener("hashchange", () =>
  show(location.hash.slice(1) || "chat"),
);
const initial =
  location.hash.slice(1) ||
  new URLSearchParams(location.search).get("view") ||
  "chat";
history.replaceState(null, "", "#" + initial);
show(initial);
