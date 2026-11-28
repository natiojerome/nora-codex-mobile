// Screen catalogue and shared presentation. All records are local composition data.
export const catalogue = {
  conversation: ["Conversation", "Nora mobile", "chat"],
  today: ["Aujourd’hui", "Ton espace personnel", "chat"],
  projects: ["Projets", "Ce que l’on fait avancer", "folder"],
  project: ["Nora mobile", "Projet · En cours", "folder"],
  conversations: ["Conversations", "Tes échanges avec Nora", "chat"],
  agents: ["Agents", "Nora coordonne son équipe", "team"],
  skills: ["Skills", "Les savoir-faire de Nora", "file"],
  prompts: ["Prompts", "Tes raccourcis de conversation", "spark"],
  personality: ["Personnalité Nora", "Une assistante à ton image", "spark"],
  providers: ["Fournisseurs et modèles", "Choix par défaut", "cpu"],
  mcps: ["Connexions MCP", "Données et outils externes", "link"],
  tasks: ["Tâches récurrentes", "Les rendez-vous de Nora", "calendar"],
  flows: ["Flows", "Quand un événement arrive", "arrow"],
  queue: ["File des runs", "Priorités et capacité", "cpu"],
  memory: ["Mémoire", "Ce que Nora retient", "memory"],
  files: ["Fichiers", "Nora mobile · Workspace", "folder"],
  settings: ["Réglages", "Ton compte et ton appareil", "sliders"],
  login: ["Connexion", "Retrouve ton espace Nora", "account"],
  signup: ["Créer un compte", "Ton espace personnel", "team"],
  onboarding: ["Ton fournisseur", "Prêt à parler avec Nora", "cpu"],
};
const searchable = new Set([
  "projects",
  "conversations",
  "agents",
  "skills",
  "prompts",
  "providers",
  "mcps",
  "tasks",
  "flows",
  "memory",
  "files",
]);
const filters = {
  projects: ["Tous", "En cours", "À relire"],
  conversations: ["Tous", "Nora mobile", "Personnel"],
  skills: ["Tous", "Actifs", "Disponibles"],
  providers: ["Tous", "Gratuits", "Outils", "Rapides"],
  tasks: ["Tous", "Actives", "En pause"],
};
const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function screenTools(key, query, filter) {
  if (!searchable.has(key)) return "";
  return (
    '<div class="screen-tools"><label class="search"><span aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg></span><input id="view-search" type="search" value="' +
    escape(query) +
    '" placeholder="Rechercher…" aria-label="Rechercher"></label>' +
    (filters[key]
      ? '<div class="filters" aria-label="Filtres">' +
        filters[key]
          .map(
            (name) =>
              '<button aria-pressed="' +
              (name === filter) +
              '" data-action="filter-' +
              name +
              '">' +
              name +
              "</button>",
          )
          .join("") +
        "</div>"
      : "") +
    "</div>"
  );
}
export function screenBody(
  key,
  { icon, avatar, esc, names, prompts, query, filter },
) {
  const match = (text) =>
    text.toLocaleLowerCase("fr").includes(query.toLocaleLowerCase("fr"));
  const tag = (text) => '<span class="tag">' + esc(text) + "</span>";
  const row = (title, sub, action = "inspect-row", ico = "file", extra = "") =>
    '<button class="list-row" data-action="' +
    action +
    '" data-title="' +
    esc(title) +
    '"><span class="row-symbol">' +
    icon(ico) +
    '</span><span class="row-copy"><strong>' +
    esc(title) +
    "</strong><small>" +
    esc(sub) +
    "</small></span>" +
    extra +
    icon("arrow", 16) +
    "</button>";
  const list = (rows) =>
    '<section class="surface list">' +
    (rows.length
      ? rows.join("")
      : '<p class="empty">Aucun résultat. Essaie un autre filtre.</p>') +
    "</section>";
  const heading = (t, sub = "") =>
    '<div class="section-title"><h2>' +
    t +
    "</h2>" +
    (sub ? "<span>" + sub + "</span>" : "") +
    "</div>";
  const add = (label) =>
    '<button class="fab" data-action="create" aria-label="' +
    label +
    '">' +
    icon("plus", 22) +
    "</button>";
  const toggle = (name, on = true) =>
    '<button class="switch" aria-pressed="' +
    on +
    '" data-action="toggle-' +
    name +
    '">' +
    (on ? "Actif" : "En pause") +
    "</button>";
  const note = (text) => '<p class="hint">' + text + "</p>";
  switch (key) {
    case "today":
      return (
        '<section class="welcome"><div>' +
        avatar() +
        '<div><h2>Bonjour Jérôme.</h2><p>On fait avancer quoi ?</p></div></div><button class="primary" data-action="go-conversation">' +
        icon("mic") +
        "Parler à Nora</button></section>" +
        heading("À reprendre", "2 projets") +
        list([
          row(
            "Nora mobile",
            "Prochaine version · À relire",
            "go-project",
            "folder",
            tag("À toi"),
          ),
          row("Site Natio", "Contenus · En cours", "go-project", "folder"),
        ]) +
        heading("Ton prochain rendez-vous") +
        '<section class="surface appointment"><span class="time-block">09:00<small>Lun. 30 nov.</small></span><div><strong>Point de la semaine</strong><p>Préparer les priorités avec Nora.</p></div></section>' +
        heading("En coulisses") +
        list([
          row("Les runs", "Aucun run en cours", "go-queue", "cpu"),
          row(
            "Les tâches récurrentes",
            "Revoir ton planning",
            "go-tasks",
            "retry",
          ),
        ])
      );
    case "projects":
      return (
        list(
          [
            ["Nora mobile", "En cours", "3 prochaines actions"],
            ["Site Natio", "À relire", "Contenus à valider"],
            ["Organisation", "En cours", "Préparer la semaine"],
          ]
            .filter(([t, s]) => match(t) && (filter === "Tous" || filter === s))
            .map(([t, s, d]) => row(t, d, "go-project", "folder", tag(s))),
        ) + add("Nouveau projet")
      );
    case "project":
      return (
        '<section class="project-summary"><span class="project-mark">' +
        icon("folder", 30) +
        '</span><div><h2>Nora mobile</h2><p>Une assistante pour piloter tes projets, partout.</p></div></section><section class="surface project-next"><span class="tag">Prochaine action</span><h3>Valider l’accueil et le composeur</h3><p>Relire les vues sur petit écran.</p><button class="primary" data-action="go-conversation">Reprendre avec Nora</button></section>' +
        heading("Dans ce projet") +
        list([
          row(
            "Prochaine version",
            "Dernier échange · Aujourd’hui",
            "go-conversation",
            "chat",
          ),
          row(
            "Les fichiers",
            "Specs, design et livrables",
            "go-files",
            "folder",
          ),
          row(
            "Les skills",
            "Savoir-faire utilisés dans ce projet",
            "go-skills",
            "file",
          ),
          row(
            "Mémoire du projet",
            "Décisions et préférences",
            "go-memory",
            "file",
          ),
        ]) +
        heading("Suivi") +
        '<section class="surface progress-summary"><strong>1 / 3 étapes</strong><div class="progress-track"><span></span></div><p>Les conversations sont vérifiées. L’accueil attend ton retour.</p></section>'
      );
    case "conversations":
      return (
        heading("Aujourd’hui") +
        list(
          [
            ["Prochaine version", "Nora mobile · 10:13"],
            ["Les priorités de la semaine", "Personnel · 09:20"],
          ]
            .filter(
              ([t, s]) =>
                match(t + s) && (filter === "Tous" || s.includes(filter)),
            )
            .map(([t, s]) => row(t, s, "go-conversation", "chat")),
        ) +
        heading("Hier") +
        list([
          row(
            "Structure des projets",
            "Nora mobile · 18:42",
            "go-conversation",
            "chat",
          ),
        ]) +
        add("Nouvelle conversation")
      );
    case "agents":
      return (
        '<section class="coordinator">' +
        avatar() +
        '<div><strong>Nora</strong><p>Ton interlocutrice. Elle coordonne le reste.</p></div></section><div class="agent-grid">' +
        names
          .slice(1)
          .filter(([, name]) => match(name))
          .map(
            ([id, name]) =>
              '<button class="agent-tile" data-action="inspect-agent" data-title="' +
              name +
              '" data-description="Spécialité à définir. Nora pourra déléguer à cet agent selon les besoins du projet.">' +
              avatar(id) +
              "<strong>" +
              name +
              "</strong><small>Spécialité à définir</small></button>",
          )
          .join("") +
        "</div>"
      );
    case "skills":
      return (
        list(
          [
            [
              "Relire une interface",
              "Projet · Design et accessibilité",
              "Actifs",
            ],
            [
              "Préparer un point projet",
              "Global · Avancement et priorités",
              "Actifs",
            ],
            [
              "Documenter une décision",
              "Global · Markdown portable",
              "Disponibles",
            ],
          ]
            .filter(
              ([t, d, state]) =>
                match(t + d) && (filter === "Tous" || filter === state),
            )
            .map(([t, d, state]) =>
              row(t, d, "inspect-skill", "file", tag(state)),
            ),
        ) +
        note("Fichiers SKILL.md locaux, utilisables par d’autres harness.") +
        add("Ajouter un skill")
      );
    case "prompts":
      return (
        note(
          "Un toucher insère le prompt dans ton brouillon. Tu gardes la main sur l’envoi.",
        ) +
        '<section class="surface prompt-list">' +
        prompts
          .filter(([t, d]) => match(t + d))
          .map(
            ([t, d]) =>
              '<button data-action="insert-' +
              prompts.findIndex(([name]) => name === t) +
              '"><strong>' +
              esc(t) +
              "</strong><small>" +
              esc(d) +
              '</small><span class="tag">Tous les projets</span></button>',
          )
          .join("") +
        "</section>" +
        add("Nouveau prompt")
      );
    case "personality":
      return (
        '<section class="personality-hero">' +
        avatar() +
        "<div><h2>Nora</h2><p>Calme. Directe. Un brin d’esprit.</p></div></section>" +
        heading("Ta personnalité actuelle") +
        '<section class="surface prose"><h3>Une alliée au quotidien</h3><p>Elle anticipe les prochaines étapes, donne des réponses claires et te sollicite quand une décision compte.</p><div class="trait-list">' +
        ["Concise", "Proactive", "Fiable"].map(tag).join("") +
        "</div></section>" +
        heading("À ajuster") +
        list([
          row(
            "Ton et style",
            "Calme · Tutoiement",
            "inspect-personality",
            "pen",
          ),
          row(
            "Prompt de personnalité",
            "Instructions communes aux projets",
            "inspect-prompt",
            "file",
          ),
          row(
            "Autonomie",
            "Demander pour les actions sensibles",
            "inspect-autonomy",
            "sliders",
          ),
        ])
      );
    case "providers": {
      const models = [
        ["Équilibré", "Codex · Outils · Polyvalent", "Outils"],
        ["Compact", "Fournisseur local · Rapide · Gratuit", "Gratuits"],
        ["Approfondi", "Codex · Outils · Analyse longue", "Outils"],
      ];
      return (
        '<section class="surface default-model"><div><small>Par défaut</small><strong>Équilibré</strong></div><button data-action="inspect-default" data-title="Modèle par défaut" data-description="Ce réglage sera appliqué aux nouvelles conversations. Les fils existants gardent leur propre modèle.">Modifier</button></section>' +
        heading("Modèles", "Par usage") +
        list(
          models
            .filter(
              ([t, d, f]) =>
                match(t + d) &&
                (filter === "Tous" ||
                  f === filter ||
                  (filter === "Rapides" && t === "Compact")),
            )
            .map(([t, d]) => row(t, d, "models", "cpu")),
        ) +
        heading("Fournisseurs") +
        list([
          row(
            "Compte ChatGPT / Codex",
            "Authentification de Codex CLI",
            "inspect-provider",
            "cpu",
          ),
          row(
            "Ajouter un fournisseur",
            "API compatible ou serveur local",
            "go-onboarding",
            "attach",
          ),
        ]) +
        note("Le choix du composeur s’applique à son fil uniquement.")
      );
    }
    case "mcps":
      return (
        heading("Tes connexions") +
        list(
          [
            ["Mémoire et conversations", "Serveur personnel · OAuth"],
            ["GitHub", "Projets et dépôts · OAuth"],
            ["Pare-feu local", "Serveur Ubuntu · Autorisations locales"],
            ["Reverse proxy", "Routes Caddy · Autorisations locales"],
          ]
            .filter(([t, d]) => match(t + d))
            .map(([t, d]) => row(t, d, "inspect-mcp", "sliders")),
        ) +
        heading("Ajouter une connexion") +
        '<section class="surface prose"><h3>Un serveur MCP standard</h3><p>URL HTTPS ou commande locale. Les droits restent configurables par projet.</p><button class="primary" data-action="inspect-connect" data-title="Connecter un MCP">Connecter un serveur</button></section>'
      );
    case "tasks":
      return (
        list(
          [
            ["Point de la semaine", "Lundi · 09:00 · UTC", true],
            [
              "Vérification des sauvegardes",
              "Chaque nuit · 02:00 · UTC",
              false,
            ],
          ]
            .filter(
              ([t, d, on]) =>
                match(t + d) &&
                (filter === "Tous" || filter === (on ? "Actives" : "En pause")),
            )
            .map(
              ([t, d, on]) =>
                '<div class="routine-row"><div><strong>' +
                t +
                "</strong><small>" +
                d +
                '</small><span class="tag">' +
                (on ? "Avec Nora" : "Sans LLM") +
                "</span></div>" +
                toggle(t, on) +
                "</div>",
            ),
        ) + add("Nouvelle tâche récurrente")
      );
    case "flows":
      return (
        '<div class="flow-list">' +
        [
          ["Un livrable est prêt", "Nora demande une validation", "file"],
          ["Un commit arrive", "Lancer les vérifications", "folder"],
          ["Une tâche échoue", "Réessayer puis prévenir Nora", "retry"],
        ]
          .filter(([t, d]) => match(t + d))
          .map(
            ([t, d, ico]) =>
              '<section class="surface flow"><div class="flow-trigger">' +
              icon(ico) +
              "<strong>" +
              t +
              '</strong></div><div class="flow-connector"></div><div class="flow-outcome">' +
              icon("arrow") +
              "<span>" +
              d +
              "</span></div></section>",
          )
          .join("") +
        "</div>" +
        add("Nouveau flow")
      );
    case "queue":
      return (
        '<section class="surface capacity"><div><h2>Capacité</h2><span class="tag">0 / 2 runs actifs</span></div><p>Nora répartit le travail selon le modèle, le coût et les disponibilités.</p></section>' +
        heading("À venir") +
        list([
          row(
            "Préparer le point projet",
            "En attente · Priorité normale",
            "inspect-run",
            "cpu",
          ),
          row(
            "Relire les livrables",
            "En attente · Reprise automatique",
            "inspect-run",
            "retry",
          ),
        ]) +
        heading("Limites et reprises") +
        list([
          row(
            "Parallélisme",
            "2 runs · 1 par conversation",
            "inspect-capacity",
            "sliders",
          ),
          row(
            "Réessais",
            "Attente progressive · 3 essais",
            "inspect-retry",
            "retry",
          ),
        ])
      );
    case "memory":
      return (
        list(
          [
            ["Préférence", "Réponses concises et actions concrètes"],
            ["Décision", "Les avatars ont un fond transparent"],
            ["Projet", "Les specs restent en Markdown portable"],
          ]
            .filter(([t, d]) => match(t + d))
            .map(([t, d]) => row(t, d, "inspect-memory", "file")),
        ) +
        note(
          "Chaque souvenir pourra être corrigé ou oublié. Les secrets restent hors de la mémoire.",
        ) +
        add("Ajouter un souvenir")
      );
    case "files":
      return (
        '<div class="file-path">' +
        icon("folder", 14) +
        " Nora mobile <span>/</span> workspace</div>" +
        list(
          [
            ["docs", "Dossier · Specs et décisions"],
            ["design", "Dossier · Identité et écrans"],
            ["AGENTS.md", "Markdown · Conventions du projet"],
            ["README.md", "Markdown · Installation"],
          ]
            .filter(([t, d]) => match(t + d))
            .map(([t, d]) =>
              row(
                t,
                d,
                "inspect-file",
                d.startsWith("Dossier") ? "folder" : "file",
              ),
            ),
        ) +
        add("Ajouter un fichier")
      );
    case "settings":
      return (
        '<section class="account-card"><span class="user-initial">J</span><div><strong>Jérôme</strong><p>Espace personnel</p></div></section>' +
        heading("Application") +
        list([
          row("Voix", "Microphone, transcription et lecture", "voice", "mic"),
          row(
            "Notifications",
            "Décisions et fin de tâche",
            "inspect-notifications",
            "sliders",
          ),
          row(
            "Affichage",
            "Clair · Densité compacte",
            "inspect-display",
            "sliders",
          ),
        ]) +
        heading("Compte et services") +
        list([
          row(
            "Fournisseurs et modèles",
            "Réglages par défaut",
            "go-providers",
            "cpu",
          ),
          row("Connexions MCP", "Outils et données", "go-mcps", "sliders"),
          row(
            "Connexion au compte",
            "Serveur MCP personnel",
            "go-login",
            "team",
          ),
        ])
      );
    case "login":
    case "signup":
      return (
        '<section class="auth-intro">' +
        avatar() +
        "<h2>" +
        (key === "login"
          ? "Heureuse de te retrouver."
          : "Fais une place à Nora.") +
        '</h2><p>Un compte pour tes projets et tes conversations.</p></section><form id="account" class="surface auth-form"><label class="field"><span>Serveur de compte</span><input type="url" placeholder="https://mcps.natio.re" aria-label="Serveur de compte"></label><label class="field"><span>Adresse e-mail</span><input type="email" placeholder="toi@exemple.fr" autocomplete="email" aria-label="Adresse e-mail" required></label><label class="field"><span>Mot de passe</span><input type="password" placeholder="Mot de passe" aria-label="Mot de passe" disabled></label><button class="primary">' +
        (key === "login" ? "Me connecter à Nora" : "Créer mon compte") +
        '</button><p class="hint">Le compte est géré par ton serveur MCP.</p></form><button class="text-link" data-action="go-' +
        (key === "login" ? "signup" : "login") +
        '">' +
        (key === "login" ? "Créer un compte" : "J’ai déjà un compte") +
        '</button><button class="text-link" data-action="go-onboarding">Voir le choix du fournisseur</button>'
      );
    case "onboarding":
      return (
        '<section class="onboarding-step"><span>Compte</span><span class="selected">Fournisseur</span><span>Prêt</span></section><section class="surface prose"><h2>Avec quel moteur ?</h2><p>Tu pourras en ajouter et changer plus tard.</p></section>' +
        list([
          row(
            "ChatGPT / Codex",
            "Utiliser ton compte Codex CLI",
            "inspect-auth",
            "cpu",
          ),
          row(
            "Autre fournisseur",
            "API compatible, clé côté serveur",
            "inspect-auth",
            "cpu",
          ),
          row(
            "Modèle local",
            "Serveur compatible sur ton réseau",
            "inspect-auth",
            "cpu",
          ),
        ]) +
        note(
          "La connexion au fournisseur se fera sans exposer de clé dans la conversation.",
        )
      );
    default:
      return "";
  }
}
