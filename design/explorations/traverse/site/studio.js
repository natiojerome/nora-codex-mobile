export function createStudio(ctx) {
  const {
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
  } = ctx;
  const key = "nora-traverse-studio-v1";
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(key) || "{}");
  } catch {}
  const store = {
    prefs: { notifications: true, handsFree: false },
    agents: [
      {
        id: "nora",
        name: "Nora",
        role: "Orchestration",
        model: "astra",
        active: true,
        skills: ["pilotage"],
        persona: "focus",
        color: "mint",
      },
      {
        id: "lin",
        name: "Lin",
        role: "Développement",
        model: "sol",
        active: true,
        skills: ["revue", "tests"],
        persona: "focus",
        color: "blue",
      },
      {
        id: "atlas",
        name: "Atlas",
        role: "Recherche",
        model: "sol",
        active: true,
        skills: ["veille"],
        persona: "capitaine",
        color: "lime",
      },
      {
        id: "iris",
        name: "Iris",
        role: "Analyse",
        model: "sol",
        active: false,
        skills: ["synthese"],
        persona: "complice",
        color: "rose",
      },
    ],
    skills: [
      {
        id: "revue",
        name: "Revue de code",
        description: "Relire un changement avant livraison.",
        category: "dev",
        enabled: true,
        instructions:
          "Lire le diff et les consignes du dépôt. Vérifier les parcours concernés. Rapporter les défauts avec leurs preuves.",
      },
      {
        id: "tests",
        name: "Vérifier une livraison",
        description: "Tester les parcours critiques.",
        category: "dev",
        enabled: true,
        instructions:
          "Choisir les tests selon le changement. Exécuter les contrôles utiles. Conserver les résultats et les limites.",
      },
      {
        id: "veille",
        name: "Recherche sourcée",
        description: "Comparer et vérifier les sources.",
        category: "research",
        enabled: true,
        instructions:
          "Chercher des sources primaires. Distinguer les faits et les hypothèses. Citer les éléments utilisés.",
      },
      {
        id: "synthese",
        name: "Synthèse courte",
        description: "Dégager les décisions et actions.",
        category: "research",
        enabled: true,
        instructions:
          "Lire les documents. Extraire décisions, tâches et points ouverts. Écrire une synthèse concise.",
      },
      {
        id: "pilotage",
        name: "Piloter un projet",
        description: "Choisir la prochaine action utile.",
        category: "all",
        enabled: true,
        instructions:
          "Lire l’état du projet et ses blocages. Identifier une action concrète. Mettre à jour uniquement les faits vérifiés.",
      },
    ],
    personas: [
      {
        id: "focus",
        name: "Focus",
        tone: "Précise",
        brevity: 4,
        initiative: 3,
        humour: 1,
        prompt:
          "Réponds de façon concise. Donne la prochaine action utile et distingue les faits des hypothèses.",
      },
      {
        id: "complice",
        name: "Complice",
        tone: "Chaleureuse",
        brevity: 3,
        initiative: 3,
        humour: 3,
        prompt:
          "Reste chaleureuse, concrète et naturelle. Un peu d’humour quand il aide, sans masquer les points importants.",
      },
      {
        id: "capitaine",
        name: "Capitaine",
        tone: "Directe",
        brevity: 4,
        initiative: 5,
        humour: 1,
        prompt:
          "Sois directe et orientée décision. Anticipe les actions utiles et rends les blocages visibles.",
      },
    ],
    defaultPersona: "focus",
    threadConfigs: {},
    projectConfigs: {
      Nora: {
        agents: ["nora", "lin"],
        skills: ["revue", "tests"],
        persona: "focus",
      },
    },
    routines: [
      {
        id: "brief",
        name: "Brief du matin",
        time: "08:00",
        frequency: "Chaque jour",
        kind: "agent",
        agent: "nora",
        enabled: true,
      },
      {
        id: "snapshot",
        name: "Snapshot des fichiers",
        time: "02:00",
        frequency: "Chaque nuit",
        kind: "command",
        command: "Snapshot local",
        enabled: true,
      },
    ],
    flows: [
      {
        id: "document",
        name: "Lire un document",
        trigger: "Fichier ajouté",
        agent: "atlas",
        skill: "synthese",
        enabled: true,
      },
    ],
    jobs: [
      { id: "j1", name: "Revoir l’interface", agent: "lin", status: "running" },
      {
        id: "j2",
        name: "Comparer les options",
        agent: "atlas",
        status: "queued",
      },
      { id: "j3", name: "Résumer les notes", agent: "iris", status: "paused" },
    ],
    maxParallel: 2,
    memories: [
      {
        id: "m1",
        title: "Réponses concises",
        body: "Aller au résultat, puis donner les détails utiles.",
        scope: "personal",
      },
      {
        id: "m2",
        title: "Nora sur mobile",
        body: "Privilégier la voix et préserver les saisies.",
        scope: "project",
      },
    ],
    files: {
      "README.md":
        "# Nora\n\nUne assistante pour les projets et le quotidien.\n\nFichier de démonstration.",
      "AGENTS.md":
        "# Consignes\n\nLire l’état du projet avant d’agir. Utiliser les skills utiles. Vérifier les résultats.\n\nExemple local, non appliqué au moteur.",
      ".agents/skills/revue-code/SKILL.md":
        "---\nname: revue-code\ndescription: Relire un changement avant livraison.\n---\n\nLire le diff, vérifier les parcours et conserver les preuves.\n",
    },
    ...saved,
  };
  let tab = "space",
    autoTab = "routines",
    skillFilter = "all",
    skillQuery = "",
    memoryScope = "personal",
    projectTab = "goals",
    projectName = "Nora",
    editingAgent = "lin",
    editingPersona = null,
    routineKind = "agent";
  const save = () => localStorage.setItem(key, JSON.stringify(store));
  const query = () => new URLSearchParams(location.hash.split("?")[1]);
  const agent = (id) =>
    store.agents.find((a) => a.id === id) || store.agents[0];
  const persona = (id) =>
    store.personas.find((p) => p.id === id) || store.personas[0];
  const skill = (id) =>
    store.skills.find((s) => s.id === id) || store.skills[0];
  function config() {
    if (!store.threadConfigs[state.threadId]) {
      store.threadConfigs[state.threadId] = {
        agent: state.threadId === "nora" ? "lin" : "nora",
        persona: store.defaultPersona,
        skills: ["revue", "tests"],
      };
      save();
    }
    return store.threadConfigs[state.threadId];
  }
  function avatar(a, size = "") {
    return `<span class="crew-avatar ${a.color || a.id} ${size}">${a.id === "nora" ? '<img src="assets/drone.png" alt="">' : icon("agent", 28)}</span>`;
  }
  const chip = (action, id, label, ico = "") =>
    `<button type="button" class="traverse-chip" data-action="${action}" data-id="${esc(id)}">${ico ? icon(ico, 15) : ""}${esc(label)}</button>`;
  const title = (name, sub = "", action = "") =>
    `<div class="page-heading"><div>${sub ? `<p>${esc(sub)}</p>` : ""}<h1>${esc(name)}</h1></div>${action}</div>`;
  const row = (action, label, value = "", ico = "", attrs = "") =>
    `<button type="button" class="setting-row" data-action="${action}" ${attrs}>${ico ? icon(ico, 19) : ""}<span>${esc(label)}</span><small>${esc(value)}</small>${icon("chevron", 15)}</button>`;
  const toggle = (action, id, label, on) =>
    `<button type="button" class="switch-row" role="switch" aria-checked="${on}" data-action="${action}" data-id="${id}"><span>${label}</span><i class="switch-track"><i></i></i></button>`;
  const footer = (id, label = "Enregistrer") =>
    `<button class="primary" form="${id}">${label}</button>`;
  function crewStrip() {
    const c = config(),
      a = agent(c.agent),
      p = persona(c.persona);
    return `<div class="context-tools"><button class="crew-context" data-action="studio-delegate">${avatar(a, "tiny")}<span>${esc(a.name)}</span>${a.active ? "<i></i>" : ""}${icon("down", 12)}</button><button class="persona-context" data-action="studio-thread-persona">${icon("persona", 15)}${esc(p.name)}${icon("down", 12)}</button><button class="icon-button" data-action="studio-thread-skills" aria-label="Skills de la conversation">${icon("puzzle", 18)}<sup>${c.skills.length}</sup></button></div>`;
  }
  function menu(nextTab) {
    tab =
      nextTab ||
      (["agents", "agent", "skills", "skill", "personas", "prompts"].includes(
        ctx.view(),
      )
        ? "nora"
        : ["settings", "connections", "memory", "files"].includes(ctx.view())
          ? "system"
          : "space");
    const groups = {
      space: [
        ["home", "Journal", "home"],
        ["threads", "Conversations", "book"],
        ["projects", "Projets", "folder"],
        ["automations", "Automatisations", "routine"],
      ],
      nora: [
        ["agents", "Agents", "agent"],
        ["skills", "Skills", "puzzle"],
        ["personas", "Personnalités Nora", "persona"],
        ["prompts", "Prompts", "file"],
      ],
      system: [
        ["settings", "Modèles et fournisseurs", "cpu"],
        ["connections", "Connexions MCP", "link"],
        ["memory", "Mémoire", "layers"],
        ["files", "Fichiers", "folder"],
      ],
    };
    sheet(
      "Explorer",
      `${segments(
        [
          ["space", "Espace"],
          ["nora", "Nora"],
          ["system", "Système"],
        ],
        tab,
        "studio-menu-tab",
        "Rubriques du menu",
      )}<nav class="traverse-menu-list" aria-label="Menu principal">${groups[tab].map(([id, label, ico]) => `<a href="#${id}" ${ctx.view() === id ? 'aria-current="page"' : ""}>${icon(ico, 22)}<span>${label}</span>${icon("chevron", 16)}</a>`).join("")}</nav>`,
      "traverse-menu",
      '<div class="menu-person"><span class="person">J</span><span>Jérôme</span><button class="icon-button" data-action="preferences" aria-label="Préférences">' +
        icon("sliders", 18) +
        "</button></div>",
    );
  }
  function workbench(a) {
    return `<p class="assignment-scope">${icon("book", 16)}Pour : <a href="#conversation">${esc(state.title)}</a></p><div class="team-workbench"><nav class="team-roster" aria-label="Agents">${store.agents.map((v) => `<button class="agent-card" data-action="studio-agent" data-id="${v.id}" aria-current="${a.id === v.id}">${avatar(v, "tiny")}<strong>${esc(v.name)}</strong><small>${v.active ? "Prêt" : "Pause"}</small></button>`).join("")}</nav><section class="team-worksheet" aria-label="Fiche de l’agent"><div class="agent-identity">${avatar(a)}<div><h2>${esc(a.name)}</h2><p>${esc(a.role)}</p></div>${button("studio-agent-edit", "Modifier l’agent", "pen")}</div>${toggle("studio-agent-toggle", a.id, "Agent actif", a.active)}${row("studio-agent-model", "Modèle", models.find((m) => m.id === a.model)?.name || a.model, "cpu")}<div class="section-heading"><h2>Skills</h2><button class="text-button" data-action="studio-agent-skills">Modifier</button></div><div class="chip-wrap">${a.skills.map((id) => chip("studio-skill", id, skill(id).name, "puzzle")).join("") || '<p class="minor-label">Aucun skill associé.</p>'}</div>${row("studio-agent-persona", "Personnalité", persona(a.persona).name, "persona")}<div class="mission-ticket">${icon("agent", 17)}<span>${a.id === "lin" ? "Revoir l’interface mobile" : "Aucune mission en cours"}</span></div></section></div>`;
  }
  function agents() {
    const a = agent(editingAgent);
    return (
      title("L’équipe") + workbench(a) + fab("studio-new-agent", "Nouvel agent")
    );
  }
  function profile() {
    const a = agent(query().get("id") || editingAgent);
    editingAgent = a.id;
    return title(a.name, "Agent") + workbench(a);
  }
  function skillList() {
    const items = store.skills.filter(
      (s) =>
        (skillFilter === "all" || s.category === skillFilter) &&
        `${esc(s.name)} ${s.description}`
          .toLowerCase()
          .includes(skillQuery.toLowerCase()),
    );
    return (
      items
        .map(
          (s) =>
            `<button class="skill-row" data-action="studio-skill" data-id="${s.id}"><span class="skill-icon">${icon("puzzle", 24)}</span><span><strong>${esc(s.name)}</strong><small>${esc(s.description)}</small></span><span class="skill-dot ${s.enabled ? "on" : ""}"></span>${icon("chevron", 16)}</button>`,
        )
        .join("") || '<p class="empty">Aucun skill.</p>'
    );
  }
  function skills() {
    return (
      title("Skills") +
      `<label class="search-field">${icon("search", 18)}<input id="studio-skill-search" type="search" placeholder="Chercher un skill" aria-label="Chercher un skill" value="${esc(skillQuery)}"></label>${segments(
        [
          ["all", "Tous"],
          ["dev", "Dev"],
          ["research", "Recherche"],
        ],
        skillFilter,
        "studio-skill-filter",
        "Filtrer les skills",
      )}<div id="studio-skill-results">${skillList()}</div>` +
      fab("studio-new-skill", "Nouveau skill")
    );
  }
  function skillDetail() {
    const s = skill(query().get("id"));
    return (
      title(
        s.name,
        "Skill",
        button("studio-skill-edit", "Modifier le skill", "pen"),
      ) +
      `<p class="skill-description">${esc(s.description)}</p>${toggle("studio-skill-toggle", s.id, "Skill disponible", s.enabled)}${row("studio-skill-source", "SKILL.md", "Ouvrir", "file", `data-id="${s.id}"`)}<div class="section-heading"><h2>Utilisé par</h2></div><div class="chip-wrap">${
        store.agents
          .filter((a) => a.skills.includes(s.id))
          .map((a) => chip("studio-agent", a.id, a.name, "agent"))
          .join("") || '<p class="minor-label">Aucun agent.</p>'
      }</div><div class="section-heading"><h2>Procédure</h2></div><p class="procedure">${esc(s.instructions)}</p>`
    );
  }
  function sliders(p) {
    return [
      ["brevity", "Concision"],
      ["initiative", "Initiative"],
      ["humour", "Humour"],
    ]
      .map(
        ([key, label]) =>
          `<label class="range-field" data-level="${p[key]}"><span>${label}<output>${p[key]}/5</output></span><input type="range" min="1" max="5" step="1" value="${p[key]}" aria-label="${label}" data-persona="${p.id}" data-key="${key}"></label>`,
      )
      .join("");
  }
  function personas() {
    const p = persona(store.defaultPersona);
    return (
      title("Personnalités", "La façon dont Nora te répond.") +
      `<div class="persona-presets" role="radiogroup" aria-label="Personnalité par défaut">${store.personas.map((v) => `<button role="radio" aria-checked="${p.id === v.id}" data-action="studio-default-persona" data-id="${v.id}"><span class="persona-face ${v.id}">${icon("persona", 27)}</span><strong>${esc(v.name)}</strong><small>${esc(v.tone)}</small></button>`).join("")}</div><div class="persona-editor"><div class="section-heading"><h2>${esc(p.name)}</h2><span class="minor-label">Par défaut</span></div>${sliders(p)}<details class="advanced"><summary>Prompt personnalité</summary><form id="studio-persona-prompt" data-id="${p.id}"><label class="custom-field"><span>Prompt</span><textarea name="prompt" required>${esc(p.prompt)}</textarea></label><button class="primary">Enregistrer</button></form></details></div><div class="persona-tip">${icon("book", 17)}<span>Chaque conversation peut choisir la sienne.</span></div>${fab("studio-new-persona", "Nouvelle personnalité")}`
    );
  }
  function project() {
    projectName = query().get("name") || projectName;
    const p =
        state.projects.find((p) => p.name === projectName) || state.projects[0],
      c = store.projectConfigs[p.name] || {
        agents: ["nora"],
        skills: [],
        persona: store.defaultPersona,
      };
    store.projectConfigs[p.name] = c;
    return (
      title(p.name, p.objective) +
      segments(
        [
          ["goals", "Objectifs"],
          ["team", "Équipe"],
          ["files", "Fichiers"],
        ],
        projectTab,
        "studio-project-tab",
        "Vue du projet",
      ) +
      (projectTab === "team"
        ? `<div class="section-heading"><h2>Agents</h2><button class="text-button" data-action="studio-project-agents">Modifier</button></div><div class="project-crew">${c.agents.map((id) => `<button data-action="studio-agent" data-id="${id}">${avatar(agent(id))}<span>${esc(agent(id).name)}</span></button>`).join("")}</div>${row("studio-project-persona", "Personnalité", persona(c.persona).name, "persona")}<div class="section-heading"><h2>Skills</h2><button class="text-button" data-action="studio-project-skills">Modifier</button></div><div class="chip-wrap">${c.skills.map((id) => chip("studio-skill", id, skill(id).name, "puzzle")).join("") || '<p class="minor-label">Aucun skill associé.</p>'}</div>`
        : projectTab === "files"
          ? files(false)
          : `<div class="project-mission"><span>Prochaine action</span><h2>Valider l’interface mobile</h2><progress value="${p.done}" max="${p.total}"></progress><small>${p.done}/${p.total} étapes</small></div><ol class="outcome-track"><li class="done"><strong>Terminer l’onboarding</strong><small>Compte et fournisseur</small></li><li class="done"><strong>Conserver les conversations</strong><small>Retrouver chaque fil</small></li><li><details open><summary>Valider le mobile</summary><p>Lin · Interface mobile</p><button class="text-button" data-action="studio-project-tab" data-value="files">Voir les fichiers</button></details></li></ol><button class="text-button" data-action="studio-project-team">Voir l’équipe et ses skills</button>`)
    );
  }
  function automation() {
    return (
      title("Automatisations") +
      segments(
        [
          ["routines", "Routines"],
          ["flows", "Événements"],
          ["queue", "File"],
        ],
        autoTab,
        "studio-auto-tab",
        "Automatisations",
      ) +
      (autoTab === "routines"
        ? `<p class="zone-label">Réunion · UTC+4</p>${store.routines.map((r) => `<div class="routine-row"><span class="routine-icon">${icon(r.kind === "command" ? "terminal" : "routine", 22)}</span><button class="routine-copy" data-action="studio-routine-edit" data-id="${r.id}"><strong>${esc(r.name)}</strong><small>${esc(r.frequency)}, ${esc(r.time)}${r.kind === "command" ? " · Sans LLM" : ""}</small></button><button class="small-switch" role="switch" aria-label="Activer ${esc(r.name)}" aria-checked="${r.enabled}" data-action="studio-routine-toggle" data-id="${r.id}"><span></span></button></div>`).join("")}${fab("studio-new-routine", "Nouvelle routine")}`
        : autoTab === "flows"
          ? `${store.flows.map((f) => `<section class="flow-card"><div><h2>${esc(f.name)}</h2><button class="icon-button" data-action="studio-flow-toggle" data-id="${f.id}" aria-label="${f.enabled ? "Désactiver" : "Activer"} le workflow">${icon(f.enabled ? "check" : "plus", 18)}</button></div><ol><li>${icon("file", 18)}${esc(f.trigger)}</li><li>${icon("agent", 18)}${esc(agent(f.agent).name)}<small>${esc(skill(f.skill).name)}</small></li><li>${icon("check", 18)}Brouillon prêt</li></ol><button class="text-button" data-action="studio-flow-simulate" data-id="${f.id}">Simuler le déclenchement</button></section>`).join("")}${fab("studio-new-flow", "Nouveau workflow")}`
          : `<div class="parallel-setting"><div><strong>Parallélisme</strong><small>${store.jobs.filter((j) => j.status === "running").length}/${store.maxParallel} places</small></div><div class="stepper"><button data-action="studio-parallel" data-delta="-1" aria-label="Réduire le parallélisme">−</button><output>${store.maxParallel}</output><button data-action="studio-parallel" data-delta="1" aria-label="Augmenter le parallélisme">+</button></div></div>${store.jobs.map((j) => `<div class="queue-row"><span class="job-state ${j.status}"></span><div><strong>${esc(j.name)}</strong><small>${esc(agent(j.agent).name)} · ${models.find((m) => m.id === agent(j.agent).model)?.name}</small><span>${{ running: "En cours", queued: "En attente", paused: "Fournisseur indisponible" }[j.status]}</span></div><button class="icon-button" data-action="studio-job" data-id="${j.id}" aria-label="${j.status === "running" ? "Mettre en pause" : "Reprendre"} ${esc(j.name)}">${icon(j.status === "running" ? "stop" : "refresh", 18)}</button></div>`).join("")}`)
    );
  }
  function memory() {
    return (
      title("Mémoire") +
      segments(
        [
          ["personal", "Moi"],
          ["project", "Projets"],
        ],
        memoryScope,
        "studio-memory-scope",
        "Portée de la mémoire",
      ) +
      `<div class="memory-list">${store.memories
        .filter((m) => m.scope === memoryScope)
        .map(
          (m) =>
            `<button class="memory-card" data-action="studio-memory-edit" data-id="${m.id}"><span>${icon("layers", 20)}</span><h2>${esc(m.title)}</h2><p>${esc(m.body)}</p>${icon("pen", 16)}</button>`,
        )
        .join("")}</div>` +
      fab("studio-new-memory", "Nouveau souvenir")
    );
  }
  function files(full = true) {
    return (
      (full ? title("Fichiers", "Workspace Nora") : "") +
      `<div class="file-list">${Object.entries(store.files)
        .map(
          ([name]) =>
            `<button data-action="studio-file" data-name="${esc(name)}">${icon(name.includes("SKILL") ? "puzzle" : "file", 20)}<span>${esc(name)}</span>${icon("chevron", 16)}</button>`,
        )
        .join("")}</div>`
    );
  }
  function preferences() {
    return (
      title("Réglages") +
      `<div class="section-heading"><h2>Voix</h2></div>${toggle("studio-pref-voice", "read", "Lecture vocale", state.voiceRead)}${toggle("studio-pref-voice", "handsFree", "Mains libres", store.prefs.handsFree)}<div class="section-heading"><h2>Suivi</h2></div>${toggle("studio-pref-notify", "notifications", "Notifications", store.prefs.notifications)}${row("studio-pref-queue", "Capacité des agents", store.maxParallel + " places", "queue")}<div class="section-heading"><h2>Compte</h2></div>${row("studio-pref-account", "Jérôme", "Démo", "persona")}<div class="server-status"><i></i>Réunion<span>UTC+4</span></div>`
    );
  }
  function openAgent(id) {
    editingAgent = id;
    go("agent?id=" + encodeURIComponent(id));
  }
  function choosePersona(scope) {
    editingPersona = scope;
    const current =
      scope === "thread"
        ? config().persona
        : scope === "agent"
          ? agent(editingAgent).persona
          : store.projectConfigs[projectName]?.persona || store.defaultPersona;
    sheet(
      "Personnalité",
      `<div class="persona-choices">${store.personas.map((p) => `<button data-action="studio-persona-pick" data-id="${p.id}"><span class="persona-face ${p.id}">${icon("persona", 25)}</span><span><strong>${esc(p.name)}</strong><small>${esc(p.tone)}</small></span>${p.id === current ? icon("check", 18) : ""}</button>`).join("")}</div>`,
      "persona-choice",
    );
  }
  function chooseSkills(scope) {
    const selected =
      scope === "thread"
        ? config().skills
        : scope === "agent"
          ? agent(editingAgent).skills
          : store.projectConfigs[projectName].skills;
    sheet(
      "Skills",
      `<div class="skill-checks">${store.skills.map((s) => `<button role="checkbox" aria-checked="${selected.includes(s.id)}" data-action="studio-pick-skill" data-id="${s.id}" data-scope="${scope}">${icon("puzzle", 19)}<span>${esc(s.name)}</span><i>${selected.includes(s.id) ? icon("check", 14) : ""}</i></button>`).join("")}</div>`,
      "skill-choice",
      '<button class="primary" data-action="studio-close-selection">Terminé</button>',
    );
  }
  function source(s) {
    return `---\nname: ${s.id}\ndescription: ${JSON.stringify(s.description.replaceAll("\n", " "))}\n---\n\n${s.instructions}\n`;
  }
  function routineForm(existing) {
    const r = existing || {
      name: "",
      frequency: "Chaque jour",
      time: "08:00",
      kind: "agent",
      command: "",
      agent: "nora",
    };
    routineKind = r.kind;
    sheet(
      existing ? "Modifier la routine" : "Nouvelle routine",
      `<form id="studio-routine-form" data-id="${r.id || ""}">${formField("name", "Nom", r.name)}<div class="form-pair"><label class="custom-field"><span>Heure</span><input name="time" value="${r.time}" required pattern="(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]" aria-label="Heure"></label><div class="time-zone">Réunion<br>UTC+4</div></div>${segments(
        [
          ["agent", "Agent"],
          ["command", "Commande"],
        ],
        r.kind,
        "studio-routine-kind",
        "Type de routine",
      )}<div id="studio-routine-executor">${r.kind === "command" ? formField("command", "Commande", r.command) : '<p class="executor-value">' + icon("agent", 17) + " Nora</p>"}</div><p class="minor-label">Chaque jour</p></form>`,
      "routine-form",
      footer("studio-routine-form", "Enregistrer la routine"),
    );
  }
  function skillForm(s) {
    sheet(
      s ? "Modifier le skill" : "Nouveau skill",
      `<form id="studio-skill-form" data-id="${s?.id || ""}">${formField("name", "Nom", s?.name || "")}${formField("description", "Quand l’utiliser", s?.description || "")}${formField("instructions", "Procédure", s?.instructions || "", true)}</form>`,
      "skill-form",
      footer("studio-skill-form"),
    );
  }
  function openMemory(m) {
    sheet(
      m ? "Modifier le souvenir" : "Nouveau souvenir",
      `<form id="studio-memory-form" data-id="${m?.id || ""}">${formField("title", "Titre", m?.title || "")}${formField("body", "Contenu", m?.body || "", true)}<input type="hidden" name="scope" value="${m?.scope || memoryScope}"></form>${m ? `<button class="text-button danger" data-action="studio-memory-delete" data-id="${m.id}">Supprimer</button>` : ""}`,
      "memory-form",
      footer("studio-memory-form"),
    );
  }
  function handle(action, b) {
    if (action === "preferences") {
      close();
      go("preferences");
      return true;
    }
    if (action === "project-detail") {
      projectName = b.dataset.name;
      projectTab = "goals";
      go("project?name=" + encodeURIComponent(projectName));
      return true;
    }
    if (!action.startsWith("studio-")) return false;
    const id = b.dataset.id;
    switch (action) {
      case "studio-pref-voice":
        if (id === "read") {
          state.voiceRead = !state.voiceRead;
          ctx.persist();
        } else store.prefs.handsFree = !store.prefs.handsFree;
        save();
        render();
        break;
      case "studio-pref-notify":
        store.prefs.notifications = !store.prefs.notifications;
        save();
        render();
        break;
      case "studio-pref-queue":
        autoTab = "queue";
        go("automations");
        break;
      case "studio-pref-account":
        sheet(
          "Compte",
          '<p class="demo-note">Compte de démonstration. Aucun accès réel utilisé.</p>',
          "account-demo",
        );
        break;
      case "studio-menu-tab":
        menu(b.dataset.value);
        break;
      case "studio-agent":
        openAgent(id);
        break;
      case "studio-delegate":
        sheet(
          "Qui intervient ?",
          store.agents
            .map(
              (a) =>
                `<button class="agent-choice" data-action="studio-use-agent" data-id="${a.id}" ${!a.active ? "disabled" : ""}>${avatar(a, "tiny")}<span><strong>${esc(a.name)}</strong><small>${esc(a.role)}</small></span>${config().agent === a.id ? icon("check", 18) : ""}</button>`,
            )
            .join(""),
          "agent-choice",
        );
        break;
      case "studio-use-agent":
        config().agent = id;
        save();
        close();
        go("conversation");
        toast("Agent choisi dans le prototype.");
        break;
      case "studio-agent-toggle":
        agent(id).active = !agent(id).active;
        if (!agent(id).active)
          store.jobs
            .filter((j) => j.agent === id && j.status === "running")
            .forEach((j) => (j.status = "paused"));
        save();
        render();
        break;
      case "studio-agent-model": {
        const a = agent(editingAgent);
        state.editModel = a.model;
        state.editEffort = "medium";
        state.editProvider = models.find((m) => m.id === a.model).provider;
        state.modelQuery = "";
        state.modelFilter = "all";
        openModels("agent");
        break;
      }
      case "studio-agent-persona":
        choosePersona("agent");
        break;
      case "studio-thread-persona":
        choosePersona("thread");
        break;
      case "studio-project-persona":
        choosePersona("project");
        break;
      case "studio-persona-pick":
        if (editingPersona === "agent") agent(editingAgent).persona = id;
        else if (editingPersona === "project")
          store.projectConfigs[projectName].persona = id;
        else config().persona = id;
        save();
        close();
        render();
        break;
      case "studio-new-persona":
        sheet(
          "Nouvelle personnalité",
          `<form id="studio-persona-form">${formField("name", "Nom")}${formField("tone", "Ton")}${formField("prompt", "Prompt", "", true)}</form>`,
          "persona-form",
          footer("studio-persona-form", "Créer la personnalité"),
        );
        break;
      case "studio-default-persona":
        store.defaultPersona = id;
        save();
        render();
        break;
      case "studio-agent-skills":
        chooseSkills("agent");
        break;
      case "studio-thread-skills":
        chooseSkills("thread");
        break;
      case "studio-project-skills":
        chooseSkills("project");
        break;
      case "studio-pick-skill": {
        const arr =
          b.dataset.scope === "agent"
            ? agent(editingAgent).skills
            : b.dataset.scope === "thread"
              ? config().skills
              : store.projectConfigs[projectName].skills;
        const i = arr.indexOf(id);
        if (i < 0) arr.push(id);
        else arr.splice(i, 1);
        save();
        b.setAttribute("aria-checked", String(arr.includes(id)));
        b.querySelector("i").innerHTML = arr.includes(id)
          ? icon("check", 14)
          : "";
        break;
      }
      case "studio-close-selection":
        close();
        render();
        break;
      case "studio-skill":
        go("skill?id=" + encodeURIComponent(id));
        break;
      case "studio-skill-filter":
        skillFilter = b.dataset.value;
        render();
        break;
      case "studio-skill-toggle":
        skill(id).enabled = !skill(id).enabled;
        save();
        render();
        break;
      case "studio-skill-source":
        sheet(
          "SKILL.md",
          `<pre class="source-code">${esc(source(skill(id)))}</pre>`,
          "skill-source",
        );
        break;
      case "studio-new-skill":
        skillForm();
        break;
      case "studio-skill-edit":
        skillForm(skill(query().get("id")));
        break;
      case "studio-new-agent":
        sheet(
          "Nouvel agent",
          `<form id="studio-agent-form">${formField("name", "Nom")}${formField("role", "Rôle")}</form>`,
          "agent-form",
          footer("studio-agent-form", "Créer l’agent"),
        );
        break;
      case "studio-agent-edit": {
        const a = agent(editingAgent);
        sheet(
          "Modifier l’agent",
          `<form id="studio-agent-form" data-id="${a.id}">${formField("name", "Nom", a.name)}${formField("role", "Rôle", a.role)}</form>`,
          "agent-form",
          footer("studio-agent-form"),
        );
        break;
      }
      case "studio-project-tab":
        projectTab = b.dataset.value;
        render();
        break;
      case "studio-project-team":
        projectTab = "team";
        render();
        break;
      case "studio-project-agents": {
        const c = store.projectConfigs[projectName];
        sheet(
          "Équipe du projet",
          store.agents
            .map(
              (a) =>
                `<button class="agent-choice" role="checkbox" aria-checked="${c.agents.includes(a.id)}" data-action="studio-project-agent-pick" data-id="${a.id}">${avatar(a, "tiny")}<span>${esc(a.name)}</span><i>${c.agents.includes(a.id) ? icon("check", 18) : ""}</i></button>`,
            )
            .join(""),
          "project-agents",
          '<button class="primary" data-action="studio-close-selection">Terminé</button>',
        );
        break;
      }
      case "studio-project-agent-pick": {
        const arr = store.projectConfigs[projectName].agents,
          i = arr.indexOf(id);
        if (i < 0) arr.push(id);
        else arr.splice(i, 1);
        save();
        b.setAttribute("aria-checked", String(arr.includes(id)));
        b.querySelector("i").innerHTML = arr.includes(id)
          ? icon("check", 18)
          : "";
        break;
      }
      case "studio-auto-tab":
        autoTab = b.dataset.value;
        render();
        break;
      case "studio-routine-toggle": {
        const r = store.routines.find((r) => r.id === id);
        r.enabled = !r.enabled;
        save();
        render();
        break;
      }
      case "studio-routine-edit":
        routineForm(store.routines.find((r) => r.id === id));
        break;
      case "studio-new-routine":
        routineForm();
        break;
      case "studio-routine-kind":
        routineKind = b.dataset.value;
        document.querySelector("#studio-routine-executor").innerHTML =
          routineKind === "command"
            ? formField("command", "Commande", "git status")
            : '<p class="executor-value">' + icon("agent", 17) + " Nora</p>";
        b.parentElement
          .querySelectorAll("button")
          .forEach((e) => e.setAttribute("aria-checked", String(e === b)));
        break;
      case "studio-parallel":
        store.maxParallel = Math.max(
          store.jobs.filter((j) => j.status === "running").length || 1,
          store.maxParallel + Number(b.dataset.delta),
        );
        save();
        render();
        break;
      case "studio-job": {
        const j = store.jobs.find((j) => j.id === id);
        if (j.status !== "running" && !agent(j.agent).active) {
          toast("Cet agent est en pause.");
          break;
        }
        j.status =
          j.status === "running"
            ? "paused"
            : store.jobs.filter((j) => j.status === "running").length <
                store.maxParallel
              ? "running"
              : "queued";
        save();
        render();
        break;
      }
      case "studio-flow-toggle": {
        const f = store.flows.find((f) => f.id === id);
        f.enabled = !f.enabled;
        save();
        render();
        break;
      }
      case "studio-flow-simulate":
        sheet(
          "Simulation",
          `<div class="task-row">${icon("check", 18)}Fichier détecté</div><div class="task-row">${icon("check", 18)}Agent sélectionné</div><div class="task-row">${icon("check", 18)}Brouillon de démonstration</div>`,
          "flow-simulation",
        );
        break;
      case "studio-new-flow":
        sheet(
          "Nouveau workflow",
          `<form id="studio-flow-form">${formField("name", "Nom")}<label class="custom-field"><span>Déclencheur</span><input name="trigger" value="Fichier ajouté" required></label><p class="executor-value">${icon("agent", 17)} Atlas · Synthèse courte</p></form>`,
          "flow-form",
          footer("studio-flow-form", "Créer le workflow"),
        );
        break;
      case "studio-memory-scope":
        memoryScope = b.dataset.value;
        render();
        break;
      case "studio-memory-edit":
        openMemory(store.memories.find((m) => m.id === id));
        break;
      case "studio-new-memory":
        openMemory();
        break;
      case "studio-memory-delete":
        sheet(
          "Supprimer ce souvenir ?",
          `<p class="minor-label">${esc(store.memories.find((m) => m.id === id).title)}</p><button class="text-button" data-action="studio-close-selection">Annuler</button>`,
          "memory-confirm",
          `<button class="primary danger" data-action="studio-memory-remove" data-id="${id}">Supprimer</button>`,
        );
        break;
      case "studio-memory-remove":
        store.memories = store.memories.filter((m) => m.id !== id);
        save();
        close();
        render();
        break;
      case "studio-file": {
        const name = b.dataset.name;
        sheet(
          name,
          `<form id="studio-file-form" data-name="${esc(name)}"><label class="code-editor"><span class="minor-label">Copie locale de démonstration</span><textarea name="content" aria-label="Contenu du fichier" spellcheck="false">${esc(store.files[name])}</textarea></label></form>`,
          "file-editor",
          footer("studio-file-form"),
        );
        break;
      }
    }
    return true;
  }
  document.addEventListener("input", (event) => {
    const el = event.target;
    if (el.id === "studio-skill-search") {
      skillQuery = el.value;
      document.querySelector("#studio-skill-results").innerHTML = skillList();
    }
    if (el.type === "range" && el.dataset.persona) {
      const p = persona(el.dataset.persona);
      p[el.dataset.key] = Number(el.value);
      el.closest("label").dataset.level = el.value;
      el.closest("label").querySelector("output").textContent = el.value + "/5";
      save();
    }
  });
  document.addEventListener("submit", (event) => {
    const f = event.target;
    if (!f.id.startsWith("studio-")) return;
    event.preventDefault();
    const d = new FormData(f),
      data = Object.fromEntries(d);
    if (f.id === "studio-agent-form") {
      const a = f.dataset.id
        ? agent(f.dataset.id)
        : {
            id: crypto.randomUUID(),
            model: "sol",
            active: true,
            skills: [],
            persona: "focus",
            color: "blue",
          };
      Object.assign(a, { name: data.name, role: data.role });
      if (!f.dataset.id) store.agents.push(a);
      save();
      close();
      openAgent(a.id);
    }
    if (f.id === "studio-skill-form") {
      const s = f.dataset.id
        ? skill(f.dataset.id)
        : {
            id: data.name
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, ""),
            category: "all",
            enabled: true,
          };
      if (!s.id) s.id = "skill-" + crypto.randomUUID().slice(0, 8);
      Object.assign(s, {
        name: data.name,
        description: data.description,
        instructions: data.instructions,
      });
      if (!f.dataset.id) {
        if (store.skills.some((v) => v.id === s.id)) {
          toast("Un skill porte déjà ce nom.");
          return;
        }
        store.skills.push(s);
      }
      save();
      close();
      go("skill?id=" + encodeURIComponent(s.id));
    }
    if (f.id === "studio-persona-form") {
      const p = {
        id: crypto.randomUUID(),
        name: data.name,
        tone: data.tone,
        prompt: data.prompt,
        brevity: 3,
        initiative: 3,
        humour: 2,
      };
      store.personas.push(p);
      store.defaultPersona = p.id;
      save();
      close();
      render();
    }
    if (f.id === "studio-persona-prompt") {
      persona(f.dataset.id).prompt = data.prompt;
      save();
      toast("Prompt enregistré dans le prototype.");
    }
    if (f.id === "studio-routine-form") {
      const r = f.dataset.id
        ? store.routines.find((r) => r.id === f.dataset.id)
        : { id: crypto.randomUUID() };
      Object.assign(r, {
        name: data.name,
        time: data.time,
        frequency: "Chaque jour",
        kind: routineKind,
        command: data.command || "",
        agent: "nora",
        enabled: true,
      });
      if (!f.dataset.id) store.routines.push(r);
      save();
      close();
      autoTab = "routines";
      render();
      toast("Routine de démonstration enregistrée.");
    }
    if (f.id === "studio-flow-form") {
      store.flows.push({
        id: crypto.randomUUID(),
        name: data.name,
        trigger: data.trigger,
        agent: "atlas",
        skill: "synthese",
        enabled: true,
      });
      save();
      close();
      render();
    }
    if (f.id === "studio-memory-form") {
      const m = f.dataset.id
        ? store.memories.find((m) => m.id === f.dataset.id)
        : { id: crypto.randomUUID() };
      Object.assign(m, {
        title: data.title,
        body: data.body,
        scope: data.scope,
      });
      if (!f.dataset.id) store.memories.push(m);
      save();
      close();
      render();
    }
    if (f.id === "studio-file-form") {
      store.files[f.dataset.name] = data.content;
      save();
      close();
      render();
      toast("Copie locale enregistrée.");
    }
  });
  return {
    getPersonas: () =>
      store.personas.map((p) => ({ id: p.id, name: p.name, tone: p.tone })),
    setDefaultPersona: (id) => {
      if (store.personas.some((p) => p.id === id)) {
        store.defaultPersona = id;
        save();
      }
    },
    teamStrip: () =>
      `<div class="home-team">${store.agents
        .filter((a) => a.id !== "nora")
        .slice(0, 3)
        .map(
          (a) =>
            `<button data-action="studio-agent" data-id="${a.id}">${avatar(a)}<span>${esc(a.name)}</span></button>`,
        )
        .join("")}</div>`,
    footer: (id) =>
      ["agents", "agent"].includes(id)
        ? `<footer class="detail-action"><button class="primary" data-action="studio-use-agent" data-id="${editingAgent}" ${agent(editingAgent).active ? "" : "disabled"}>Confier à ${esc(agent(editingAgent).name)}</button></footer>`
        : "",
    render: (id) =>
      ({
        agents,
        agent: profile,
        skills,
        skill: skillDetail,
        personas,
        project,
        automations: automation,
        memory,
        files,
        preferences,
      })[id]?.() || null,
    handle,
    menu,
    crewStrip,
    avatar,
    config,
    agentName: () => agent(editingAgent).name,
    applyAgentModel: (model) => {
      agent(editingAgent).model = model;
      save();
      close();
      render();
      toast("Modèle de l’agent enregistré dans la démo.");
    },
    jumpPanel: (panel) => {
      if (panel === "agent-skills") chooseSkills("agent");
      if (panel === "persona") choosePersona("thread");
      if (panel === "skill-source")
        sheet(
          "SKILL.md",
          `<pre class="source-code">${esc(source(skill("revue")))}</pre>`,
          "skill-source",
        );
    },
    setAutoTab: (t) => {
      autoTab = t;
    },
    setProjectTab: (t) => {
      projectTab = t;
    },
  };
}
