import { catalogue, screenBody, screenTools } from "./views.js";
const paths = {
  plus: "M12 4v16M4 12h16",
  spark: "m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z",
  calendar: "M4 5h16v16H4ZM8 2v6M16 2v6M4 10h16M8 14h2M14 14h2",
  memory: "M7 3h10l4 9-4 9H7l-4-9ZM9 8h6v8H9Z",
  link: "m9 15 6-6M8 16l-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M16 8l1-1a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0",
  account: "M8 6a4 4 0 1 0 8 0 4 4 0 0 0-8 0ZM4 21v-3a8 8 0 0 1 16 0v3Z",

  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m6 6 12 12M18 6 6 18",
  folder: "M3 6h7l2 3h9v11H3Z",
  cpu: "M6 6h12v12H6ZM9 9h6v6H9ZM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4",
  down: "m6 9 6 6 6-6",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  mic: "M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM6 11v1a6 6 0 0 0 12 0v-1M12 18v4M8 22h8",
  stop: "M6 6h12v12H6Z",
  attach: "m9 13 7-7a4 4 0 0 1 6 6L11 23a6 6 0 0 1-8-8L14 4",
  send: "m3 3 18 9-18 9 4-9ZM7 12h14",
  copy: "M8 8h13v13H8ZM16 4V2H2v14h2",
  retry: "M20 8a9 9 0 1 0 1 8M20 3v6h-6",
  pen: "m5 15 11-11 4 4L9 19l-5 1ZM14 6l4 4",
  check: "m5 12 4 4L20 5",
  chat: "M4 4h16v12H9l-5 4ZM8 8h8M8 12h5",
  team: "M5 7h14v13H5ZM9 3h6M12 3v4M2 11v5M22 11v5M8 12h1M15 12h1M9 16h6",
  file: "M6 3h8l4 4v14H6ZM14 3v5h4M9 12h6M9 16h6",
  sliders: "M4 6h16M4 12h16M4 18h16M9 3v6M15 9v6M7 15v6",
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
const avatar = (id = "nora") =>
  '<span class="avatar avatar-' + id + '" aria-hidden="true"></span>';
const btn = (a, label, i) =>
  '<button class="icon" type="button" data-action="' +
  a +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(i) +
  "</button>";
const root = document.querySelector("#app"),
  panel = document.querySelector("#panel");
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
const prompts = [
  [
    "Faire le point",
    "Fais le point sur ce projet : avancement, blocages et prochaine action.",
  ],
  [
    "Préparer ma journée",
    "Aide-moi à organiser ma journée en fonction de mes priorités.",
  ],
  [
    "Vérifier",
    "Relis le résultat et signale les problèmes concrets à corriger.",
  ],
];
const additions = {},
  tasks = [true, false, false];
let screen = "conversation",
  mode = "fil",
  draft = "",
  title = "Prochaine version",
  model = "Équilibré",
  picked = model,
  query = "",
  filter = "Tous";
function toast(text) {
  const el = document.querySelector("#toast");
  el.textContent = text;
  el.classList.add("visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("visible"), 3000);
}
function close() {
  panel.close();
}
function show(title, body) {
  panel.setAttribute("aria-labelledby", "panel-title");
  panel.innerHTML =
    '<header class="panel-head"><h2 id="panel-title">' +
    esc(title) +
    "</h2>" +
    btn("close", "Fermer", "close") +
    '</header><div class="panel-body">' +
    body +
    "</div>";
  if (!panel.open) panel.showModal();
}
function go(key) {
  if (!catalogue[key]) return;
  screen = key;
  query = "";
  filter = "Tous";
  close();
  render();
  history.replaceState(null, "", "?screen=" + screen);
}
function grow() {
  const node = document.querySelector("#draft");
  if (!node) return;
  node.style.height = "auto";
  node.style.height = Math.min(160, Math.max(48, node.scrollHeight)) + "px";
}
function post(user, text, i) {
  return (
    '<article class="post ' +
    (user ? "user" : "nora") +
    '"><div class="portrait">' +
    (user ? '<span class="user-initial">J</span>' : avatar()) +
    '</div><header class="post-head"><strong>' +
    (user ? "Jérôme" : "Nora") +
    "</strong><time>28/11 10:" +
    String(12 + i) +
    "</time>" +
    (user ? btn("retry", "Relancer", "retry") : "") +
    btn("copy-" + i, "Copier", "copy") +
    '</header><div class="body">' +
    esc(text) +
    "</div>" +
    (!user
      ? '<section class="deliverable"><div><div class="label">' +
        icon("file", 14) +
        'Aperçu prêt</div><h2>Accueil mobile</h2></div><button class="open-preview" data-action="go-project" aria-label="Ouvrir l’aperçu">' +
        icon("arrow") +
        '</button></section><footer class="post-meta"><span>Codex</span><span>Équilibré</span><span>1,2 s</span><span>384 tok</span></footer><div class="next-step"><span class="dot"></span>À toi de jouer<button data-action="mode-plan">Voir le suivi</button></div>'
      : "") +
    "</article>"
  );
}
const texts = [
  "Fais le point sur Nora mobile.",
  "L’aperçu est prêt. Je te propose de valider l’accueil avant de poursuivre.",
];
function plan() {
  return (
    '<div class="plan-intro"><div><h2>Le prochain pas</h2><p>Nora mobile · Prochaine version</p></div><span class="plan-count">' +
    tasks.filter(Boolean).length +
    '/3 étapes</span></div><section class="plan-card">' +
    ["Vérifier les conversations", "Relire l’accueil", "Valider la suite"]
      .map(
        (t, i) =>
          '<button class="plan-task ' +
          (tasks[i] ? "done" : "") +
          '" data-action="task-' +
          i +
          '"><span class="task-check">' +
          (tasks[i] ? icon("check", 14) : "") +
          "</span><span><strong>" +
          t +
          "</strong><small>" +
          [
            "Reprendre les fils existants",
            "Donner ton retour sur l’aperçu",
            "Choisir la prochaine action",
          ][i] +
          "</small></span></button>",
      )
      .join("") +
    '</section><section class="crew-card"><h3>En coulisses</h3><div class="crew">' +
    avatar() +
    avatar("lin") +
    avatar("milo") +
    "<p>Nora coordonne.<br>Tu gardes un seul interlocuteur.</p></div></section>"
  );
}
function composer() {
  return (
    '<footer class="cassette"><form id="compose"><div class="input-zone"><textarea id="draft" rows="1" aria-label="Ta demande à Nora" placeholder="Écrire à Nora…">' +
    esc(draft) +
    '</textarea></div><div class="composer-toolbar"><button class="model" type="button" data-action="models" aria-label="Modèle du fil">' +
    icon("cpu", 14) +
    "<span>" +
    model +
    "</span>" +
    icon("down", 12) +
    '</button><div class="composer-actions">' +
    btn("prompts-quick", "Prompts rapides", "spark") +
    btn("attach", "Joindre", "attach") +
    '<button class="voice" type="button" data-action="voice" aria-label="Dicter une demande">' +
    icon("mic", 20) +
    '</button><button class="icon send" type="submit" aria-label="Envoyer" ' +
    (!draft.trim() ? "disabled" : "") +
    ">" +
    icon("send") +
    "</button></div></div></form></footer>"
  );
}
function render() {
  const spec = catalogue[screen];
  root.innerHTML =
    '<main class="app"><div class="app-head"><header class="header"><a class="identity" href="?screen=today" data-action="go-today" aria-label="Nora · Accueil">' +
    avatar() +
    '<span>Nora</span></a><div class="heading"><h1>' +
    esc(screen === "conversation" ? title : spec[0]) +
    '</h1><div class="subtitle">' +
    icon("folder", 12) +
    esc(screen === "conversation" ? "Nora mobile" : spec[1]) +
    "</div></div>" +
    btn("menu", "Menu", "menu") +
    "</header>" +
    (screen === "conversation"
      ? '<div class="instruments"><span>Contexte <b>12 %</b></span><span>Quota <b>64 %</b></span><span>Reset <b>18:00</b></span>' +
        btn("rename", "Options du fil", "sliders") +
        '</div><nav class="modebar" role="tablist" aria-label="Vue du projet"><button role="tab" aria-selected="' +
        (mode === "fil") +
        '" data-action="mode-fil">Conversation</button><button role="tab" aria-selected="' +
        (mode === "plan") +
        '" data-action="mode-plan">Plan <span class="count">3</span></button></nav>'
      : screenTools(screen, query, filter)) +
    '</div><section class="stream" tabindex="-1">' +
    (screen === "conversation"
      ? mode === "plan"
        ? plan()
        : texts.map((text, i) => post(i === 0, text, i)).join("")
      : screenBody(screen, {
          icon,
          avatar,
          esc,
          names,
          prompts,
          query,
          filter,
        }) +
        (additions[screen] || [])
          .map(
            (value) =>
              '<div class="surface local-addition">' + esc(value) + "</div>",
          )
          .join("")) +
    "</section>" +
    (screen === "conversation"
      ? composer()
      : '<footer class="view-footer"><button data-action="go-conversation">' +
        avatar() +
        "<span>Parler à Nora</span>" +
        icon("arrow") +
        "</button></footer>") +
    "</main>";
  grow();
}
function menu() {
  const groups = [
    ["Ton espace", ["today", "projects", "conversations"]],
    ["Nora et son équipe", ["agents", "skills", "prompts", "personality"]],
    ["Pilotage", ["tasks", "flows", "queue", "memory", "files"]],
    ["Configuration", ["providers", "mcps", "settings", "login"]],
  ];
  show(
    "Explorer",
    '<nav class="compact-menu">' +
      groups
        .map(
          ([name, keys]) =>
            "<section><h3>" +
            name +
            "</h3><div>" +
            keys
              .map(
                (key) =>
                  '<button data-action="go-' +
                  key +
                  '" ' +
                  (key === screen ? 'aria-current="page"' : "") +
                  ">" +
                  icon(catalogue[key][2], 18) +
                  "<span>" +
                  catalogue[key][0] +
                  "</span></button>",
              )
              .join("") +
            "</div></section>",
        )
        .join("") +
      "</nav>",
  );
}
function quickPrompts() {
  show(
    "Prompts rapides",
    '<div class="prompt-list">' +
      prompts
        .map(
          ([name, text], i) =>
            '<button data-action="insert-' +
            i +
            '"><strong>' +
            esc(name) +
            "</strong><small>" +
            esc(text) +
            "</small></button>",
        )
        .join("") +
      '</div><button class="primary" data-action="go-prompts">Gérer les prompts</button>',
  );
}
function models() {
  show(
    "Modèle du fil",
    '<p class="hint">Ce choix s’applique uniquement à cette conversation.</p><div id="models">' +
      ["Équilibré", "Compact", "Approfondi"]
        .map(
          (name) =>
            '<button class="model-row" data-model="' +
            name +
            '" aria-pressed="' +
            (name === picked) +
            '">' +
            icon("cpu") +
            "<span><strong>" +
            name +
            "</strong><small>" +
            {
              Équilibré: "Polyvalent · Outils",
              Compact: "Réponses courtes · Rapide",
              Approfondi: "Analyse longue · Outils",
            }[name] +
            "</small></span>" +
            icon(name === picked ? "check" : "arrow", 16) +
            "</button>",
        )
        .join("") +
      '</div><button class="primary" data-action="apply-model">Appliquer à ce fil</button>',
  );
}
document.addEventListener("input", (e) => {
  if (e.target.id === "draft") {
    draft = e.target.value;
    grow();
    document.querySelector(".send").disabled = !draft.trim();
    if (draft === "/") quickPrompts();
  }
  if (e.target.id === "view-search") {
    query = e.target.value;
    document.querySelector(".stream").innerHTML = screenBody(screen, {
      icon,
      avatar,
      esc,
      names,
      prompts,
      query,
      filter,
    });
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "compose")
    toast("L’envoi sera disponible après raccordement au moteur.");
  if (e.target.id === "rename") {
    title = new FormData(e.target).get("title").trim() || title;
    close();
    render();
  }
  if (e.target.id === "local-editor") {
    const data = new FormData(e.target),
      value = data.get("value").trim();
    if (screen === "prompts") prompts.push([value, data.get("content")]);
    else additions[screen] = [...(additions[screen] || []), value];
    close();
    render();
    toast("Enregistré pour cette session.");
  }
  if (e.target.id === "account")
    toast("La connexion sera disponible dans l’interface raccordée.");
});
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action],[data-model]");
  if (!el) return;
  e.preventDefault();
  if (el.dataset.model) {
    picked = el.dataset.model;
    models();
    return;
  }
  const a = el.dataset.action;
  if (a.startsWith("go-")) go(a.slice(3));
  else if (a === "menu") menu();
  else if (a === "close") close();
  else if (a.startsWith("mode-")) {
    mode = a.slice(5);
    render();
  } else if (a.startsWith("task-")) {
    const i = Number(a.slice(5));
    tasks[i] = !tasks[i];
    render();
  } else if (a.startsWith("filter-")) {
    filter = a.slice(7);
    render();
  } else if (a === "models") {
    picked = model;
    models();
  } else if (a === "apply-model") {
    model = picked;
    close();
    render();
    toast("Modèle du fil modifié.");
  } else if (a === "prompts-quick") quickPrompts();
  else if (a.startsWith("insert-")) {
    const text = prompts[Number(a.slice(7))][1];
    draft =
      (draft === "/" ? "" : draft) +
      (draft && draft !== "/" ? "\n" : "") +
      text;
    close();
    go("conversation");
    document.querySelector("#draft").focus();
  } else if (a === "rename")
    show(
      "Renommer le fil",
      '<form id="rename"><label class="field"><span>Titre de conversation</span><input name="title" value="' +
        esc(title) +
        '" required maxlength="120"></label><button class="primary">Enregistrer</button></form>',
    );
  else if (a === "create")
    show(
      screen === "prompts" ? "Nouveau prompt" : "Ajouter",
      '<form id="local-editor"><label class="field"><span>Nom</span><input name="value" required maxlength="120"></label>' +
        (screen === "prompts"
          ? '<label class="field"><span>Prompt</span><textarea name="content" required rows="4"></textarea></label>'
          : "") +
        '<button class="primary">Enregistrer</button></form>',
    );
  else if (a === "voice")
    show(
      "Parler à Nora",
      '<div class="voice-stage">' +
        avatar() +
        '<h3>Parler à Nora</h3><p>Microphone · Service vocal</p></div><p>La capture vocale sera disponible après raccordement du service.</p><button class="primary" data-action="close">Retour au brouillon</button>',
    );
  else if (a === "attach")
    show(
      "Pièces jointes",
      '<p>La sélection de fichiers sera disponible après raccordement du stockage.</p><button class="primary" data-action="go-files">Parcourir les fichiers</button>',
    );
  else if (a === "retry") {
    draft = texts[0];
    render();
    document.querySelector("#draft").focus();
  } else if (a.startsWith("copy-")) {
    try {
      await navigator.clipboard.writeText(texts[Number(a.slice(5))]);
      toast("Message copié.");
    } catch {
      toast("Copie indisponible dans ce navigateur.");
    }
  } else if (a.startsWith("toggle-")) {
    const on = el.getAttribute("aria-pressed") !== "true";
    el.setAttribute("aria-pressed", on);
    el.textContent = on ? "Actif" : "En pause";
  } else if (a.startsWith("inspect-"))
    show(
      el.dataset.title || "Détails",
      "<p>" +
        esc(
          el.dataset.description ||
            "Les paramètres seront disponibles après raccordement de ce service.",
        ) +
        '</p><button class="primary" data-action="close">Fermer</button>',
    );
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
      ...panel.querySelectorAll("button,input,textarea,select,a[href]"),
    ],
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
const params = new URLSearchParams(location.search);
if (catalogue[params.get("screen")]) screen = params.get("screen");
if (params.get("view") === "plan") mode = "plan";
render();
if (params.get("panel") === "menu") menu();
