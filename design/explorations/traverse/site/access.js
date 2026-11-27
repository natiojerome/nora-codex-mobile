export function createAccess(ctx) {
  const {
      esc,
      icon,
      sheet,
      close,
      go,
      render,
      toast,
      state,
      persist,
      studio,
      models,
    } = ctx,
    key = "nora-traverse-access-v1";
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(key) || "{}");
  } catch {}
  const store = {
    account: true,
    providers: { chatgpt: true, "openai-api": false, openrouter: false },
    origin: "setup",
    provider: "chatgpt",
    model: "sol",
    persona: "focus",
    mcps: [
      {
        id: "projects",
        name: "Projets",
        url: "https://mcp.example.test/projects",
        status: "connected",
        auth: "oauth",
        scope: "global",
        tools: ["Chercher un projet", "Lire les objectifs"],
      },
      {
        id: "memory",
        name: "Mémoire",
        url: "https://mcp.example.test/memory",
        status: "connected",
        auth: "oauth",
        scope: "global",
        tools: ["Retrouver un souvenir"],
      },
      {
        id: "ufw",
        name: "Pare-feu UFW",
        url: "local",
        status: "connected",
        auth: "none",
        scope: "project",
        tools: ["Lire les règles"],
      },
      {
        id: "caddy",
        name: "Caddy",
        url: "local",
        status: "error",
        auth: "none",
        scope: "project",
        tools: ["Lire les sites"],
      },
    ],
    ...saved,
  };
  const save = () => localStorage.setItem(key, JSON.stringify(store));
  const params = () => new URLSearchParams(location.hash.split("?")[1]);
  const view = ctx.view;
  let centreTab = "account",
    busy = false,
    timer,
    generation = 0,
    draftEmail = "demo@example.test",
    mcpAuth = "oauth";
  const entries = [
    "welcome",
    "login",
    "register",
    "providers",
    "chatgpt-connect",
    "chatgpt-wait",
    "chatgpt-expired",
    "api-key",
    "setup-model",
    "setup-persona",
    "ready",
  ];
  const warning =
    '<p class="demo-safety">Démo uniquement. Aucun identifiant réel.</p>';
  const title = (name, sub = "") =>
    `<div class="entry-title">${sub ? `<p>${esc(sub)}</p>` : ""}<h1>${esc(name).replaceAll("\n", "<br>")}</h1></div>`;
  const primary = (action, label) =>
    `<button class="primary" data-action="${action}">${label}</button>`;
  function steps() {
    const id = view(),
      index = ["login", "register"].includes(id)
        ? 0
        : [
              "providers",
              "chatgpt-connect",
              "chatgpt-wait",
              "chatgpt-expired",
              "api-key",
            ].includes(id)
          ? 1
          : id === "setup-model"
            ? 2
            : 3;
    const details = [
      "Compte de démo",
      {
        chatgpt: "ChatGPT",
        "openai-api": "OpenAI API",
        openrouter: "OpenRouter",
      }[store.provider],
      models.find((m) => m.id === store.model)?.name || "Modèle",
      "",
    ];
    return `<ol class="entry-steps" aria-label="Configuration">${["Compte", "Fournisseur", "Modèle", "Nora"].map((n, i) => `<li ${i === index ? 'aria-current="step"' : ""} class="${i < index ? "completed" : ""} ${i === index ? "reached" : ""}"><i>${i < index ? icon("check", 10) : ""}</i><span>${n}${i < index ? `<small>${esc(details[i])}</small>` : ""}</span></li>`).join("")}</ol>`;
  }
  function frame(content) {
    return `<section class="entry-view entry-worksheet"><div class="setup-tab">Configuration</div>${steps()}<div class="setup-content">${content}</div></section>`;
  }
  function field(name, label, type, value = "", readonly = false) {
    return `<label class="entry-field"><span>${label}</span><div><input name="${name}" type="${type}" value="${esc(value)}" ${readonly ? "readonly" : ""} aria-label="${esc(label)}" required autocomplete="off" data-lpignore="true" data-1p-ignore="true" autocapitalize="none" spellcheck="false">${type === "password" ? `<button type="button" class="icon-button" data-action="entry-eye" aria-label="Afficher la valeur de démo" aria-pressed="false">${icon("eye", 18)}</button>` : ""}</div></label>`;
  }
  function errorBox(text) {
    return `<div class="entry-error" role="alert">${icon("info", 18)}<span>${text}</span><button type="button" data-action="entry-retry">Réessayer</button></div>`;
  }
  function welcome() {
    return `<section class="entry-view entry-welcome"><div class="welcome-mark"><div class="welcome-sheet"></div><img src="assets/drone.png" alt="Nora"><span class="welcome-dot"></span></div>${title("Tout commence\npar ton espace.")}<p class="welcome-copy">Tes projets. Ton équipe. Nora.</p><div class="welcome-actions">${primary("entry-login", "Me connecter")}<button class="outline-button" data-action="entry-register">Créer un compte</button></div><button class="text-button" data-action="entry-explore">Explorer la démo</button></section>`;
  }
  function login(register = false) {
    const bad = params().get("state") === "error",
      network = params().get("state") === "network";
    return frame(
      `${title(register ? "Créer ton compte" : "Ton compte Nora", "Compte Nora / MCP")}<form id="${register ? "entry-register-form" : "entry-login-form"}" method="dialog" autocomplete="off">${register ? field("demo-name", "Prénom", "text", "Jérôme") : ""}${field("demo-email", "Adresse de démo", "email", draftEmail)}${field("demo-pass", "Mot de passe de démo", "password", bad ? "" : "essai-nora")}<div class="entry-options"><button type="button" class="text-button" data-action="entry-server">${icon("server", 15)}mcps.natio.re</button><button type="button" class="text-button" data-action="entry-failure">Voir l’erreur</button></div>${bad ? errorBox(register ? "Ce compte de démo n’a pas pu être créé." : "Connexion refusée dans cet exemple.") : network ? errorBox("Le serveur de démo est indisponible.") : ""}${warning}</form><button class="text-button" data-action="${register ? "entry-login" : "entry-register"}">${register ? "J’ai déjà un compte" : "Créer un compte"}</button>`,
      0,
    );
  }
  function providers() {
    return frame(
      `${title("Avec quel moteur ?", "Compte connecté")}<div class="entry-provider-list">${[
        ["chatgpt", "ChatGPT", "Ton abonnement"],
        ["openai-api", "OpenAI API", "Une clé API"],
        ["openrouter", "OpenRouter", "Plusieurs modèles"],
      ]
        .map(
          ([id, name, sub]) =>
            `<button data-action="entry-provider" data-id="${id}"><span class="provider-emblem ${id}">${icon(id === "chatgpt" ? "cpu" : "link", 23)}</span><span><strong>${name}</strong><small>${sub}</small></span>${icon("chevron", 18)}</button>`,
        )
        .join(
          "",
        )}</div><p class="minor-label">Tu pourras en connecter d’autres.</p>`,
      1,
    );
  }
  function chatgpt(kind) {
    const expired = kind === "chatgpt-expired",
      waiting = kind === "chatgpt-wait";
    return frame(
      `${title(expired ? "Autorisation expirée" : waiting ? "En attente de ton accord" : "Connecter ChatGPT", "Abonnement ChatGPT")}<div class="auth-illustration ${expired ? "expired" : ""}"><span>${icon(expired ? "clock" : waiting ? "link" : "cpu", 34)}</span>${waiting ? '<i class="access-spinner"></i>' : ""}</div>${expired ? errorBox("Le lien de démonstration a expiré.") : waiting ? '<p class="auth-copy">Valide l’accès chez OpenAI, puis reviens ici.</p><div class="demo-code"><span>Code fictif</span><strong>NORA-DEMO</strong></div>' : '<p class="auth-copy">L’autorisation s’ouvre chez OpenAI.<br>Aucune clé API à saisir.</p>'}<p class="demo-safety">Autorisation simulée dans ce prototype.</p>${waiting ? '<button class="text-button" data-action="entry-expire">Voir l’expiration</button>' : ""}`,
      1,
    );
  }
  function api() {
    const provider = params().get("provider") || store.provider,
      bad = params().get("state") === "error";
    return frame(
      `${title("Connecter " + (provider === "openrouter" ? "OpenRouter" : "OpenAI API"), "Clé API")}<form id="entry-api-form" method="dialog" autocomplete="off"><input type="hidden" name="provider" value="${esc(provider)}">${field("demo-key", "Clé de démonstration", "password", bad ? "" : "DEMO_ONLY_NON_SECRET")}${bad ? errorBox("Cette clé fictive est refusée dans cet exemple.") : ""}<div class="key-options"><span>${icon("lock", 15)}Valeur effacée après validation</span><button type="button" class="text-button" data-action="entry-failure">Voir le refus</button></div>${warning}</form>`,
      1,
    );
  }
  function setupModel() {
    const items = models.filter((m) => m.provider === store.provider);
    return frame(
      `${title("Choisis ton modèle", "Fournisseur connecté")}<div class="onboarding-models" role="radiogroup" aria-label="Modèle de démarrage">${items.map((m) => `<button role="radio" aria-checked="${store.model === m.id}" data-action="entry-model" data-id="${m.id}"><span class="model-symbol">${icon("cpu", 22)}</span><span><strong>${m.name}</strong><small>${m.sub}</small></span><i class="radio-mark"></i></button>`).join("")}</div><p class="minor-label">Le défaut des nouvelles conversations.</p>`,
      1,
    );
  }
  function setupPersona() {
    return frame(
      `${title("Quelle Nora ?", "Dernier réglage")}<div class="onboarding-personas" role="radiogroup" aria-label="Personnalité de démarrage">${studio
        .getPersonas()
        .map(
          (p) =>
            `<button role="radio" aria-checked="${store.persona === p.id}" data-action="entry-persona" data-id="${p.id}"><span class="persona-face ${p.id}">${icon("persona", 25)}</span><span><strong>${esc(p.name)}</strong><small>${esc(p.tone)}</small></span><i class="radio-mark"></i></button>`,
        )
        .join("")}</div>`,
      2,
    );
  }
  function ready() {
    return frame(
      `<div class="ready-mark"><img src="assets/drone.png" alt="Nora"><i>${icon("check", 16)}</i></div>${title("Nora est prête.")}<div class="ready-summary"><div>${icon("lock", 18)}<span>Compte de démo</span>${icon("check", 16)}</div><div>${icon("cpu", 18)}<span>${esc(models.find((m) => m.id === store.model)?.name || "Modèle")}</span>${icon("check", 16)}</div><div>${icon("persona", 18)}<span>${esc(studio.getPersonas().find((p) => p.id === store.persona)?.name || "Focus")}</span>${icon("check", 16)}</div></div><p class="demo-safety">Configuration locale de démonstration.</p>`,
      2,
    );
  }
  function centre() {
    return `${ctx.heading("Connexions")}${ctx.segments(
      [
        ["account", "Compte"],
        ["providers", "Fournisseurs"],
        ["mcp", "MCP"],
      ],
      centreTab,
      "entry-centre-tab",
      "Connexions",
    )}<div class="connection-centre">${
      centreTab === "account"
        ? `<div class="account-card"><span class="account-emblem">J</span><div><h2>Compte Nora</h2><p>${store.account ? "Connecté · démo" : "À connecter"}</p></div>${icon(store.account ? "check" : "lock", 20)}</div><div class="centre-row"><span>Serveur MCP</span><strong>mcps.natio.re</strong></div><button class="outline-button" data-action="entry-account-change">${store.account ? "Changer de compte" : "Se connecter"}</button><p class="demo-safety">Compte partagé entre tes assistants.</p>`
        : centreTab === "providers"
          ? Object.entries({
              chatgpt: "ChatGPT",
              "openai-api": "OpenAI API",
              openrouter: "OpenRouter",
            })
              .map(
                ([id, name]) =>
                  `<button class="connection-row" data-action="entry-provider-manage" data-id="${id}"><span class="provider-emblem ${id}">${icon(id === "chatgpt" ? "cpu" : "link", 20)}</span><span><strong>${name}</strong><small>${store.providers[id] ? "Connecté dans la démo" : "À connecter"}</small></span>${icon(store.providers[id] ? "sliders" : "plus", 18)}</button>`,
              )
              .join("")
          : `${store.mcps.map((m) => `<button class="connection-row" data-action="entry-mcp-detail" data-id="${m.id}"><span class="provider-emblem mcp ${m.status === "error" ? "bad" : ""}">${icon(m.id === "ufw" ? "lock" : m.id === "caddy" ? "server" : "link", 20)}</span><span><strong>${esc(m.name)}</strong><small>${m.status === "connected" ? (m.url === "local" ? "Local · lecture" : m.tools.length + " outils · démo") : m.status === "awaiting" ? "Autorisation à valider" : "Indisponible · démo"}</small></span><i class="connection-dot ${m.status}"></i>${icon("chevron", 16)}</button>`).join("")}${ctx.fab("entry-new-mcp", "Ajouter un MCP")}`
    }</div>`;
  }
  function beginProvider(id, origin) {
    store.provider = id;
    store.origin = origin;
    save();
    go(id === "chatgpt" ? "chatgpt-connect" : "api-key?provider=" + id);
  }
  function connected() {
    store.providers[store.provider] = true;
    store.model =
      models.find((m) => m.provider === store.provider)?.id || "sol";
    save();
    if (store.origin === "centre") {
      centreTab = "providers";
      go("connections");
    } else go("setup-model");
  }
  function mcpForm() {
    mcpAuth = "oauth";
    sheet(
      "Ajouter un MCP",
      `<form id="entry-mcp-form" method="dialog">${ctx.formField("name", "Nom")}${ctx.formField("url", "URL HTTPS", "https://mcp.example.test/mcp")}<div class="field-caption">Authentification</div>${ctx.segments(
        [
          ["oauth", "OAuth"],
          ["env", "Variable env"],
          ["none", "Sans"],
        ],
        mcpAuth,
        "entry-mcp-auth",
        "Authentification MCP",
      )}<div id="entry-mcp-extra"></div><p class="demo-safety">Aucune requête ni autorisation réelle.</p></form>`,
      "mcp-form",
      '<button class="primary" form="entry-mcp-form">Connecter le MCP</button>',
    );
  }
  function mcpConsent(id) {
    const m = store.mcps.find((m) => m.id === id) || store.mcps[0];
    sheet(
      "Autoriser ce MCP",
      `<div class="consent-service"><span class="provider-emblem mcp">${icon("link", 28)}</span><h2>${esc(m.name)}</h2><p>Accès à ses outils</p></div><div class="task-row">${icon("check", 18)}Consulter les données</div><div class="task-row">${icon("lock", 18)}Portée : cette installation</div><p class="demo-safety">Consentement simulé. Aucun service contacté.</p>`,
      "mcp-consent",
      `<button class="primary" data-action="entry-mcp-consent" data-id="${m.id}">Simuler l’accord</button>`,
    );
  }
  function mcpDetail(id) {
    const m = store.mcps.find((m) => m.id === id);
    sheet(
      esc(m.name),
      `<div class="connection-status ${m.status}">${icon(m.status === "error" ? "info" : "check", 20)}${m.status === "error" ? "Serveur indisponible" : "Connexion disponible"}<small>Simulation</small></div><dl class="connection-details"><div><dt>Transport</dt><dd>${m.url === "local" ? "Local / stdio" : "HTTP / HTTPS"}</dd></div><div><dt>Accès</dt><dd>${m.auth === "env" ? esc(m.env) : m.auth === "oauth" ? "OAuth" : "Sans authentification"}</dd></div><div><dt>Portée</dt><dd>Installation</dd></div></dl><details class="advanced"><summary>Outils disponibles</summary>${m.tools.map((t) => `<div class="task-row">${icon("tool", 17)}${esc(t)}</div>`).join("")}</details><p class="demo-safety">Aucun service réel contacté.</p>`,
      "mcp-detail",
      `<button class="primary" data-action="entry-mcp-test" data-id="${m.id}">${m.status === "error" ? "Réessayer" : "Tester la connexion"}</button>`,
    );
  }
  function footer(id) {
    if (!entries.includes(id) || id === "welcome") return "";
    let action = "entry-next",
      label = "Continuer",
      form = "";
    if (id === "login" || id === "register") {
      form = id === "login" ? "entry-login-form" : "entry-register-form";
      label = busy
        ? "Connexion…"
        : id === "login"
          ? "Me connecter"
          : "Créer le compte";
    }
    if (id === "api-key") {
      form = "entry-api-form";
      label = busy ? "Vérification…" : "Vérifier la clé";
    }
    if (id === "chatgpt-connect") {
      action = "entry-authorize";
      label = "Ouvrir OpenAI";
    }
    if (id === "chatgpt-wait") {
      action = "entry-authorized";
      label = "J’ai terminé";
    }
    if (id === "chatgpt-expired") {
      action = "entry-retry";
      label = "Réessayer";
    }
    if (id === "providers")
      return '<footer class="entry-footer"><button class="text-button" data-action="entry-back">Retour</button></footer>';
    if (id === "ready") {
      action = "entry-finish";
      label = "Ouvrir mon espace";
    }
    return `<footer class="entry-footer"><button class="primary" ${form ? 'form="' + form + '"' : 'data-action="' + action + '"'} ${busy ? 'disabled aria-busy="true"' : ""}>${busy ? '<i class="access-spinner"></i>' : ""}${label}</button>${!["ready", "chatgpt-wait"].includes(id) ? '<button class="text-button" data-action="entry-back">Retour</button>' : id === "ready" ? '<button class="text-button" data-action="entry-review">Revoir mes choix</button>' : '<button class="text-button" data-action="entry-cancel">Annuler</button>'}</footer>`;
  }
  function feedback(text) {
    const old = document.querySelector("#sheet .local-feedback");
    if (old) {
      old.textContent = text;
      return;
    }
    const p = document.createElement("p");
    p.className = "local-feedback";
    p.setAttribute("role", "alert");
    p.textContent = text;
    document.querySelector("#sheet .sheet-body")?.prepend(p);
  }
  function handle(action, b) {
    if (action === "auth") {
      beginProvider(b.dataset.provider, "centre");
      return true;
    }
    if (!action.startsWith("entry-")) return false;
    const id = b.dataset.id;
    switch (action) {
      case "entry-login":
        store.origin = "setup";
        save();
        go("login");
        break;
      case "entry-register":
        store.origin = "setup";
        save();
        go("register");
        break;
      case "entry-explore":
        go("conversation");
        break;
      case "entry-account-change":
        store.origin = "centre";
        save();
        go("login");
        break;
      case "entry-provider":
        beginProvider(id, "setup");
        break;
      case "entry-provider-manage":
        beginProvider(id, "centre");
        break;
      case "entry-authorize":
        go("chatgpt-wait");
        break;
      case "entry-authorized":
        store.provider = "chatgpt";
        connected();
        break;
      case "entry-expire":
        go("chatgpt-expired");
        break;
      case "entry-retry":
        go(
          view() === "chatgpt-expired"
            ? "chatgpt-connect"
            : view() === "api-key"
              ? "api-key?provider=" + store.provider
              : view(),
        );
        break;
      case "entry-failure":
        go(
          view() +
            "?" +
            (view() === "api-key" ? "provider=" + store.provider + "&" : "") +
            "state=error",
        );
        break;
      case "entry-eye": {
        const input = b.parentElement.querySelector("input");
        input.type = input.type === "password" ? "text" : "password";
        b.setAttribute("aria-pressed", String(input.type === "text"));
        b.setAttribute(
          "aria-label",
          input.type === "text"
            ? "Masquer la valeur de démo"
            : "Afficher la valeur de démo",
        );
        break;
      }
      case "entry-server":
        sheet(
          "Serveur du compte",
          '<div class="server-status">' +
            icon("server", 20) +
            'mcps.natio.re</div><p class="demo-safety">Serveur illustratif, aucun compte contacté.</p>',
          "account-server",
        );
        break;
      case "entry-model":
        store.model = id;
        save();
        render();
        break;
      case "entry-persona":
        store.persona = id;
        save();
        render();
        break;
      case "entry-next":
        if (view() === "setup-model") {
          state.defaultModel = store.model;
          persist();
          go("setup-persona");
        } else if (view() === "setup-persona") {
          studio.setDefaultPersona(store.persona);
          go("ready");
        }
        break;
      case "entry-review":
        go("providers");
        break;
      case "entry-finish":
        go("home");
        break;
      case "entry-centre-tab":
        centreTab = b.dataset.value;
        go("connections?tab=" + centreTab);
        break;
      case "entry-mcp-auth":
        mcpAuth = b.dataset.value;
        b.parentElement
          .querySelectorAll("button")
          .forEach((e) => e.setAttribute("aria-checked", String(e === b)));
        document.querySelector("#entry-mcp-extra").innerHTML =
          mcpAuth === "env"
            ? ctx.formField("env", "Nom de variable", "NORA_MCP_TOKEN")
            : mcpAuth === "oauth"
              ? '<p class="demo-safety">Consentement OAuth simulé après validation.</p>'
              : "";
        break;
      case "entry-new-mcp":
        mcpForm();
        break;
      case "entry-mcp-detail":
        mcpDetail(id);
        break;
      case "entry-mcp-consent":
        store.mcps.find((m) => m.id === id).status = "connected";
        save();
        mcpDetail(id);
        break;
      case "entry-mcp-test":
        if (store.mcps.find((m) => m.id === id).status === "awaiting") {
          mcpConsent(id);
          break;
        }
        store.mcps.find((m) => m.id === id).status = "connected";
        save();
        mcpDetail(id);
        break;
      case "entry-cancel":
        store.origin === "centre"
          ? ((centreTab = "providers"), go("connections"))
          : go("providers");
        break;
      case "entry-back":
        if (view() === "login" || view() === "register") go("welcome");
        else if (view() === "setup-persona") go("setup-model");
        else if (view() === "setup-model") go("providers");
        else go(store.origin === "centre" ? "connections" : "providers");
        break;
    }
    return true;
  }
  document.addEventListener("submit", (event) => {
    const f = event.target;
    if (!f.id.startsWith("entry-")) return;
    event.preventDefault();
    if (busy) return;
    if (f.id === "entry-mcp-form") {
      const d = new FormData(f);
      let u;
      try {
        u = new URL(String(d.get("url")));
      } catch {
        feedback("Entre une URL HTTPS valide.");
        return;
      }
      if (u.protocol !== "https:" || u.username || u.password) {
        feedback("Une URL HTTPS sans identifiants est attendue.");
        return;
      }
      if (
        mcpAuth === "env" &&
        !/^[A-Z_][A-Z0-9_]*$/.test(String(d.get("env")))
      ) {
        feedback("Indique le nom de variable, pas sa valeur.");
        return;
      }
      store.mcps.push({
        id: crypto.randomUUID(),
        name: String(d.get("name")),
        url: u.toString(),
        auth: mcpAuth,
        env: mcpAuth === "env" ? String(d.get("env")) : "",
        scope: "global",
        status: mcpAuth === "oauth" ? "awaiting" : "connected",
        tools: ["Outil de démonstration"],
      });
      save();
      centreTab = "mcp";
      close();
      go("connections");
      if (mcpAuth === "oauth") mcpConsent(store.mcps.at(-1).id);
      else toast("MCP ajouté à la démo.");
      return;
    }
    const input = f.querySelector('[name="demo-pass"],[name="demo-key"]'),
      email = f.querySelector('[name="demo-email"]');
    if (email) draftEmail = email.value;
    if (input) input.value = "";
    const failed = params().get("state");
    const origin = view();
    busy = true;
    const ticket = ++generation;
    render();
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (ticket !== generation || view() !== origin) return;
      busy = false;
      if (failed === "error" || failed === "network") {
        go(
          origin +
            "?" +
            (origin === "api-key" ? "provider=" + store.provider + "&" : "") +
            "state=" +
            failed,
        );
        render();
        return;
      }
      if (origin === "api-key") {
        store.provider = params().get("provider") || store.provider;
        connected();
      } else {
        store.account = true;
        save();
        draftEmail = "demo@example.test";
        if (store.origin === "centre") {
          centreTab = "account";
          go("connections");
        } else go("providers");
      }
    }, 450);
  });
  window.addEventListener("hashchange", () => {
    if (busy) {
      clearTimeout(timer);
      generation++;
      busy = false;
    }
  });
  return {
    openInitial: () => {
      const p = params();
      if (p.get("panel") === "mcp-consent") mcpConsent("projects");
      if (p.get("panel") === "new-mcp") mcpForm();
    },
    isEntry: (id) => entries.includes(id),
    render: (id) =>
      ({
        welcome,
        login: () => login(false),
        register: () => login(true),
        providers,
        "chatgpt-connect": () => chatgpt("chatgpt-connect"),
        "chatgpt-wait": () => chatgpt("chatgpt-wait"),
        "chatgpt-expired": () => chatgpt("chatgpt-expired"),
        "api-key": api,
        "setup-model": setupModel,
        "setup-persona": setupPersona,
        ready,
        connections: centre,
      })[id]?.() || null,
    footer,
    handle,
    providerState: (id) => !!store.providers[id],
    init: () => {
      const p = params();
      if (view() === "api-key" && p.get("provider"))
        store.provider = p.get("provider");
      if (view() === "connections" && p.get("tab")) centreTab = p.get("tab");
    },
  };
}
