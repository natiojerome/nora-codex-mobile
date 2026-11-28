const paths = {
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
let mode = "fil";
const tasks = [true, false, false];
let title = "Prochaine version",
  draft = "",
  model = "Équilibré",
  picked = model,
  voice = false;
const messages = [
  { user: true, text: "Fais le point sur Nora mobile." },
  {
    user: false,
    text: "L’aperçu est prêt. Je te propose de valider l’accueil avant de poursuivre.",
    file: true,
  },
];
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
function toast(text) {
  const el = document.querySelector("#toast");
  el.textContent = text;
  el.classList.add("visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("visible"), 3000);
}
function close() {
  panel.close();
  panel.innerHTML = "";
}
function show(t, body) {
  panel.setAttribute("aria-labelledby", "panel-title");
  panel.innerHTML =
    '<header class="panel-head"><h2 id="panel-title">' +
    t +
    "</h2>" +
    btn("close", "Fermer", "close") +
    '</header><div class="panel-body">' +
    body +
    "</div>";
  if (!panel.open) panel.showModal();
}
function post(m, i) {
  return (
    '<article class="post ' +
    (m.user ? "user" : "nora") +
    '"><div class="portrait">' +
    (m.user ? '<span class="user-initial">J</span>' : avatar()) +
    '</div><header class="post-head"><strong>' +
    (m.user ? "Jérôme" : "Nora") +
    "</strong><time>28/11 10:" +
    String(12 + i).padStart(2, "0") +
    "</time>" +
    (m.user ? btn("retry-" + i, "Relancer", "retry") : "") +
    btn("copy-" + i, "Copier", "copy") +
    '</header><div class="body">' +
    esc(m.text) +
    "</div>" +
    (m.file
      ? '<section class="deliverable"><div><div class="label">' +
        icon("file", 14) +
        'Aperçu prêt</div><h2>Accueil mobile</h2></div><button class="open-preview" type="button" data-action="preview" aria-label="Ouvrir l’aperçu">' +
        icon("arrow", 20) +
        "</button></section>"
      : "") +
    (!m.user
      ? '<footer class="post-meta"><span>Démo</span><span>' +
        model +
        "</span><span>1,2 s</span><span>384 tok</span></footer>"
      : "") +
    (m.file
      ? '<div class="next-step"><span class="dot"></span>À toi de jouer<button data-action="progress">Voir le suivi</button></div>'
      : "") +
    "</article>"
  );
}
function modeTabs() {
  return (
    '<nav class="modebar" role="tablist" aria-label="Vue du projet"><button role="tab" aria-selected="' +
    (mode === "fil") +
    '" data-action="mode-fil">Conversation</button><button role="tab" aria-selected="' +
    (mode === "plan") +
    '" data-action="mode-plan">Plan <span class="count">3</span></button></nav>'
  );
}
function plan() {
  return (
    '<div class="plan-intro"><div><h2>Le prochain pas</h2><p>Nora mobile · Plan de démonstration</p></div><span class="plan-count">' +
    tasks.filter(Boolean).length +
    '/3 étapes</span></div><section class="plan-card">' +
    [
      [
        "Vérifier les conversations",
        "Les fils existants reprennent correctement.",
      ],
      ["Relire l’accueil", "L’aperçu est prêt pour ton retour."],
      ["Valider la suite", "Nora poursuivra selon ton choix."],
    ]
      .map(
        ([t, d], i) =>
          '<button class="plan-task ' +
          (tasks[i] ? "done" : "") +
          '" data-action="task-' +
          i +
          '"><span class="task-check">' +
          (tasks[i] ? icon("check", 14) : "") +
          "</span><span><strong>" +
          t +
          "</strong><small>" +
          d +
          "</small></span></button>",
      )
      .join("") +
    '</section><section class="crew-card"><h3>En coulisses</h3><div class="crew">' +
    avatar() +
    avatar("lin") +
    avatar("milo") +
    "<p>Nora coordonne.<br>Répartition propre à cette démonstration.</p></div></section>"
  );
}
function render() {
  root.innerHTML =
    '<main class="app"><header class="header"><a class="identity" href="#" data-action="about" aria-label="Nora · Prototype">' +
    avatar() +
    '<span>Nora</span></a><div class="heading"><h1 title="' +
    esc(title) +
    '">' +
    esc(title) +
    '</h1><div class="subtitle">' +
    icon("folder", 12) +
    "Nora mobile</div></div>" +
    btn("menu", "Menu", "menu") +
    '</header><div class="instruments"><span>Contexte <b>12 %</b></span><span>Quota <b>64 %</b></span><span>Reset <b>18:00</b></span><button class="prototype" data-action="about">Démo</button></div>' +
    modeTabs() +
    '<section class="stream" tabindex="-1">' +
    (mode === "plan" ? plan() : messages.map(post).join("")) +
    '</section><footer class="cassette"><form id="compose"><div class="cassette-top"><button type="button" class="model" data-action="models">' +
    icon("cpu", 14) +
    "<span>" +
    model +
    "</span>" +
    icon("down", 12) +
    '</button><span class="scope">Ce fil uniquement</span><button type="button" class="options" data-action="options" aria-label="Options du fil">' +
    icon("sliders", 14) +
    "</button></div>" +
    (voice
      ? '<div class="recording">Dictée simulée · Terminer pour ajouter le texte</div>'
      : "") +
    '<div class="entry"><div class="input-zone"><textarea id="draft" rows="1" aria-label="Ta demande à Nora" placeholder="Écrire à Nora…">' +
    esc(draft) +
    "</textarea>" +
    btn("attach", "Joindre", "attach") +
    '<button class="icon" type="submit" aria-label="Envoyer">' +
    icon("send", 20) +
    '</button></div><button class="voice ' +
    (voice ? "on" : "") +
    '" type="button" data-action="voice" aria-label="' +
    (voice ? "Terminer la dictée" : "Dicter une demande") +
    '">' +
    icon(voice ? "stop" : "mic", 22) +
    "</button></div></form></footer></main>";
}
function menu() {
  show(
    "Tes commandes",
    '<nav class="menu"><button class="active" data-action="close">' +
      icon("chat") +
      '<strong>Conversation</strong><small>En cours</small></button><button data-action="projects">' +
      icon("folder") +
      "<strong>Projets</strong>" +
      icon("arrow", 16) +
      '</button><button data-action="team">' +
      icon("team") +
      "<strong>Personnages</strong>" +
      icon("arrow", 16) +
      '</button><button data-action="models">' +
      icon("cpu") +
      "<strong>Modèle du fil</strong>" +
      icon("arrow", 16) +
      '</button><button data-action="rename">' +
      icon("pen") +
      "<strong>Renommer le fil</strong>" +
      icon("arrow", 16) +
      '</button><button data-action="about">' +
      icon("sliders") +
      "<strong>À propos du prototype</strong>" +
      icon("arrow", 16) +
      "</button></nav>",
  );
}
function modelRows() {
  return ["Équilibré", "Compact", "Approfondi"]
    .map(
      (n) =>
        '<button class="model-row ' +
        (n === picked ? "selected" : "") +
        '" data-model="' +
        n +
        '">' +
        icon("cpu", 20) +
        "<span><strong>" +
        n +
        "</strong><small>Modèle d’exemple · Aucun LLM raccordé</small></span>" +
        (n === picked ? icon("check", 18) : "") +
        "</button>",
    )
    .join("");
}
function modelPanel() {
  picked = model;
  show(
    "Modèle du fil",
    '<div id="models">' +
      modelRows() +
      '</div><button class="primary" data-action="apply-model">Appliquer dans la démo</button>',
  );
}
document.addEventListener("input", (e) => {
  if (e.target.id === "draft") draft = e.target.value;
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "compose" && draft.trim()) {
    messages.push(
      { user: true, text: draft },
      {
        user: false,
        text: "Demande reçue dans la démonstration. Aucun traitement métier n’est lancé.",
      },
    );
    draft = "";
    render();
    document.querySelector(".stream").scrollTop = 999999;
  }
  if (e.target.id === "rename") {
    title = new FormData(e.target).get("title").trim() || title;
    close();
    render();
  }
});
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-action],[data-model]");
  if (!el) return;
  e.preventDefault();
  if (el.dataset.model) {
    picked = el.dataset.model;
    document.querySelector("#models").innerHTML = modelRows();
    return;
  }
  const a = el.dataset.action;
  if (a === "mode-fil" || a === "mode-plan") {
    mode = a === "mode-plan" ? "plan" : "fil";
    render();
  } else if (a.startsWith("task-")) {
    const i = Number(a.split("-")[1]);
    tasks[i] = !tasks[i];
    render();
  } else if (a === "close") close();
  else if (a === "menu") menu();
  else if (a === "models") modelPanel();
  else if (a === "apply-model") {
    model = picked;
    close();
    render();
    toast("Modèle modifié dans la démonstration.");
  } else if (a === "voice") {
    voice = !voice;
    if (!voice)
      draft +=
        (draft ? " " : "") + "Prépare le prochain point sur Nora mobile.";
    render();
  } else if (a === "rename")
    show(
      "Renommer le fil",
      '<form id="rename"><label class="field"><span>Titre de conversation</span><input name="title" value="' +
        esc(title) +
        '" maxlength="120" required></label><button class="primary">Enregistrer</button></form>',
    );
  else if (a === "team")
    show(
      "Les personnages",
      '<p class="hint">Tu échanges uniquement avec Nora. Les spécialités restent à définir.</p><div class="team">' +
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
        "</div>",
    );
  else if (a === "projects")
    show(
      "Projets · Démonstration",
      '<div class="state-row">' +
        icon("folder") +
        '<span>Nora mobile</span><small>En cours</small></div><div class="state-row">' +
        icon("folder") +
        '<span>Site Natio</span><small>À relire</small></div><p class="hint">Une seule vue de référence est travaillée ici. Les projets sont fictifs.</p>',
    );
  else if (a === "progress")
    show(
      "Suivi de la demande",
      '<div class="state-row">' +
        avatar() +
        '<span>Nora coordonne</span><small>Terminé</small></div><div class="state-row">' +
        avatar("lin") +
        '<span>Prépare les éléments</span><small>Terminé</small></div><div class="state-row">' +
        avatar("milo") +
        '<span>Vérifie le résultat</span><small>Terminé</small></div><p class="hint">Répartition de cet exemple, sans spécialités attribuées.</p>',
    );
  else if (a === "preview")
    show(
      "Accueil mobile",
      '<p>Ce composant présente un livrable dans le fil. Le contenu est une démonstration, sans fichier ni projet réel.</p><button class="primary" data-action="close">Retour au fil</button>',
    );
  else if (a === "about")
    show(
      "Onde · Prototype",
      "<p>Ce rendu est du HTML/CSS réel. Données, métriques, modèles et dictée sont simulés. Aucun compte ni LLM n’est sollicité.</p>",
    );
  else if (a === "options")
    show(
      "Options du fil",
      '<div class="menu"><button data-action="models">' +
        icon("cpu") +
        "<strong>Modèle</strong>" +
        icon("arrow", 16) +
        '</button><button data-action="attach">' +
        icon("attach") +
        "<strong>Joindre</strong>" +
        icon("arrow", 16) +
        '</button><button data-action="rename">' +
        icon("pen") +
        "<strong>Renommer</strong>" +
        icon("arrow", 16) +
        "</button></div>",
    );
  else if (a === "attach")
    show(
      "Ajouter à la demande",
      "<p>Le panneau reste au-dessus du fil. Aucun fichier de ton appareil n’est ouvert par cette démonstration.</p>",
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
  }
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
  const els = [...panel.querySelectorAll("button,input,a[href]")],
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
if (new URLSearchParams(location.search).get("panel") === "menu") menu();

if (new URLSearchParams(location.search).get("view") === "plan") {
  mode = "plan";
  render();
}
