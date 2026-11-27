import { icon } from "./glyphs.js";
import { createStudio } from "./studio.js";
import { createAccess } from "./access.js";
let studio, access;
const $ = (s) => document.querySelector(s),
  esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
const key = "nora-prisme-lab-v1";
let saved = {};
try {
  saved = JSON.parse(localStorage.getItem(key) || "{}");
} catch {}
const initialThreads = [
  {
    id: "nora",
    title: "Interface mobile",
    project: "Nora",
    model: "sol",
    effort: "medium",
  },
  {
    id: "maison",
    title: "Le week-end",
    project: "Maison",
    model: "sol",
    effort: "low",
  },
  {
    id: "natio",
    title: "Préparer le rendez-vous",
    project: "Natio",
    model: "astra",
    effort: "medium",
  },
];
const state = {
  threads: initialThreads,
  threadId: "nora",
  project: "Nora",
  defaultModel: "sol",
  defaultEffort: "medium",
  title: "Interface mobile",
  model: "sol",
  effort: "medium",
  provider: "chatgpt",
  draft: "",
  projects: [
    {
      name: "Nora",
      objective: "Onboarding et conversations",
      done: 3,
      total: 5,
      status: "active",
    },
    {
      name: "Maison",
      objective: "Préparer le week-end",
      done: 1,
      total: 3,
      status: "active",
    },
    {
      name: "Atelier",
      objective: "Une nouvelle idée",
      done: 0,
      total: 4,
      status: "planning",
    },
  ],
  prompts: [
    {
      name: "Faire le point",
      body: "Résume les prochaines actions de mes projets.",
      enabled: true,
    },
    {
      name: "Réponse courte",
      body: "Réponds en quelques phrases.",
      enabled: false,
    },
  ],
  voiceRead: false,
  motion: true,
  ...saved,
  filter: "active",
  modelFilter: "all",
  modelQuery: "",
  modelSort: "default",
  editModel: null,
  listening: false,
  extra: [],
  sheet: "",
  scope: "conversation",
};
const models = [
  {
    id: "sol",
    name: "GPT-6.1 Sol",
    provider: "chatgpt",
    sub: "Abonnement",
    tools: true,
    cost: 2,
  },
  {
    id: "astra",
    name: "GPT-6.2 Astra",
    provider: "chatgpt",
    sub: "Abonnement",
    tools: true,
    cost: 3,
  },
  {
    id: "mini",
    name: "Modèle léger",
    provider: "openai-api",
    sub: "API",
    tools: true,
    cost: 1,
  },
  {
    id: "free",
    name: "Nemotron",
    provider: "openrouter",
    sub: "Gratuit · démo",
    tools: true,
    cost: 0,
  },
];
state.extra = state.threads.find((t) => t.id === state.threadId)?.extra || [];
const providers = {
  chatgpt: "ChatGPT",
  "openai-api": "OpenAI API",
  openrouter: "OpenRouter",
};
function persist() {
  const current = state.threads.find((t) => t.id === state.threadId);
  if (current)
    Object.assign(current, {
      title: state.title,
      model: state.model,
      effort: state.effort,
      project: state.project,
      draft: state.draft,
      extra: state.extra,
    });
  const {
    title,
    model,
    effort,
    provider,
    draft,
    projects,
    prompts,
    voiceRead,
    motion,
    threads,
    threadId,
    project,
    defaultModel,
    defaultEffort,
  } = state;
  localStorage.setItem(
    key,
    JSON.stringify({
      title,
      model,
      effort,
      provider,
      draft,
      projects,
      prompts,
      voiceRead,
      motion,
      threads,
      threadId,
      project,
      defaultModel,
      defaultEffort,
    }),
  );
}
function switchThread(id) {
  persist();
  const thread = state.threads.find((t) => t.id === id);
  if (!thread) return;
  Object.assign(state, {
    threadId: id,
    title: thread.title,
    model: thread.model,
    effort: thread.effort,
    provider: models.find((m) => m.id === thread.model)?.provider || "chatgpt",
    project: thread.project,
    draft: thread.draft || "",
    extra: thread.extra || [],
  });
  persist();
  go("conversation");
}
function startModels(scope = "conversation") {
  state.editModel = scope === "default" ? state.defaultModel : state.model;
  state.editEffort = scope === "default" ? state.defaultEffort : state.effort;
  state.editProvider =
    models.find((m) => m.id === state.editModel)?.provider || "chatgpt";
  state.modelQuery = "";
  state.modelFilter = "all";
  openModels(scope);
}

function view() {
  return location.hash.slice(1).split("?")[0] || "welcome";
}
const button = (action, label, ico, cls = "icon-button") =>
  `<button type="button" class="${cls}" data-action="${action}" aria-label="${esc(label)}" title="${esc(label)}">${ico ? icon(ico, 20) : esc(label)}</button>`;
const names = {
  home: "Aujourd’hui",
  conversation: "Conversations",
  threads: "Conversations",
  projects: "Projets",
  prompts: "Prompts",
  settings: "Modèles",
  connections: "Connexions",
  preferences: "Réglages",
  agents: "Agents",
  agent: "Agent",
  skills: "Skills",
  skill: "Skill",
  personas: "Personnalités Nora",
  automations: "Automatisations",
  memory: "Mémoire",
  files: "Fichiers",
  project: "Projet",
};
function go(id) {
  close();
  if (location.hash.slice(1) === id) render();
  else location.hash = id;
}
function toast(text) {
  if (dialog.open) {
    let feedback = dialog.querySelector(".local-feedback");
    if (!feedback) {
      feedback = document.createElement("p");
      feedback.className = "local-feedback";
      feedback.setAttribute("role", "status");
      dialog.querySelector(".sheet-body").prepend(feedback);
    }
    feedback.textContent = text;
    return;
  }
  $("#toast").textContent = text;
  $("#toast").classList.add("visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => $("#toast").classList.remove("visible"), 2800);
}
const navItems = [
  ["home", "Aujourd’hui", "home"],
  ["threads", "Conversations", "book"],
  ["projects", "Projets", "folder"],
];
function navigation(cls) {
  return `<nav class="${cls}" aria-label="Navigation">${navItems.map(([id, label, ico]) => `<a href="#${id}" ${view() === id || (id === "threads" && view() === "conversation") ? 'aria-current="page"' : ""}>${icon(ico, 20)}<span>${label}</span></a>`).join("")}</nav>`;
}
function heading(title, subtitle = "", actions = "") {
  return `<div class="page-heading"><div>${subtitle ? `<p>${esc(subtitle)}</p>` : ""}<h1>${esc(title)}</h1></div>${actions}</div>`;
}
function segments(items, value, action, label) {
  return `<div class="segments" role="radiogroup" aria-label="${label}">${items.map(([id, text]) => `<button type="button" role="radio" aria-checked="${id === value}" data-action="${action}" data-value="${id}">${text}</button>`).join("")}</div>`;
}
function switchRow(label, value, action) {
  return `<button class="switch-row" role="switch" aria-checked="${value}" data-action="${action}"><span>${label}</span><i class="switch-track"><i></i></i></button>`;
}
function fab(kind, label) {
  return `<button class="fab" data-action="${kind}" aria-label="${label}" title="${label}">${icon("plus", 24)}</button>`;
}
function metadata() {
  return `<button class="metrics" data-action="metrics" aria-label="Contexte 12 pour cent, quota restant 64 pour cent, voir les détails"><span>${icon("layers", 14)}12 % <i>contexte</i></span><span>${icon("battery", 14)}64 % <i>restants</i></span>${icon("chevron", 12)}</button>`;
}
function threadRow(title, time, active = false) {
  return `<button class="thread-row ${active ? "current" : ""}" data-action="open-thread" data-id="${esc(state.threads.find((t) => t.title === title)?.id || state.threadId)}"><span class="thread-symbol">${icon("book", 18)}</span><span><strong>${esc(title)}</strong><small>${time}</small></span>${icon("chevron", 16)}</button>`;
}
function conversation() {
  if (state.threadId !== "nora")
    return `${heading(state.title, state.project ? "Projet " + state.project : "", button("rename", "Renommer la conversation", "pen"))}${metadata()}${studio?.crewStrip() || ""}${state.extra.length ? '<div class="messages">' + state.extra.map((m) => `<article class="message user"><header><strong>Jérôme</strong><time>À l’instant</time>${button("copy", "Copier", "copy")}</header><p>${esc(m)}</p></article>`).join("") + "</div>" : '<div class="empty-conversation"><img src="assets/drone.png" alt="Nora"><h2>Je t’écoute.</h2></div>'}`;
  return `${heading(state.title, state.project ? "Projet " + state.project : "", button("rename", "Renommer la conversation", "pen"))}${metadata()}${studio?.crewStrip() || ""}<div class="messages" aria-label="Messages"><article class="message user"><header><strong>Jérôme</strong><time>14:32</time>${button("retry", "Relancer", "refresh")}${button("copy", "Copier", "copy")}</header><p>On fait le point sur Nora ?<br>J’aimerais savoir quoi prioriser.</p></article><article class="message nora"><header><img src="assets/drone.png" alt=""><strong>Nora</strong><time>14:32</time>${button("copy", "Copier", "copy")}</header><p>Trois choses à faire avancer :</p><ul><li>Terminer l’onboarding.</li><li>Fiabiliser les conversations.</li><li>Valider le mobile.</li></ul><p>On commence par les conversations ?</p><footer><span>ChatGPT</span><span>GPT-6.1 Sol</span><span>1,8 s</span><span>1,2 k tok</span></footer></article>${state.extra.map((m) => `<article class="message user"><header><strong>Jérôme</strong><time>À l’instant</time>${button("copy", "Copier", "copy")}</header><p>${esc(m)}</p></article>`).join("")}</div>`;
}
function composer() {
  return `<footer class="compose"><div class="compose-toolbar"><button class="model-trigger" data-action="model">${icon("cpu", 16)}${esc(models.find((m) => m.id === state.model)?.name || "Modèle")}${icon("down", 12)}</button><button class="prompt-trigger" data-action="go-prompts">${icon("file", 16)}Prompts<span>${state.prompts.filter((p) => p.enabled).length}</span></button>${button("conversation-options", "Options", "sliders")}</div><form id="compose-form"><button class="orbital-mic ${state.listening ? "listening" : ""}" type="button" data-action="voice" aria-label="${state.listening ? "Terminer la simulation" : "Essayer la voix simulée"}">${icon(state.listening ? "stop" : "mic", 22)}</button><div class="entry"><textarea name="message" aria-label="Écrire à Nora" placeholder="${state.listening ? "Micro simulé…" : "Écrire à Nora…"}" rows="1">${esc(state.draft)}</textarea>${button("attach", "Joindre", "attach")}<button class="send" aria-label="Envoyer">${icon("send", 20)}</button></div></form></footer>`;
}
function home() {
  return `${heading("Prêt, Jérôme ?")}<div class="prisme-home"><div class="nora-presence"><img src="assets/drone.png" alt="Nora"><div><strong>Nora</strong><span>Ton équipe est là.</span></div><button class="icon-button" data-action="studio-thread-persona" aria-label="Personnalité de Nora">${icon("persona", 22)}</button></div><button class="voice-console" data-action="voice-home"><span>${icon("mic", 25)}</span><strong>Parler à Nora</strong><i class="voice-bars"><i></i><i></i><i></i><i></i><i></i></i></button></div><div class="section-heading"><h2>À reprendre</h2><a href="#threads">Conversations</a></div>${state.threads
    .slice(0, 2)
    .map((t) => threadRow(t.title, t.project, t.id === state.threadId))
    .join(
      "",
    )}<div class="section-heading"><h2>L’équipe</h2><a href="#agents">Voir les agents</a></div>${studio.teamStrip()}${fab("new-thread", "Nouvelle conversation")}`;
}
function threads() {
  return `${heading("Conversations", "", button("search", "Rechercher", "search"))}<div class="section-heading"><h2>Récentes</h2></div>${state.threads.map((t) => threadRow(t.title, t.project, t.id === state.threadId)).join("")}${fab("new-thread", "Nouvelle conversation")}`;
}
function projects() {
  const items = state.projects.filter(
    (p) => state.filter !== "active" || p.status === "active",
  );
  return `${heading("Projets", "", button("search-project", "Rechercher un projet", "search"))}${segments(
    [
      ["active", "En cours"],
      ["all", "Tous"],
      ["archived", "Archives"],
    ],
    state.filter,
    "project-filter",
    "Afficher les projets",
  )}<div class="prisme-projects">${(state.filter === "archived" ? [] : items).map((p) => `<button class="prisme-project-row" data-action="project-detail" data-name="${esc(p.name)}"><span class="project-tab">${icon("folder", 23)}</span><div><h2>${esc(p.name)}</h2><p>${esc(p.objective)}</p><progress value="${p.done}" max="${p.total}"></progress></div><span>${p.done}/${p.total}</span>${icon("chevron", 16)}</button>`).join("") || '<p class="empty">Aucun projet ici.</p>'}</div>${fab("new-project", "Nouveau projet")}`;
}
function prompts() {
  return `${heading("Prompts")}${state.prompts.map((p, i) => `<div class="prompt-row"><div><h2>${esc(p.name)}</h2><p>${esc(p.body)}</p><button class="text-button" data-action="insert-prompt" data-index="${i}">Insérer</button></div><button class="small-switch" role="switch" aria-label="Activer ${esc(p.name)}" aria-checked="${p.enabled}" data-action="toggle-prompt" data-index="${i}"><span></span></button></div>`).join("")}${fab("new-prompt", "Nouveau prompt")}`;
}
function settings() {
  return `${heading("Modèles")}<p class="minor-label">Nouvelles conversations</p><button class="default-model" data-action="default-model"><span class="model-symbol">${icon("cpu", 22)}</span><span><strong>${esc(models.find((m) => m.id === state.defaultModel)?.name)}</strong><small>${providers[models.find((m) => m.id === state.defaultModel)?.provider]}</small></span>${icon("chevron", 16)}</button><div class="section-heading"><h2>Fournisseurs</h2></div>${Object.entries(
    providers,
  )
    .map(
      ([id, name]) =>
        `<button class="setting-row" data-action="auth" data-provider="${id}"><span>${name}</span>${id === "chatgpt" ? '<span class="connected">Connecté</span>' : icon("plus", 18)}</button>`,
    )
    .join(
      "",
    )}<a class="setting-row" href="#preferences">${icon("sliders", 18)}<span>Réglages</span>${icon("chevron", 16)}</a>`;
}
function connections() {
  return `${heading("Connexions")}<p class="minor-label">Serveur MCP</p><div class="server-status"><i></i>mcps.natio.re<span>Démo</span></div>${[
    ["Mémoire", "layers"],
    ["Projets", "folder"],
    ["Conversations", "book"],
    ["Coffre", "lock"],
  ]
    .map(
      ([name, ico]) =>
        `<button class="setting-row" data-action="service" data-name="${name}">${icon(ico, 20)}<span>${name}</span><span class="connected">Disponible</span></button>`,
    )
    .join("")}`;
}
function render() {
  const id = view(),
    chat = id === "conversation";
  access?.init();
  const content =
    access?.render(id) ||
    (
      { home, conversation, threads, projects, prompts, settings, connections }[
        id
      ] || (() => studio?.render(id) || conversation())
    )();
  $("#app").innerHTML =
    `<div class="workspace ${access?.isEntry(id) ? "entry-workspace" : ""}"><aside class="desktop-rail"><img class="rail-logo" src="assets/logo.png" alt="Nora">${navigation("rail-links")}<div class="rail-tools"><a href="#agents">${icon("agent", 18)}Agents</a><a href="#skills">${icon("puzzle", 18)}Skills</a><a href="#personas">${icon("persona", 18)}Personnalités Nora</a><a href="#automations">${icon("routine", 18)}Automatisations</a><a href="#settings">${icon("cpu", 18)}Modèles</a><a href="#connections">${icon("link", 18)}Connexions</a></div><span class="demo-mark">Prototype</span></aside><div class="app-shell ${chat ? "chat" : ""}"><header class="brand-bar"><a class="brand" href="#home"><img src="assets/logo.png" alt="Nora"></a><span class="demo-mark">Prototype</span>${button("menu", "Menu", "menu")}</header><main class="page ${chat ? "conversation-page" : ""}" tabindex="-1">${content}</main>${chat ? composer() : access?.isEntry(id) ? access.footer(id) : studio.footer(id) + navigation("dock")}</div></div>`;
  document.documentElement.dataset.motion = state.motion ? "normal" : "reduced";
  document.title = (names[id] || "Nora") + " · Nora / prototype";
}
const dialog = $("#sheet");
function close() {
  if (dialog.open) dialog.close();
  state.sheet = "";
}
function sheet(title, body, kind, footer = "") {
  state.sheet = kind;
  dialog.className = "sheet " + kind;
  dialog.setAttribute("aria-label", title);
  dialog.innerHTML = `<header class="sheet-head"><h2>${title}</h2>${button("close", "Fermer", "close")}</header><div class="sheet-body">${body}</div>${footer ? `<footer class="sheet-footer">${footer}</footer>` : ""}`;
  if (!dialog.open) dialog.showModal();
}
function openMenu() {
  studio.menu();
}
function filteredModels() {
  return models
    .filter(
      (m) =>
        m.provider === state.editProvider &&
        (state.modelFilter !== "free" || m.cost === 0) &&
        (state.modelFilter !== "tools" || m.tools) &&
        m.name.toLowerCase().includes(state.modelQuery.toLowerCase()),
    )
    .sort((a, b) => (state.modelSort === "price" ? a.cost - b.cost : 0));
}
function modelRows() {
  return (
    filteredModels()
      .map(
        (m) =>
          `<button class="model-option" role="radio" aria-checked="${m.id === (state.editModel || state.model)}" data-action="choose-model" data-id="${m.id}"><span class="model-symbol">${icon("cpu", 20)}</span><span><strong>${m.name}</strong><small>${providers[m.provider]}</small></span><span class="price-label">${m.sub}</span><i class="radio-mark"></i></button>`,
      )
      .join("") || '<p class="empty">Aucun modèle.</p>'
  );
}
function openModels(scope = state.scope) {
  state.scope = scope;
  sheet(
    "Choisir le modèle",
    `<div class="scope-label">${scope === "default" ? "Nouvelles conversations" : scope === "agent" ? "Agent " + esc(studio.agentName()) : "Cette conversation"}</div><button class="provider-select" data-action="provider"><span>Fournisseur</span><strong>${providers[state.editProvider]}</strong>${icon("down", 16)}</button><label class="search-field">${icon("search", 18)}<input id="model-search" type="search" placeholder="Chercher un modèle" aria-label="Chercher un modèle" value="${esc(state.modelQuery)}"></label><div class="model-filter-row">${segments(
      [
        ["all", "Tous"],
        ["free", "Gratuits"],
        ["tools", "Outils"],
      ],
      state.modelFilter,
      "model-filter",
      "Filtrer les modèles",
    )}<button class="icon-button" data-action="sort" aria-label="Trier par prix" aria-pressed="${state.modelSort === "price"}">${icon("sliders", 18)}</button></div><div class="model-options" role="radiogroup" aria-label="Modèles">${modelRows()}</div><div class="effort"><span>Réflexion</span>${segments(
      [
        ["low", "Faible"],
        ["medium", "Moyenne"],
        ["high", "Élevée"],
      ],
      state.editEffort,
      "effort",
      "Réflexion",
    )}</div>`,
    "models",
    '<button class="primary" data-action="apply-model">Utiliser ce modèle</button>',
  );
}
function formField(name, label, value = "", area = false) {
  return `<label class="custom-field"><span>${label}</span>${area ? `<textarea name="${name}" required maxlength="1000">${esc(value)}</textarea>` : `<input name="${name}" value="${esc(value)}" required maxlength="120">`}</label>`;
}
function openRename() {
  sheet(
    "Renommer",
    `<form id="rename-form">${formField("title", "Titre", state.title)}</form>`,
    "rename",
    '<button class="primary" form="rename-form">Enregistrer</button>',
  );
}
function openProject() {
  sheet(
    "Nouveau projet",
    `<form id="project-form">${formField("name", "Nom")}${formField("objective", "Objectif", "", true)}<details class="advanced"><summary>Options</summary>${segments(
      [
        ["active", "En cours"],
        ["planning", "À préparer"],
      ],
      "active",
      "new-status",
      "État du projet",
    )}</details></form>`,
    "project-form",
    '<button class="primary" form="project-form">Créer le projet</button>',
  );
}
function openPrompt() {
  sheet(
    "Nouveau prompt",
    `<form id="prompt-form">${formField("name", "Nom")}${formField("body", "Prompt", "", true)}</form>`,
    "prompt-form",
    '<button class="primary" form="prompt-form">Créer le prompt</button>',
  );
}
let nextStatus = "active";
document.addEventListener("click", (event) => {
  const anchor = event.target.closest('a[href^="#"]');
  if (anchor) {
    close();
    if (anchor.hash === location.hash) render();
    return;
  }
  const b = event.target.closest("[data-action]");
  if (!b) return;
  const action = b.dataset.action;
  if (access?.handle(action, b)) {
    event.preventDefault();
    return;
  }
  if (studio?.handle(action, b)) {
    event.preventDefault();
    return;
  }
  if (b.closest("#compose-form") && action) event.preventDefault();
  switch (action) {
    case "menu":
      openMenu();
      break;
    case "close":
      close();
      break;
    case "rename":
      openRename();
      break;
    case "model":
      startModels("conversation");
      break;
    case "default-model":
      startModels("default");
      break;
    case "choose-model":
      state.editModel = b.dataset.id;
      $(".model-options").innerHTML = modelRows();
      break;
    case "model-filter":
      state.modelFilter = b.dataset.value;
      openModels();
      break;
    case "sort":
      state.modelSort = state.modelSort === "price" ? "default" : "price";
      openModels();
      break;
    case "effort":
      state.editEffort = b.dataset.value;
      openModels();
      break;
    case "provider":
      sheet(
        "Fournisseur",
        Object.entries(providers)
          .map(
            ([id, name]) =>
              `<button class="provider-option" data-action="choose-provider" data-id="${id}"><span>${name}</span>${state.editProvider === id ? icon("check", 18) : ""}</button>`,
          )
          .join(""),
        "provider",
      );
      break;
    case "choose-provider":
      state.editProvider = b.dataset.id;
      state.modelFilter = "all";
      state.modelQuery = "";
      state.editModel = models.find(
        (m) => m.provider === state.editProvider,
      )?.id;
      openModels();
      break;
    case "apply-model": {
      if (state.scope === "agent") {
        studio.applyAgentModel(state.editModel);
        break;
      }
      const m = models.find((m) => m.id === (state.editModel || state.model));
      if (state.scope === "default") {
        state.defaultModel = m.id;
        state.defaultEffort = state.editEffort;
      } else {
        state.model = m.id;
        state.provider = m.provider;
        state.effort = state.editEffort;
      }
      persist();
      close();
      render();
      toast("Modèle changé dans le prototype.");
      break;
    }
    case "project-filter":
      state.filter = b.dataset.value;
      render();
      break;
    case "new-project":
      openProject();
      break;
    case "new-prompt":
      openPrompt();
      break;
    case "new-status":
      nextStatus = b.dataset.value;
      b.parentElement
        .querySelectorAll("button")
        .forEach((e) => e.setAttribute("aria-checked", String(e === b)));
      break;
    case "new-thread": {
      const id = crypto.randomUUID();
      state.threads.unshift({
        id,
        title: "Nouvelle conversation",
        project: "",
        model: state.defaultModel,
        effort: state.defaultEffort,
      });
      switchThread(id);
      break;
    }
    case "open-thread":
      switchThread(b.dataset.id);
      break;
    case "go-prompts":
      go("prompts");
      break;
    case "toggle-prompt":
      state.prompts[Number(b.dataset.index)].enabled =
        !state.prompts[Number(b.dataset.index)].enabled;
      persist();
      render();
      break;
    case "insert-prompt":
      state.draft = state.prompts[Number(b.dataset.index)].body;
      persist();
      go("conversation");
      break;
    case "toggle-read":
      state.voiceRead = !state.voiceRead;
      persist();
      render();
      break;
    case "toggle-motion":
      state.motion = !state.motion;
      persist();
      render();
      break;
    case "quick":
      state.draft = b.dataset.value;
      persist();
      go("conversation");
      break;
    case "voice-home":
      go("conversation");
      state.listening = true;
      render();
      toast("Micro simulé dans ce prototype.");
      break;
    case "voice":
      if (state.listening) state.draft = "Fais le point sur mes projets.";
      state.listening = !state.listening;
      persist();
      render();
      toast(
        state.listening ? "Micro simulé." : "Transcription de démonstration.",
      );
      break;
    case "copy":
      navigator.clipboard?.writeText(
        b.closest("article")?.querySelector("p")?.innerText || "",
      );
      toast("Message copié.");
      break;
    case "retry":
      toast("Relance simulée, aucun appel envoyé.");
      break;
    case "metrics":
      sheet(
        "Utilisation",
        `<div class="metric-detail"><span>Contexte utilisé</span><strong>12 %</strong><progress value="12" max="100"></progress></div><div class="metric-detail"><span>Quota restant</span><strong>64 %</strong><progress value="64" max="100"></progress></div><p class="minor-label">Prochain reset : demain, 04:00</p><p class="demo-note">Valeurs de démonstration.</p>`,
        "metrics-detail",
      );
      break;
    case "attach":
      sheet(
        "Joindre",
        `<label class="file-drop">${icon("attach", 24)}<span>Choisir un fichier</span><input id="attachment" type="file" accept=".txt,.md,.csv,.json"></label>`,
        "attach",
      );
      break;
    case "conversation-options":
      sheet(
        "Cette conversation",
        `<button class="setting-row" data-action="rename">${icon("pen", 18)}Renommer</button><button class="setting-row" data-action="model">${icon("cpu", 18)}Modèle</button><button class="setting-row" data-action="go-prompts">${icon("file", 18)}Prompts</button>`,
        "conversation-options",
      );
      break;
    case "project-detail":
      sheet(
        esc(b.dataset.name),
        `<div class="task-row">${icon("check", 18)}Terminer l’onboarding</div><div class="task-row">${icon("check", 18)}Reprendre les conversations</div><div class="task-row">${icon("clock", 18)}Valider le mobile</div><p class="demo-note">Projet de démonstration.</p>`,
        "project-detail",
      );
      break;
    case "auth":
      sheet(
        providers[b.dataset.provider],
        `<div class="connection-demo">${icon("lock", 32)}<p>Connexion simulée</p><button class="primary" data-action="auth-demo">Essayer la connexion</button></div>`,
        "auth",
      );
      break;
    case "auth-demo":
      close();
      toast("Simulation terminée. Aucun compte connecté.");
      break;
    case "service":
      sheet(
        esc(b.dataset.name),
        '<p class="demo-note">Aucun serveur contacté dans cette exploration.</p>',
        "service",
      );
      break;
    case "preferences":
      close();
      go("settings");
      break;
    case "search":
      sheet(
        "Rechercher",
        '<label class="search-field">' +
          icon("search", 18) +
          '<input type="search" id="thread-query" aria-label="Rechercher" placeholder="Dans les conversations"></label><div id="thread-results">' +
          threadRow(state.title, "Nora") +
          "</div>",
        "search",
      );
      break;
    case "search-project":
      sheet(
        "Rechercher",
        '<label class="search-field">' +
          icon("search", 18) +
          '<input type="search" id="project-query" aria-label="Rechercher un projet" placeholder="Dans les projets"></label><div id="project-results">' +
          state.projects
            .map(
              (p) =>
                `<button class="setting-row" data-action="project-detail" data-name="${esc(p.name)}">${esc(p.name)}</button>`,
            )
            .join("") +
          "</div>",
        "search",
      );
      break;
    case "demo-logout":
      close();
      toast("Déconnexion simulée.");
      break;
  }
});
document.addEventListener("input", (event) => {
  const el = event.target;
  if (el.id === "model-search") {
    state.modelQuery = el.value;
    $(".model-options").innerHTML = modelRows();
  }
  if (el.name === "message") {
    state.draft = el.value;
    persist();
  }
  if (el.id === "project-query")
    $("#project-results").innerHTML = state.projects
      .filter((p) => p.name.toLowerCase().includes(el.value.toLowerCase()))
      .map(
        (p) =>
          `<button class="setting-row" data-action="project-detail" data-name="${esc(p.name)}">${esc(p.name)}</button>`,
      )
      .join("");
  if (el.id === "thread-query")
    $("#thread-results").hidden = !state.title
      .toLowerCase()
      .includes(el.value.toLowerCase());
});
document.addEventListener("change", (event) => {
  if (event.target.id === "attachment") {
    close();
    toast(
      event.target.files[0] ? "Fichier choisi pour la démo." : "Aucun fichier.",
    );
  }
});
document.addEventListener("submit", (event) => {
  event.preventDefault();
  const f = event.target,
    data = new FormData(f);
  if (f.id === "rename-form") {
    state.title = String(data.get("title")).trim() || state.title;
    persist();
    close();
    render();
    toast("Titre enregistré dans le prototype.");
  }
  if (f.id === "project-form") {
    state.projects.unshift({
      name: String(data.get("name")),
      objective: String(data.get("objective")),
      done: 0,
      total: 1,
      status: nextStatus,
    });
    persist();
    go("projects");
    toast("Projet de démonstration créé.");
  }
  if (f.id === "prompt-form") {
    state.prompts.push({
      name: String(data.get("name")),
      body: String(data.get("body")),
      enabled: false,
    });
    persist();
    go("prompts");
    toast("Prompt enregistré dans le prototype.");
  }
  if (f.id === "compose-form") {
    const msg = String(data.get("message") || "").trim();
    if (!msg) return;
    state.extra.push(msg);
    state.draft = "";
    persist();
    render();
    $(".page").scrollTop = $(".page").scrollHeight;
    toast("Message ajouté à la démo, aucun envoi.");
  }
});
document.addEventListener("keydown", (event) => {
  const radio = event.target.closest('[role="radio"]');
  if (
    radio &&
    ["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(event.key)
  ) {
    event.preventDefault();
    const buttons = [...radio.parentElement.querySelectorAll('[role="radio"]')],
      i = buttons.indexOf(radio),
      next =
        buttons[
          (i +
            (["ArrowLeft", "ArrowUp"].includes(event.key)
              ? buttons.length - 1
              : 1)) %
            buttons.length
        ];
    next.click();
    const replacements = [
      ...document.querySelectorAll(`[data-action="${next.dataset.action}"]`),
    ];
    replacements
      .find(
        (b) =>
          b.dataset.value === next.dataset.value &&
          b.dataset.id === next.dataset.id,
      )
      ?.focus();
  }
  if (event.key === "Tab" && dialog.open) {
    const controls = [
        ...dialog.querySelectorAll(
          "a[href],button:not([disabled]),input,textarea,summary",
        ),
      ].filter((el) => el.getClientRects().length),
      first = controls[0],
      last = controls.at(-1);
    if (
      (event.shiftKey && document.activeElement === first) ||
      (!event.shiftKey && document.activeElement === last)
    ) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }
});
dialog.addEventListener("click", (event) => {
  const r = dialog.getBoundingClientRect();
  if (
    event.target === dialog &&
    (event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom)
  )
    close();
});
dialog.addEventListener("close", () => {
  state.sheet = "";
});
window.addEventListener("hashchange", () => {
  close();
  render();
});
studio = createStudio({
  state,
  esc,
  icon,
  button,
  sheet,
  close,
  go,
  render,
  toast,
  segments,
  formField,
  fab,
  models,
  openModels,
  persist,
  view,
});
access = createAccess({
  state,
  esc,
  icon,
  sheet,
  close,
  go,
  render,
  toast,
  persist,
  studio,
  models,
  view,
  heading,
  segments,
  formField,
  fab,
});
render();
const initial = new URLSearchParams(location.hash.split("?")[1]);
if (initial.get("panel") === "menu") openMenu();
if (initial.get("panel") === "models") startModels();
if (initial.get("tab")) {
  if (view() === "automations") studio.setAutoTab(initial.get("tab"));
  if (view() === "project") studio.setProjectTab(initial.get("tab"));
  render();
}
if (["agent-skills", "persona", "skill-source"].includes(initial.get("panel")))
  studio.jumpPanel(initial.get("panel"));
access.openInitial();
document.fonts.ready.then(() => document.body.classList.add("ready"));
