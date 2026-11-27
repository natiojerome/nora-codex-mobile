import { readFile } from "node:fs/promises";
import {
  esc,
  icon,
  badge,
  button,
  callout,
  backup,
  scene,
  portrait,
  card,
  segment,
  row,
  toggle,
  field,
  checkbox,
  heading,
  doc,
  bubble,
  timeline,
  wave,
  composer,
  nav,
  footer,
  shell,
  brand,
  instruments,
} from "./components.mjs";
const P = {};
const p = (id, html, options = {}) => (P[id] = { html, ...options });
const title = heading;
const note = callout;
const act = (label, type = "primary", ico = "") => button(label, { type, ico });
const list = (items, ico = "file") =>
  items
    .map(([a, b, c, d]) => row(a, b, { ico, status: c ?? "", tone: d ?? "" }))
    .join("");
const code = (s) => `<pre class="code">${esc(s)}</pre>`;
const more = (label = "Paramètres avancés") =>
  row(label, "Facultatif · ouvrir pour modifier", { ico: "settings" });
const files = () =>
  list([
    ["cadrage.md", "Document de référence"],
    ["storyboard.png", "Deux directions à comparer"],
  ]);
const compare = () =>
  `<div class="asset-thumb"><div class="mini-doc"><strong>Piste A</strong><div class="miniheader">La station compacte</div><div class="miniline"></div><div class="miniline"></div><p>Un fil pour suivre les missions.</p><div class="minibutton">Voir la proposition</div></div><div class="mini-doc"><strong>Piste B</strong><div class="miniheader">Le Station claire</div><div class="miniline"></div><div class="miniline"></div><p>Une équipe, tes projets au centre.</p><div class="minibutton">Voir la proposition</div></div></div>`;
const routine = () =>
  card(
    `<h3>Ton point du matin</h3>${row("Tous les jours · 08:00", "Heure de La Réunion", { ico: "calendar", chev: false })}${row("Projets actifs", "Nora organise les agents et le modèle", { ico: "folder", chev: false })}${toggle("Routine active", true)}${more("Voir les détails")}`,
  );
const squad = () =>
  card(
    row("Recherche", "Lire et comparer les propositions", {
      avatar: "RE",
      status: "En cours",
    }) +
      row("Design", "Préparer les vues mobiles", {
        avatar: "DE",
        status: "En attente",
        tone: "warn",
      }),
  );
const steps = () =>
  timeline([
    ["Lire le document", "Vérifié"],
    ["Préparer la synthèse", "En cours", true],
    ["Vérifier le résultat", "À venir"],
  ]);
const sens = () =>
  toggle("Donnée sensible", false, {
    sub: "Si activée : accord requis avant conservation.",
  });

// 01 · Accès, accueil et orientation.
p(
  "01.1",
  portrait(true) +
    title("Bienvenue au QG.", "Retrouve Nora et tes projets.") +
    field("Adresse e-mail", "", {
      type: "email",
      help: "Exemple : jerome@example.com",
    }) +
    more("Utiliser mon serveur"),
  {
    header: "Bienvenue",
    buttons: [["Se connecter", "primary", "lock"]],
    noNav: true,
    textAlt: "Besoin d’aide ?",
  },
);
p(
  "01.2",
  title(
    "Préparons ton QG.",
    "Nora t’accompagne ; tu peux aussi régler les détails.",
  ) +
    row("Moteur à connecter", "Une connexion est nécessaire", {
      ico: "server",
      status: "À configurer",
      tone: "warn",
    }) +
    row("Heure de La Réunion", "Indian/Reunion · UTC+4", {
      ico: "globe",
      status: "Détectée",
    }) +
    row("Importer tes projets", "Facultatif, tu peux le faire plus tard", {
      ico: "download",
      status: "Plus tard",
      tone: "neutral",
    }),
  {
    header: "Premier démarrage",
    buttons: [["Préparer avec Nora", "primary", "mic"]],
    textAlt: "Configurer manuellement",
    noNav: true,
  },
);
p(
  "01.3",
  scene() +
    title("Bonjour Jérôme.", "Qu’est-ce qu’on fait avancer ?") +
    card(
      row("2 missions en cours", "Recherche et design", { ico: "cpu" }),
      "soft",
    ) +
    row("Le design attend ton avis", "Nora mobile", {
      ico: "image",
      status: "À regarder",
      tone: "warn",
    }),
  { home: true, voiceLabel: "Parler à Nora" },
);
p(
  "01.4",
  field("Rechercher", "nora mobile", { type: "search" }) +
    segment(["Tout", "Projets", "Messages", "Fichiers"]) +
    `<div class="sectionlabel">3 résultats</div>` +
    row("Nora mobile", "Projet · direction à choisir", { ico: "folder" }) +
    row("Direction visuelle", "Échange · aujourd’hui, 09:42", { ico: "book" }) +
    row("cadrage.md", "Document · Nora mobile", { ico: "file" }),
  { header: "Recherche", voiceLabel: "Demander à Nora" },
);
p(
  "01.5",
  segment(["Non lues", "Tout"]) +
    row("Ton avis attendu", "Direction visuelle · Nora mobile", {
      ico: "help",
      status: "Maintenant",
      tone: "warn",
    }) +
    row("Résultat prêt", "comparatif.md · Atlas", { ico: "file" }) +
    row("Reprise différée", "Quota fournisseur · demain", {
      ico: "clock",
      status: "En attente",
      tone: "warn",
    }) +
    act("Tout marquer comme lu", "text") +
    more("Préférences de notification"),
  { header: "Notifications", voiceLabel: "Me faire le point" },
);
p(
  "01.6",
  title("Tout le QG.") +
    list(
      [
        ["Mes tâches", "Échéances et décisions"],
        ["Échanges", "Voix et texte"],
        ["Équipe", "Agents et rôles"],
        ["Skills", "Procédures réutilisables"],
        ["Automatisations", "Routines et événements"],
        ["Fichiers et mémoire", "Documents et repères"],
        ["Modèles et connexions", "Fournisseurs, quotas, outils"],
        ["Réglages", "Tes préférences"],
      ],
      "menu",
    ),
  { header: "Menu du QG", voiceLabel: "Trouver avec Nora" },
);

// 02 · Pilotage des projets.
p(
  "02.1",
  field("Trouver un projet", "", { type: "search" }) +
    segment(["Actifs", "En attente", "Archives"]) +
    row("Nora mobile", "Prochaine action : choisir le design", {
      ico: "folder",
      status: "Ton avis",
      tone: "warn",
    }) +
    row("Projet Atlas", "Nora compare trois pistes", {
      ico: "folder",
      status: "En cours",
    }) +
    row("Quotidien", "Tes tâches et tes routines", { ico: "calendar" }) +
    act("Créer manuellement", "text"),
  {
    header: "Tes projets",
    active: "Projets",
    voiceLabel: "Décrire un nouveau projet",
  },
);
p(
  "02.2",
  backup() +
    field("Nom du projet", "Nora mobile") +
    field("Objectif", "Une assistante pratique sur téléphone", {
      type: "textarea",
    }) +
    field("Résultat attendu", "Parcours vocal clair et utilisable", {
      type: "textarea",
    }) +
    more("Dossier et options"),
  { header: "Créer un projet", manual: true, active: "Projets", noNav: true },
);
p(
  "02.3",
  title("Nora mobile", "L’assistante qui coordonne ton travail.") +
    segment(["Le cap", "Missions", "Fichiers"]) +
    card(
      `<div class="eyebrow">Prochaine étape</div><h3>Choisir la direction visuelle</h3>${badge("Ton avis attendu", "warn")}`,
    ) +
    row("Cadrer le projet", "Critère vérifié", {
      ico: "check",
      status: "Terminé",
    }) +
    row("Décliner les écrans", "Storyboard détaillé", {
      ico: "image",
      status: "En cours",
    }) +
    row("cadrage.md", "Document de référence", { ico: "file" }),
  {
    header: "Nora mobile",
    active: "Projets",
    voiceLabel: "Parler de ce projet",
  },
);
p(
  "02.4",
  title("Le cap du projet") +
    row("Cadrage du projet", "Critère : besoins relus et consignés", {
      ico: "check",
      status: "Vérifié",
    }) +
    row("Storyboard détaillé", "Critère : écrans et parcours complets", {
      ico: "image",
      status: "En cours",
    }) +
    row(
      "Premier usage sur téléphone",
      "Critère : vrai parcours micro et réponse",
      { ico: "phone", status: "À venir", tone: "neutral" },
    ) +
    more("Modifier un jalon"),
  {
    header: "Objectifs et jalons",
    active: "Projets",
    voiceLabel: "Ajuster le cap avec Nora",
  },
);
p(
  "02.5",
  badge("Information manquante", "warn") +
    title("Accès à confirmer", "Le projet attend une information précise.") +
    card(
      row("Ce qui manque", "Le serveur à utiliser pour le pilote", {
        ico: "server",
        chev: false,
      }) +
        row("Résolution", "Confirmer la cible avant toute installation", {
          ico: "check",
          chev: false,
        }) +
        row("Responsable", "Jérôme", { ico: "team", chev: false }),
    ) +
    note("Les missions indépendantes peuvent continuer.", "", "layers"),
  {
    header: "Un point bloque",
    active: "Projets",
    voiceLabel: "Répondre à Nora",
    textAlt: "Donner l’information par écrit",
  },
);
p(
  "02.6",
  toggle("Projet actif", true) +
    field("Nom du projet", "Nora mobile") +
    row("Modèle par défaut", "Choix automatique", { ico: "cpu" }) +
    row("Skills et droits", "Hérités du QG", { ico: "shield" }) +
    `<div class="sheet"><div class="handle"></div><h3>Archiver ce projet ?</h3><p>Il restera consultable et pourra être réactivé.</p><div class="actions">${act("Annuler", "")}${act("Archiver", "danger", "folder")}</div></div>`,
  { header: "Réglages du projet", active: "Projets", footer: "none" },
);

// 03 · Tâches, agenda, décisions.
p(
  "03.1",
  title("Ce qui compte aujourd’hui") +
    segment(["Aujourd’hui", "Plus tard", "Tout"]) +
    row("Choisir la direction visuelle", "Nora mobile · ton avis attendu", {
      ico: "help",
      status: "À décider",
      tone: "warn",
    }) +
    row("Préparer la synthèse", "Atlas · Nora s’en occupe", {
      ico: "file",
      status: "En cours",
    }) +
    row("Classer les documents", "Quotidien · terminé", {
      ico: "check",
      status: "Vérifié",
    }) +
    act("Ajouter par écrit", "text", "pen"),
  { header: "Mes tâches", voiceLabel: "Confier une tâche à Nora" },
);
p(
  "03.2",
  title("Ta journée", "Heure de La Réunion · Indian/Reunion") +
    `<div class="weekday">${["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d, i) => `<span class="${i === 3 ? "today" : ""}">${d}<b>${23 + i}</b></span>`).join("")}</div>` +
    row("08:00 · Point du matin", "Routine gérée par Nora", {
      ico: "calendar",
    }) +
    row("14:00 · Revue des écrans", "Nora mobile · 20 minutes", {
      ico: "calendar",
    }) +
    `<h3>Sans horaire</h3>` +
    row("Relire le comparatif", "Atlas · quand tu es disponible", {
      ico: "file",
    }),
  { header: "Agenda", voiceLabel: "Organiser ma journée" },
);
p(
  "03.3",
  backup() +
    field("Titre", "Préparer le comparatif") +
    field("Projet", "Nora mobile", { type: "select", optional: true }) +
    `<div class="twofields">${field("Échéance", "Demain", { type: "select" })}${field("Priorité", "Normale", { type: "select" })}</div>` +
    field("Résultat attendu", "Un document court avec les différences", {
      type: "textarea",
    }) +
    more("Attribution et dépendances"),
  { header: "Créer une tâche", manual: true, noNav: true },
);
p(
  "03.4",
  title("Préparer le comparatif") +
    badge("En cours") +
    row("Résultat attendu", "Une comparaison claire des deux directions", {
      ico: "check",
      chev: false,
    }) +
    row("Attribution", "Nora → agent Recherche", { ico: "team" }) +
    row("Dépend de", "Deux propositions disponibles", {
      ico: "link",
      status: "Vérifié",
    }) +
    row("comparatif.md", "Livrable en préparation", {
      ico: "file",
      status: "À venir",
      tone: "neutral",
    }) +
    more("Modifier par écrit"),
  { header: "Détail de la tâche", voiceLabel: "Préciser la demande" },
);
p(
  "03.5",
  title("À toi de décider", "Nora a préparé le contexte utile.") +
    segment(["À traiter", "Historique"]) +
    row("Direction du QG", "Nora mobile · deux propositions", {
      ico: "image",
      status: "Ton avis",
      tone: "warn",
    }) +
    row("Publier le prototype ?", "Atlas · périmètre prêt à relire", {
      ico: "shield",
      status: "Accord requis",
      tone: "warn",
    }) +
    note("Tu peux répondre en parlant ou toucher une option."),
  { header: "Tes décisions", voiceLabel: "Me présenter les décisions" },
);
p(
  "03.6",
  title("Publier le prototype ?") +
    row("Périmètre", "Cette version du prototype uniquement", {
      ico: "folder",
      chev: false,
    }) +
    row("Effet", "Rendre la version accessible aux testeurs", {
      ico: "globe",
      chev: false,
    }) +
    row("Coût prévu", "Aucune dépense supplémentaire", {
      ico: "budget",
      chev: false,
    }) +
    row("prototype-v1.png", "Version proposée à la revue", { ico: "image" }) +
    note("La publication attend ta décision.", "warn", "shield"),
  {
    header: "Ton accord",
    buttons: [
      ["Refuser", "", "close"],
      ["Confirmer", "primary", "check"],
    ],
    textAlt: "Demander une modification",
  },
);

// 04 · Conversations, clavier et continuité.
p(
  "04.1",
  field("Retrouver un échange", "", { type: "search" }) +
    `<div class="sectionlabel">Quotidien</div>` +
    row("Le point du jour", "Nora : une décision t’attend", { ico: "book" }) +
    row("Organisation de la semaine", "Dernier message · hier", {
      ico: "calendar",
    }) +
    `<div class="sectionlabel">Nora mobile</div>` +
    row("Direction visuelle", "Tu peux ouvrir les propositions", {
      ico: "image",
    }) +
    act("Nouvel échange écrit", "text", "plus"),
  { header: "Les échanges", voiceLabel: "Commencer à parler" },
);
p(
  "04.2",
  title(
    "Dans quel contexte ?",
    "Nora utilisera les repères du projet choisi.",
  ) +
    row("Quotidien", "Sans projet particulier", { ico: "calendar" }) +
    row("Nora mobile", "Projet en cours", {
      ico: "phone",
      status: "Sélectionné",
    }) +
    row("Atlas", "Recherche et comparaison", { ico: "folder" }) +
    more("Titre et modèle · facultatifs"),
  { header: "Nouvel échange", voiceLabel: "Parler dans ce contexte" },
);
p(
  "04.3",
  badge("Conversation écrite", "neutral") +
    bubble("Où en est le projet mobile ?", "Toi") +
    bubble("Le cadrage est prêt. Le design attend ton regard.") +
    row("Mission déléguée", "Recherche · comparatif en préparation", {
      ico: "team",
      status: "En cours",
    }) +
    row("cadrage.md", "Document vérifié", { ico: "file" }),
  {
    header: "Avec Nora",
    context: "Nora mobile",
    footer: "text",
    composer: "Écrire une précision…",
  },
);
p(
  "04.4",
  bubble("Prépare la revue du projet.", "Toi") +
    bubble("Je m’en occupe. Pour quelle échéance ?") +
    `<div class="actions">${act("Aujourd’hui", "soft")}${act("Demain", "soft")}</div>` +
    squad() +
    note("Une seule information manque ; le reste est déjà connu."),
  {
    header: "Nora travaille",
    context: "Nora mobile",
    voiceLabel: "Répondre à Nora",
    textAlt: "Répondre par écrit",
  },
);
p(
  "04.5",
  bubble("On garde le Station claire.", "Toi") +
    bubble("D’accord. Tu veux préciser le style des personnages ?") +
    badge("Clavier ouvert", "neutral"),
  {
    header: "Avec Nora",
    context: "Nora mobile",
    footer: "text",
    composer: "Des personnages plus adultes",
    keyboard: true,
    noNav: true,
  },
);
p(
  "04.6",
  field("Chercher dans l’échange", "direction", { type: "search" }) +
    row("Aujourd’hui · 10:08", "Station claire retenu", { ico: "check" }) +
    row("Hier · 19:11", "Deux propositions comparées", { ico: "image" }) +
    timeline([
      ["Échange original", "Conservé"],
      [
        "Branche · variante plus sobre",
        "Contexte repris sans écraser l’original",
      ],
    ]) +
    more("Renommer ou exporter"),
  {
    header: "Historique et reprise",
    buttons: [
      ["Reprendre", "primary", "play"],
      ["Créer une branche", "", "plus"],
    ],
    textAlt: "En parler à Nora",
  },
);

// 05 · Voix et exceptions audio.
p(
  "05.1",
  portrait() +
    title("On en parle ?", "Nora garde le contexte de ton projet.") +
    badge("Micro fermé", "neutral") +
    note(
      "Le micro s’active après ton geste et l’autorisation de ton téléphone.",
    ),
  {
    header: "Avec Nora",
    context: "Nora mobile",
    voiceLabel: "Parler à Nora",
    noNav: true,
  },
);
p(
  "05.2",
  `<div class="center">${title("Je t’écoute.")}${portrait()}${badge("Micro actif")}${wave()}</div>` +
    bubble("Tous les jours à 8 h, fais-moi le point sur mes projets.", "Toi") +
    row("Nora organise", "Choix des agents et du modèle automatique", {
      ico: "cpu",
    }),
  {
    header: "Avec Nora",
    context: "Quotidien · aperçu",
    footer: "voice",
    noNav: true,
  },
);
p(
  "05.3",
  `<div class="center">${title("Nora te répond.")}${portrait(true)}${badge("Réponse en cours")}${wave()}</div>` +
    bubble(
      "Une décision t’attend sur le design. La recherche continue en parallèle.",
    ) +
    act("Interrompre la réponse", "", "stop"),
  {
    header: "Avec Nora",
    context: "Point du jour · aperçu",
    footer: "voice",
    noNav: true,
  },
);
p(
  "05.4",
  `<div class="center">${portrait(true)}${title("Micro coupé.")}${badge("Tu n’es pas enregistré", "neutral")}</div>` +
    bubble("Où en sont mes projets ?", "Toi") +
    note("La conversation et son contexte sont conservés."),
  {
    header: "Avec Nora",
    context: "Nora mobile",
    footer: "voice",
    muted: true,
    noNav: true,
  },
);
p(
  "05.5",
  title("La voix de Nora") +
    row("Voix 1", "Écouter un aperçu", { ico: "play", status: "Choisie" }) +
    row("Voix 2", "Écouter un aperçu", { ico: "play" }) +
    row("Voix 3", "Écouter un aperçu", { ico: "play" }) +
    toggle("Réponses à voix haute", true) +
    toggle("Transcription visible", true) +
    more("Moteur vocal et disponibilité"),
  {
    header: "Réglages de voix",
    voiceLabel: "Demander un réglage",
    noNav: true,
  },
);
p(
  "05.6",
  portrait(true) +
    title("Le micro est bloqué.") +
    note(
      "Autorise l’accès au micro dans les réglages du navigateur, puis réessaie.",
      "warn",
      "mic",
    ) +
    card(
      "<h3>Ton échange reste là.</h3><p>Tu peux continuer à écrire sans perdre le contexte.</p>",
    ),
  {
    header: "Accès au micro",
    buttons: [["Réessayer", "primary", "refresh"]],
    textAlt: "Continuer par écrit",
    noNav: true,
  },
);

// 06 · Agents, délégation et revue.
p(
  "06.1",
  scene() +
    title("L’équipe de Nora") +
    row("Nora", "Coordination et vérification", {
      avatar: "NO",
      status: "Disponible",
    }) +
    row("Recherche", "Analyse et documentation", {
      avatar: "RE",
      status: "En cours",
    }) +
    row("Design", "Création et parcours", {
      avatar: "DE",
      status: "Disponible",
    }) +
    act("Gérer les rôles manuellement", "text"),
  { header: "Équipe", voiceLabel: "Décrire la mission à Nora" },
);
p(
  "06.2",
  title("Recherche", "Rôle spécialisé · pas un interlocuteur à coordonner.") +
    row("Skills", "Analyser un document, préparer un bilan", { ico: "book" }) +
    row("Modèle", "Profil économique · choix adapté", { ico: "cpu" }) +
    row("Droits", "Lecture des documents du projet", { ico: "shield" }) +
    row("Mission actuelle", "Comparer les deux directions", {
      ico: "file",
      status: "En cours",
    }) +
    more("Modifier ce rôle"),
  { header: "Fiche de l’agent", voiceLabel: "Ajuster ce rôle avec Nora" },
);
p(
  "06.3",
  backup() +
    field("Nom du rôle", "Recherche") +
    field("Spécialité", "Analyse, veille et synthèse", { type: "textarea" }) +
    row("Skills sélectionnés", "Analyser un document · préparer un bilan", {
      ico: "book",
    }) +
    row("Modèle", "Choix automatique", { ico: "cpu" }) +
    row("Permissions", "Héritées du projet", { ico: "shield" }),
  { header: "Configurer un rôle", manual: true, noNav: true },
);
p(
  "06.4",
  title("Mission préparée", "À partir de ta demande vocale.") +
    bubble("Prépare le lancement du projet.", "Toi") +
    row("Résultat attendu", "Un plan court et les prochaines actions", {
      ico: "file",
      chev: false,
    }) +
    row("Nora délègue à Recherche", "Profil économique · contexte du projet", {
      ico: "team",
      status: "En cours",
    }) +
    row("Limites conservées", "Budget autorisé et périmètre du projet", {
      ico: "shield",
    }) +
    more("Modifier manuellement"),
  {
    header: "Mission confiée",
    voiceLabel: "Préciser la mission",
    textAlt: "Interrompre la mission",
  },
);
p(
  "06.5",
  title("Préparer le lancement") +
    badge("Nora attend les résultats", "warn") +
    timeline([
      ["Recherche · analyser les besoins", "Terminé et relu"],
      ["Design · préparer les propositions", "En cours", true],
      ["Nora · vérifier et te présenter", "En attente des livrables"],
    ]) +
    note("Les autres missions peuvent continuer pendant cette attente."),
  { header: "Travail délégué", voiceLabel: "Demander un point à Nora" },
);
p(
  "06.6",
  title("Revue du résultat") +
    row("Livrable présent", "comparatif.md", {
      ico: "check",
      status: "Vérifié",
    }) +
    row("Cohérent avec la demande", "Deux pistes comparées", {
      ico: "check",
      status: "Vérifié",
    }) +
    row("Un point à préciser", "Rendre les différences plus concrètes", {
      ico: "warning",
      status: "À corriger",
      tone: "warn",
    }) +
    note("Nora prépare une reprise dans le périmètre déjà autorisé."),
  {
    header: "Vérification",
    buttons: [
      ["Demander la reprise", "primary", "refresh"],
      ["Accepter", "", "check", true],
    ],
    textAlt: "Dicter une correction",
  },
);

// 07 · File, exécution et reprise.
p(
  "07.1",
  title("Ce qui avance") +
    badge("Exemple · 2 places sur 3") +
    segment(["Actifs", "En file", "Terminés"]) +
    row("Comparatif des directions", "Recherche · analyse en cours", {
      ico: "file",
      status: "En cours",
    }) +
    row("Storyboard mobile", "Design · préparation en cours", {
      ico: "image",
      status: "En cours",
    }) +
    row("Bilan du matin", "Attend le retour du quota", {
      ico: "clock",
      status: "Quota",
      tone: "warn",
    }),
  { header: "Activité", active: "Activité", voiceLabel: "Me faire le point" },
);
p(
  "07.2",
  backup() +
    field("Runs actifs au total", "3", {
      type: "number",
      help: "Valeur d’exemple, à ajuster aux limites réelles.",
    }) +
    `<div class="twofields">${field("Fournisseur A", "2", { type: "number" })}${field("Fournisseur B", "1", { type: "number" })}</div>` +
    toggle("Garder de la place pour discuter", true) +
    toggle("Équité entre projets", true) +
    note(
      "Sous-agents compris. Attendre un quota ne réserve pas une place active.",
    ),
  { header: "Capacité et priorités", manual: true, noNav: true },
);
p(
  "07.3",
  title("Comparatif des directions") +
    badge("Tentative 2 · exemple", "neutral") +
    steps() +
    row("Modèle utilisé", "Profil économique", { ico: "cpu" }) +
    row("Contexte", "Nora mobile · lecture seule", { ico: "shield" }),
  {
    header: "Détail du run",
    active: "Activité",
    buttons: [
      ["Interrompre", "", "pause"],
      ["Annuler", "", "close"],
    ],
    textAlt: "Demander une explication",
  },
);
p(
  "07.4",
  title("Ce que l’agent a fait") +
    segment(["Journal", "Outils", "Fichiers"]) +
    row("10:18 · lire un fichier", "mission.txt · lecture réussie", {
      ico: "terminal",
      status: "Réussi",
    }) +
    code(
      "Outil : lecture de fichier\nEntrée : mission.txt\nSortie : statut et code d’essai\nDonnées sensibles : masquées",
    ) +
    row("10:19 · préparer le résultat", "comparatif.md", { ico: "file" }) +
    more("Tokens, durée et coût"),
  {
    header: "Outils et journal",
    active: "Activité",
    voiceLabel: "Expliquer ce journal",
  },
);
p(
  "07.5",
  title("Le résultat est prêt.") +
    badge("Relecture de Nora en cours", "warn") +
    doc(
      "comparatif.md",
      "Deux directions, un choix",
      "Le Station claire permet de garder la voix et les actions rapides au premier plan.",
    ) +
    row("Coût API", "Simulation · 0,04 €", { ico: "budget", chev: false }),
  {
    header: "Résultat disponible",
    active: "Activité",
    buttons: [["Ouvrir le document", "primary", "file"]],
    textAlt: "Écouter le résumé",
  },
);
p(
  "07.6",
  title("Une pause, puis la reprise.") +
    badge("En attente de quota", "warn") +
    row("Progression conservée", "Étape : préparation du résumé", {
      ico: "file",
      chev: false,
    }) +
    row("Nouvelle tentative", "Après le délai du fournisseur", {
      ico: "clock",
      chev: false,
    }) +
    row("Repli autorisé", "Seulement dans le budget déjà prévu", {
      ico: "shield",
    }) +
    note(
      "Nora reprend automatiquement les opérations sûres. Elle ne répète pas une action externe d’issue inconnue.",
    ),
  {
    header: "Reprise après coupure",
    active: "Activité",
    voiceLabel: "M’expliquer l’attente",
    textAlt: "Arrêter cette mission",
  },
);

// 08 · Skills standards et réutilisation.
p(
  "08.1",
  field("Trouver un skill", "", { type: "search" }) +
    segment(["Tous", "Personnel", "Projet"]) +
    row("Analyser un document", "SKILL.md · projet", { ico: "book" }) +
    row("Préparer un bilan", "SKILL.md · personnel", { ico: "book" }) +
    row("Vérifier une livraison", "SKILL.md · projet", { ico: "book" }) +
    act("Importer ou modifier manuellement", "text"),
  { header: "Skills", voiceLabel: "Décrire une procédure à Nora" },
);
p(
  "08.2",
  title("Préparer un bilan") +
    segment(["Instructions", "Ressources"]) +
    code(
      "---\nname: preparer-un-bilan\ndescription: Résumer les résultats et décisions.\n---",
    ) +
    timeline([
      ["Lire les résultats", "Utiliser les sources du projet"],
      ["Repérer les décisions", "Séparer faits et hypothèses"],
      ["Rédiger le bilan", "Court, vérifiable et sourcé"],
    ]),
  { header: "Lire le skill", voiceLabel: "Adapter ce skill avec Nora" },
);
p(
  "08.3",
  title("Importer un skill") +
    card(
      row("Choisir un dossier", "SKILL.md et ses ressources", {
        ico: "upload",
      }),
    ) +
    code("preparer-un-bilan/\n  SKILL.md\n  scripts/\n  references/") +
    row("Format standard", "Structure reconnue · exemple", {
      ico: "check",
      status: "Vérifié",
    }) +
    field("Portée", "Ce projet", { type: "select" }),
  {
    header: "Importer un skill",
    buttons: [["Importer", "primary", "upload"]],
    textAlt: "Décrire plutôt la procédure",
  },
);
p(
  "08.4",
  backup() +
    field("Nom standard", "preparer-un-bilan") +
    field(
      "Description",
      "Préparer un bilan à partir des résultats du projet.",
      { type: "textarea" },
    ) +
    code(
      "# Procédure\n1. Relire les sources.\n2. Distinguer faits et décisions.\n3. Fournir les références.",
    ) +
    act("Aperçu du SKILL.md", "text", "eye"),
  { header: "Éditer un skill", manual: true, noNav: true },
);
p(
  "08.5",
  title("Versions du skill") +
    row("v3 · version actuelle", "Nouvelle étape de vérification", {
      ico: "book",
      status: "À tester",
      tone: "warn",
    }) +
    row("v2 · version précédente", "Critères relus et testés", {
      ico: "book",
      status: "Testée",
    }) +
    `<div class="diffline">+ Vérifier les références du bilan.</div>` +
    note(
      "Restaurer une version garde l’historique. Une confirmation précédera le changement.",
    ),
  {
    header: "Versions et validation",
    voiceLabel: "Faire vérifier ce skill",
    textAlt: "Restaurer une version",
  },
);
p(
  "08.6",
  title("Où utiliser ce skill ?") +
    toggle("Skill disponible", true) +
    checkbox("Hériter de la règle du QG", true, true) +
    checkbox("Créer une exception pour ce projet", false, true) +
    `<h3>Rôles autorisés</h3>` +
    checkbox("Nora · coordination", true) +
    checkbox("Recherche · analyse", true) +
    checkbox("Design · création", false),
  { header: "Activation et portée", voiceLabel: "Ajuster l’usage du skill" },
);

// 09 · Routines et événements, la voix d’abord.
p(
  "09.1",
  title("Ce qui se fait tout seul.") +
    segment(["Récurrentes", "Événements"]) +
    card(
      '<h3>Bilan du matin</h3><p class="small">Chaque jour · 08:00 · La Réunion</p>' +
        toggle("Routine active", true),
    ) +
    card(
      '<h3>Nouveau document</h3><p class="small">Lire, résumer puis classer.</p>' +
        toggle("Déclencheur actif", true),
    ) +
    act("Saisie manuelle", "text"),
  { header: "Automatisations", voiceLabel: "Décrire une automatisation" },
);
p(
  "09.2",
  backup() +
    field("Nom", "Point du matin") +
    field("Résultat attendu", "Les projets, les blocages et mes décisions", {
      type: "textarea",
    }) +
    `<div class="twofields">${field("Récurrence", "Chaque jour", { type: "select" })}${field("Heure", "08:00", { type: "time" })}</div>` +
    row("Fuseau", "Indian/Reunion · UTC+4", { ico: "globe" }) +
    toggle("Me prévenir du résultat", true) +
    more("Projet, modèle et budget"),
  { header: "Créer une routine", manual: true, noNav: true },
);
p(
  "09.3",
  backup() +
    field("Source de l’événement", "Document ajouté", { type: "select" }) +
    field("Projet concerné", "Nora mobile", { type: "select" }) +
    field("Filtre de nom", "", {
      optional: true,
      help: "Laisser vide pour tous les documents.",
    }) +
    field("Workflow", "Lire, résumer et classer", { type: "select" }) +
    row("Éviter les doublons", "Identifiant d’événement et réconciliation", {
      ico: "shield",
    }),
  { header: "Déclencheur", manual: true, noNav: true },
);
p(
  "09.4",
  title(
    "Lire, résumer et classer",
    "Nora l’a préparé à partir de ta demande.",
  ) +
    toggle("Workflow actif", true) +
    timeline([
      ["Document ajouté", "Déclencheur du projet"],
      ["Lire le document", "Outil déterministe si adapté"],
      ["Résumer les points clés", "Agent Recherche · profil adapté"],
      ["Vérifier puis classer", "Résultat lié au projet"],
    ]) +
    more("Condition ou nouvelle étape"),
  {
    header: "Le workflow",
    voiceLabel: "Demander une modification",
    textAlt: "Modifier les étapes manuellement",
  },
);
p(
  "09.5",
  segment(["Historique", "Essai"]) +
    row("Aujourd’hui · 08:00", "Bilan prêt et vérifié", {
      ico: "check",
      status: "Réussie",
    }) +
    row("Hier · 08:00", "Fournisseur momentanément indisponible", {
      ico: "clock",
      status: "Reprise",
      tone: "warn",
    }) +
    `<div class="sheet"><div class="handle"></div><h3>Le bilan de ce matin</h3>${row("Entrée", "Projets actifs", { ico: "folder", chev: false })}${row("Résultat", "point-du-matin.md", { ico: "file" })}</div>`,
  {
    header: "Historique de la routine",
    buttons: [["Faire un essai", "primary", "play"]],
    textAlt: "Mettre la routine en pause",
  },
);
p(
  "09.6",
  backup() +
    segment(["Agent", "Script"]) +
    field("Rôle", "Recherche", { type: "select" }) +
    field("Skill", "Analyser un document", { type: "select" }) +
    field("Résultat attendu", "Une synthèse courte et sourcée", {
      type: "textarea",
    }) +
    row("Modèle", "Choix automatique", { ico: "cpu" }) +
    more("Conditions, reprises et budget"),
  { header: "Régler une étape", manual: true, noNav: true },
);

// 10 · Fournisseurs, modèles et plafonds.
p(
  "10.1",
  title("Le bon modèle pour la tâche.") +
    field("Fournisseur", "Tous", { type: "select" }) +
    row("Profil économique", "Tâches courtes, capacités à vérifier", {
      ico: "cpu",
      status: "À qualifier",
      tone: "warn",
    }) +
    row("Profil équilibré", "Travail courant et outils", {
      ico: "cpu",
      status: "À qualifier",
      tone: "warn",
    }) +
    row("Profil approfondi", "Revue et problèmes complexes", {
      ico: "cpu",
      status: "À qualifier",
      tone: "warn",
    }) +
    note(
      "Nora choisit selon les capacités et le budget, pas uniquement le prix.",
    ),
  { header: "Modèles", voiceLabel: "Expliquer le choix automatique" },
);
p(
  "10.2",
  title("Profil économique") +
    badge("Fournisseur A · exemple", "neutral") +
    row("Outils", "Compatibilité à tester", {
      ico: "terminal",
      status: "À qualifier",
      tone: "warn",
    }) +
    row("Contexte", "Capacité à renseigner", { ico: "book" }) +
    row("Tarif API", "Non renseigné", { ico: "budget" }) +
    row("Dernière vérification", "Aucune pour ce modèle de démonstration", {
      ico: "shield",
    }),
  {
    header: "Fiche du modèle",
    buttons: [["Tester la compatibilité", "primary", "check"]],
    textAlt: "Choisir manuellement pour une mission",
  },
);
p(
  "10.3",
  title("Choix automatique") +
    timeline([
      ["Vérifier les capacités", "Outils, contexte et format attendus"],
      ["Choisir un profil suffisant", "Coût, fiabilité et délai"],
      ["Vérifier le résultat", "Escalade bornée si nécessaire"],
    ]) +
    toggle("Repli payant autorisé", false, {
      sub: "Uniquement dans le budget déjà autorisé.",
    }) +
    row("Choix manuel", "Disponible pour une mission précise", {
      ico: "settings",
    }),
  { header: "Règles des modèles", voiceLabel: "Définir mes préférences" },
);
p(
  "10.4",
  badge("Simulation", "neutral") +
    title("Un budget qui reste borné.") +
    field("Plafond API mensuel", "30", {
      type: "number",
      help: "Montant d’exemple en euros.",
    }) +
    row("Consommé dans l’exemple", "12 € · coûts API uniquement", {
      ico: "budget",
      chev: false,
    }) +
    toggle("Arrêter au plafond", true) +
    toggle("Escalade payante", false, {
      sub: "À l’intérieur du budget, jamais au-delà.",
    }) +
    more("Limites par projet et par mission"),
  {
    header: "Budgets API",
    voiceLabel: "Demander un budget",
    textAlt: "Modifier les montants par écrit",
  },
);
p(
  "10.5",
  title("Quotas et disponibilité") +
    row("Abonnement Codex", "Données à récupérer auprès du compte", {
      ico: "cpu",
      status: "Non communiqué",
      tone: "neutral",
      chev: false,
    }) +
    row("Réinitialisation", "Non communiquée actuellement", {
      ico: "clock",
      chev: false,
    }) +
    row("Fournisseur gratuit", "Exemple de quota atteint", {
      ico: "server",
      status: "En attente",
      tone: "warn",
    }) +
    note("Les quotas d’abonnement et les coûts API sont suivis séparément."),
  { header: "Quotas abonnement", voiceLabel: "M’expliquer la disponibilité" },
);
p(
  "10.6",
  title(
    "Relier un fournisseur",
    "Nora prépare la connexion ; tu gardes la main sur l’accès.",
  ) +
    field("Nom", "Fournisseur A") +
    field("URL de l’API", "https://api.example.com/v1") +
    field("Authentification", "OAuth", { type: "select" }) +
    note(
      "Les secrets passent par la connexion protégée. Aucun secret dans le chat.",
      "",
      "lock",
    ) +
    more("Identifiants de modèles et capacités"),
  {
    header: "Ajouter un fournisseur",
    buttons: [["Connecter", "primary", "link"]],
    textAlt: "Décrire la connexion à Nora",
  },
);

// 11 · MCP et outils externes.
p(
  "11.1",
  title("Tes outils, au bon endroit.") +
    row("Mémoire", "Repères personnels et projets", {
      ico: "book",
      status: "Connecté",
    }) +
    row("Fichiers", "Documents et livrables", {
      ico: "folder",
      status: "Connecté",
    }) +
    row("Recherche", "Autorisation à renouveler", {
      ico: "search",
      status: "À reconnecter",
      tone: "warn",
    }) +
    act("Ajouter manuellement", "text"),
  { header: "Connexions", voiceLabel: "Demander une connexion" },
);
p(
  "11.2",
  backup() +
    field("Nom du MCP", "Documentation du projet") +
    field("Type", "HTTP sécurisé", { type: "select" }) +
    field("URL HTTPS", "https://mcp.example.com") +
    field("Authentification", "OAuth", { type: "select" }) +
    more("Commande locale et paramètres"),
  {
    header: "Ajouter un MCP",
    manual: true,
    noNav: true,
    buttons: [["Tester et connecter", "primary", "link"]],
  },
);
p(
  "11.3",
  portrait(true) +
    title("Une autorisation est nécessaire.") +
    card(
      "<h3>Documentation du projet</h3><p>Ouvre la page du fournisseur pour autoriser cette connexion.</p>",
    ) +
    note(
      "Au retour, Nora vérifiera la connexion. Revenir ici ne suffit pas à la déclarer réussie.",
      "",
      "shield",
    ),
  {
    header: "Connexion externe",
    buttons: [["Ouvrir la connexion", "primary", "globe"]],
    textAlt: "Annuler la connexion",
    noNav: true,
  },
);
p(
  "11.4",
  title("Accès de cette connexion") +
    toggle("Lecture", true, { sub: "Consulter et rechercher." }) +
    toggle("Écriture", false, { sub: "Créer ou modifier du contenu." }) +
    checkbox("Hériter des règles du QG", true, true) +
    checkbox("Exception pour Nora mobile", false, true) +
    row("Rôles autorisés", "Nora et Recherche", { ico: "team" }),
  { header: "Droits et portée", voiceLabel: "Ajuster les autorisations" },
);
p(
  "11.5",
  badge("Diagnostic · exemple", "neutral") +
    title("La connexion répond.") +
    row("Point d’accès", "Serveur joignable", {
      ico: "check",
      status: "Réussi",
    }) +
    row("Authentification", "Autorisation expirée", {
      ico: "lock",
      status: "À renouveler",
      tone: "warn",
    }) +
    row("Outils annoncés", "Lecture et recherche · aperçu", {
      ico: "terminal",
    }) +
    note(
      "Les opérations restent bloquées tant que l’accès n’est pas renouvelé.",
      "warn",
      "shield",
    ),
  {
    header: "Diagnostic connexion",
    buttons: [["Reconnecter", "primary", "refresh"]],
    textAlt: "Voir le détail du diagnostic",
  },
);
p(
  "11.6",
  title("Rechercher un document", "Outil externe · documentation du projet.") +
    row("Portée", "Projet Nora mobile", { ico: "folder", chev: false }) +
    row("Effets", "Lecture seule", { ico: "shield", chev: false }) +
    code('{\n  "recherche": "texte",\n  "projet": "identifiant"\n}') +
    field("Essai en lecture seule", "guide de démarrage") +
    note(
      "Accès refusé dans cet exemple : autorisation à renouveler.",
      "warn",
      "lock",
    ),
  {
    header: "Détail de l’outil",
    buttons: [["Tester", "primary", "play"]],
    textAlt: "Expliquer cet outil à voix haute",
  },
);

// 12 · Gestionnaire de fichiers et livrables.
p(
  "12.1",
  field("Rechercher un fichier", "", { type: "search" }) +
    segment(["Tout", "Récents", "Livrables"]) +
    row("Recherche", "Dossier du projet", { ico: "folder" }) +
    row("cadrage.md", "Document de référence", { ico: "file" }) +
    row("storyboard.png", "Dernière proposition visuelle", { ico: "image" }) +
    row("comparatif.md", "Résultat en cours de revue", { ico: "file" }) +
    act("Importer un fichier", "text", "upload"),
  {
    header: "Fichiers",
    context: "Nora mobile",
    voiceLabel: "Retrouver ou classer un fichier",
  },
);
p(
  "12.2",
  title("Ajouter des documents") +
    `<div class="actions">${act("Caméra", "soft", "image")}${act("Document", "soft", "file")}${act("Galerie", "soft", "image")}</div>` +
    row("cadrage.md", "Importé dans Nora mobile", {
      ico: "check",
      status: "Réussi",
    }) +
    row("notes.pdf", "Connexion interrompue", {
      ico: "warning",
      status: "À reprendre",
      tone: "warn",
    }) +
    act("Réessayer cet import", "", "refresh") +
    row("Rattacher à", "Nora mobile · échange actuel", { ico: "link" }),
  { header: "Importer", voiceLabel: "Expliquer quoi en faire" },
);
p(
  "12.3",
  doc() +
    row("Lié à", "Nora mobile · direction visuelle", { ico: "link" }) +
    act("Télécharger", "", "download"),
  {
    header: "comparatif.md",
    voiceLabel: "En parler à Nora",
    textAlt: "Revenir à l’échange",
  },
);
p(
  "12.4",
  title("Ce qui a changé") +
    row("v3 · actuelle", "Aujourd’hui, 10:02", {
      ico: "file",
      status: "Actuelle",
    }) +
    row("v2 · précédente", "Hier, 16:27", { ico: "file" }) +
    `<div class="diffline">+ Les commandes vocales deviennent principales.</div><div class="diffline red">− Le formulaire n’est plus obligatoire.</div>` +
    note("Restaurer garde la version actuelle dans l’historique."),
  {
    header: "Versions du document",
    buttons: [["Restaurer v2", "", "refresh"]],
    textAlt: "Demander les différences à Nora",
  },
);
p(
  "12.5",
  title("Rattacher ce fichier") +
    row("Emplacement actuel", "Nora mobile / fichiers", {
      ico: "folder",
      chev: false,
    }) +
    field("Destination", "Nora mobile / livrables", { type: "select" }) +
    checkbox("Référencer sans déplacer", true, true) +
    checkbox("Déplacer physiquement", false, true) +
    note("Un déplacement réel demandera une confirmation distincte."),
  {
    header: "Destination du fichier",
    buttons: [["Rattacher", "primary", "link"]],
    textAlt: "Annuler",
  },
);
p(
  "12.6",
  title("Les livrables du projet") +
    checkbox("comparatif.md", true) +
    checkbox("storyboard.png", true) +
    checkbox("cadrage.md", false) +
    field("Partage", "Privé", { type: "select" }) +
    note("Aucun lien n’est créé avant ta demande explicite.", "", "lock") +
    act("Créer un lien de partage", "", "link"),
  {
    header: "Livrables et partage",
    buttons: [["Télécharger le dossier", "primary", "download"]],
    textAlt: "Demander un résumé des livrables",
  },
);

// 13 · Mémoire durable et provenance.
p(
  "13.1",
  field("Retrouver un repère", "", { type: "search" }) +
    segment(["Personnel", "Projet"]) +
    row("Préférences", "Français · heure de La Réunion", { ico: "settings" }) +
    row("Décisions", "Direction Station claire retenue", { ico: "check" }) +
    row("Contraintes", "Budget et règles d’action", { ico: "shield" }) +
    note("Les repères ont une source et une portée explicites."),
  { header: "Mémoire", voiceLabel: "Demander à Nora de retenir" },
);
p(
  "13.2",
  title("Direction du projet") +
    card(
      "<p>Utiliser le Station claire avec des personnages plus adultes.</p>",
    ) +
    row("Source", "Échange : direction visuelle", { ico: "book" }) +
    row("Portée", "Projet Nora mobile", { ico: "folder" }) +
    row("Confiance", "Confirmé par Jérôme", {
      ico: "check",
      status: "Vérifié",
    }) +
    more("Corriger ou oublier"),
  { header: "D’où vient ce repère ?", voiceLabel: "Corriger ce souvenir" },
);
p(
  "13.3",
  backup() +
    field("Titre", "Direction visuelle") +
    field("Contenu", "Le Station claire, fun avec des personnages adultes.", {
      type: "textarea",
    }) +
    field("Portée", "Nora mobile", { type: "select" }) +
    sens() +
    row("Source", "Échange Direction visuelle", { ico: "link" }),
  { header: "Modifier un repère", manual: true, noNav: true },
);
p(
  "13.4",
  title("Deux informations diffèrent.") +
    card(
      '<h3>Version A</h3><p>Prévoir une revue vendredi.</p><div class="sub">Source : premier brief</div>',
    ) +
    card(
      '<h3>Version B</h3><p>La revue est déplacée à lundi.</p><div class="sub">Source : correction plus récente</div>',
    ) +
    note(
      "Nora te demande seulement si les sources ne permettent pas de trancher.",
      "warn",
      "help",
    ),
  {
    header: "À clarifier",
    buttons: [
      ["Garder B", "primary", "check"],
      ["À vérifier", "", "help"],
    ],
    textAlt: "Expliquer la correction à Nora",
  },
);
p(
  "13.5",
  portrait(true) +
    title("Oublier ce repère ?") +
    card(
      "<h3>Direction visuelle</h3><p>Ce souvenir ne sera plus utilisé comme mémoire active.</p>",
    ) +
    note("L’historique de l’échange source reste distinct de la mémoire."),
  {
    header: "Oublier un souvenir",
    buttons: [
      ["Annuler", "", "close"],
      ["Oublier", "danger", "trash"],
    ],
    textAlt: "Revenir à la mémoire",
  },
);
p(
  "13.6",
  title("Le contexte pour continuer") +
    row("Objectif", "Une assistante mobile pilotée par la voix", {
      ico: "folder",
    }) +
    row("Prochaine action", "Relire les parcours détaillés", {
      ico: "calendar",
    }) +
    row("Décision retenue", "Station claire, personnages adultes", {
      ico: "check",
    }) +
    row("Derniers résultats", "Cadrage et storyboard disponibles", {
      ico: "file",
    }) +
    row("Fichiers utiles", "cadrage.md · storyboard.png", { ico: "link" }),
  { header: "Contexte de reprise", voiceLabel: "Demander où on en est" },
);

// 14 · Réglages toujours accessibles, jamais imposés.
p(
  "14.1",
  backup() +
    field("Nom affiché", "Jérôme") +
    field("Langue", "Français", { type: "select" }) +
    field("Fuseau", "Indian/Reunion", { type: "select" }) +
    field("Format de l’heure", "24 heures", { type: "select" }) +
    note("Nora réutilise ces informations, sans te les redemander."),
  { header: "Profil et horaires", manual: true, noNav: true },
);
p(
  "14.2",
  title("Ton QG, à ta façon.") +
    segment(["Clair", "Sombre", "Système"]) +
    toggle("Illustrations du studio", true) +
    field("Présence des personnages", "Compacte", { type: "select" }) +
    toggle("Réduire les animations", true) +
    note("Les changements simples s’appliquent directement."),
  { header: "Apparence", voiceLabel: "Demander un réglage" },
);
p(
  "14.3",
  title("Une interface confortable.") +
    field("Taille du texte", "Standard", { type: "select" }) +
    toggle("Contraste renforcé", false) +
    toggle("Réduire les mouvements", true) +
    toggle("Grandes zones tactiles", true) +
    row("Lecteur d’écran", "Libellés et ordre de lecture prévus", {
      ico: "headphones",
    }),
  { header: "Accessibilité", voiceLabel: "Ajuster mon confort" },
);
p(
  "14.4",
  title("Les alertes utiles.") +
    toggle("Résultats prêts", true) +
    toggle("Décisions attendues", true) +
    toggle("Blocages importants", true) +
    toggle("Attentes de quota", false) +
    row("Heures calmes", "À définir", { ico: "clock" }) +
    row("Canaux externes", "Non connectés", {
      ico: "link",
      status: "À configurer",
      tone: "neutral",
    }),
  { header: "Notifications", voiceLabel: "Dire comment me prévenir" },
);
p(
  "14.5",
  title("Tes appareils") +
    row("Ce téléphone", "Session actuelle · exemple", {
      ico: "phone",
      status: "Actuelle",
    }) +
    row("Ordinateur du studio", "Dernière activité : hier · exemple", {
      ico: "server",
    }) +
    row("Tablette", "Dernière activité : cette semaine · exemple", {
      ico: "phone",
    }) +
    note("Révoquer une autre session demandera confirmation.", "", "lock") +
    act("Se réauthentifier", "", "lock"),
  { header: "Appareils et sessions", voiceLabel: "Vérifier mes accès" },
);
p(
  "14.6",
  title("Ce que Nora peut faire") +
    row("Actions normales", "Autonomes dans le périmètre autorisé", {
      ico: "check",
    }) +
    row("Décisions importantes", "Accord nécessaire si effet nouveau", {
      ico: "shield",
    }) +
    row("Budgets autorisés", "Plafonds par projet et par mission", {
      ico: "budget",
    }) +
    row("Règles par projet", "Héritage et exceptions explicites", {
      ico: "folder",
    }) +
    note("Un sous-agent conserve les mêmes limites et autorisations."),
  { header: "Autonomie", voiceLabel: "Définir les règles à Nora" },
);

// 15 · Capacités du moteur et données portables.
p(
  "15.1",
  title("Codex, derrière Nora.") +
    row("Version installée", "À vérifier sur l’hôte retenu", {
      ico: "terminal",
    }) +
    row("Voix native", "Intégration à qualifier", {
      ico: "mic",
      status: "À qualifier",
      tone: "warn",
    }) +
    row("Outils et agents", "Capacités exposées à vérifier", {
      ico: "team",
      status: "À qualifier",
      tone: "warn",
    }) +
    row("Reprise et continuité", "Scénarios à qualifier", {
      ico: "refresh",
      status: "À qualifier",
      tone: "warn",
    }) +
    note(
      "Chaîne vocale indépendante testée sur audio synthétique. Cela ne valide pas encore le micro mobile.",
    ),
  { header: "Capacités du moteur", voiceLabel: "M’expliquer les capacités" },
);
p(
  "15.2",
  field("Rechercher une commande", "", { type: "search" }) +
    row("Reprendre un échange", "Commande moteur à qualifier", {
      ico: "play",
    }) +
    row("Créer une branche", "Préserve l’échange original", { ico: "link" }) +
    row("Choisir modèle et effort", "Selon le fournisseur et le moteur", {
      ico: "cpu",
    }) +
    row("Mode de travail", "Préparer ou exécuter selon le contexte", {
      ico: "settings",
    }) +
    row("Voix et compaction", "Correspondances à qualifier", { ico: "mic" }),
  { header: "Commandes et modes", voiceLabel: "Dire la commande à Nora" },
);
p(
  "15.3",
  backup() +
    field("Profil de modèle", "Choix automatique", { type: "select" }) +
    field("Effort", "Selon la tâche · si pris en charge", { type: "select" }) +
    field("Mode de travail", "Projet", { type: "select" }) +
    field("Profil de permissions", "Hérité du projet", { type: "select" }) +
    note(
      "Nora prépare un aperçu des changements avant application. Les correspondances moteur restent à qualifier.",
      "warn",
    ),
  { header: "Moteur · avancé", manual: true, noNav: true },
);
p(
  "15.4",
  badge("Aperçu de diagnostic", "neutral") +
    title("Vérifier le moteur") +
    row("Connexion", "Le processus répond dans cet exemple", {
      ico: "server",
      status: "Exemple",
    }) +
    row("Version", "À vérifier", { ico: "terminal" }) +
    row("Journaux", "Données sensibles masquées", { ico: "lock" }) +
    more("Si le moteur est absent") +
    note("La reconnexion ne relance pas aveuglément une action externe."),
  {
    header: "Diagnostic moteur",
    buttons: [["Reconnecter", "primary", "refresh"]],
    textAlt: "Demander un diagnostic à Nora",
  },
);
p(
  "15.5",
  title("Garder ton travail portable.") +
    checkbox("Projets et conversations", true) +
    checkbox("Skills et automatisations", true) +
    checkbox("Fichiers et repères utiles", true) +
    row("Harness cible", "À choisir pour vérifier les écarts", {
      ico: "server",
    }) +
    row("Rapport de compatibilité", "Aperçu avant toute migration", {
      ico: "shield",
    }) +
    note("Préparer un export ne change pas le moteur et conserve la source."),
  {
    header: "Export et changement",
    buttons: [["Préparer l’export", "primary", "download"]],
    textAlt: "Demander l’export à Nora",
  },
);
p(
  "15.6",
  title("Sauvegardes du QG") +
    row("Sauvegarde A", "Date d’exemple · restauration à vérifier", {
      ico: "file",
      status: "Exemple",
    }) +
    row("Sauvegarde B", "Version précédente", { ico: "file" }) +
    card(
      "<h3>Aperçu de restauration</h3><p>Les données seront examinées avant écriture.</p>",
    ) +
    field("En cas de conflit", "Conserver les deux versions", {
      type: "select",
    }) +
    note("La restauration exige une confirmation distincte.", "warn", "shield"),
  {
    header: "Sauvegarde et restauration",
    buttons: [["Voir l’aperçu", "primary", "eye"]],
    textAlt: "Demander une sauvegarde à Nora",
  },
);

// 16 · États vides, erreurs et annulation.
p(
  "16.1",
  portrait(true) +
    title("Ton premier projet ?", "Dis à Nora ce que tu veux accomplir.") +
    card("<p>« Aide-moi à organiser le lancement de mon produit. »</p>") +
    act("Importer un projet existant", "", "upload") +
    act("Créer par écrit", "text", "pen"),
  { header: "Bienvenue dans ton QG", voiceLabel: "Décrire mon projet" },
);
p(
  "16.2",
  title(
    "J’ouvre ton projet.",
    "La structure reste stable pendant le chargement.",
  ) +
    `<div class="skeleton"><i></i><i></i></div><div class="skeleton"><i></i><i></i></div><div class="skeleton"><i></i><i></i></div>` +
    note("Si cela dure, tu pourras revenir sans perdre ta demande."),
  {
    header: "Ouverture du projet",
    buttons: [["Annuler l’ouverture", "", "close"]],
    textAlt: "Revenir au QG",
  },
);
p(
  "16.3",
  title("La connexion est coupée.") +
    badge("Micro inactif", "warn") +
    note(
      "Ton brouillon et le dernier contexte synchronisé sont conservés.",
      "warn",
      "wifi",
    ) +
    row("Dernière synchronisation", "Aujourd’hui, 10:07 · exemple", {
      ico: "clock",
      chev: false,
    }) +
    row("Reconnexion", "Nouvelle tentative sûre en attente", {
      ico: "refresh",
    }) +
    bubble("Prépare le point sur les projets.", "Toi"),
  {
    header: "Hors ligne",
    buttons: [["Réessayer", "primary", "refresh"]],
    textAlt: "Écrire un brouillon hors ligne",
  },
);
p(
  "16.4",
  title("Le service ne répond pas.") +
    note(
      "Une erreur temporaire empêche la suite. Le point de reprise reste disponible.",
      "bad",
      "warning",
    ) +
    row("Dernière étape vérifiée", "Document lu et synthèse enregistrée", {
      ico: "file",
      chev: false,
    }) +
    row("Suite prévue", "Réessai borné dans le budget autorisé", {
      ico: "clock",
    }) +
    more("Détails ou fournisseur de secours"),
  {
    header: "Reprise de la mission",
    buttons: [["Réessayer", "primary", "refresh"]],
    textAlt: "Annuler la mission",
  },
);
p(
  "16.5",
  title("Je vérifie ce qui s’est passé.") +
    badge("Issue inconnue · à réconcilier", "warn") +
    card(
      "<h3>Demande de publication</h3><p>Le retour du service a été interrompu. La publication a peut-être déjà eu lieu.</p>",
    ) +
    note(
      "Nora vérifie l’état avant de répéter l’action. Les étapes qui en dépendent attendent.",
      "warn",
      "shield",
    ),
  {
    header: "Action à vérifier",
    buttons: [["Vérifier l’état", "primary", "refresh"]],
    textAlt: "Demander une explication",
  },
);
p(
  "16.6",
  title("Annuler cette mission ?") +
    row("Déjà réalisé", "Lecture des documents et première synthèse", {
      ico: "check",
      chev: false,
    }) +
    row("Ne sera plus lancé", "Revue finale et publication", {
      ico: "stop",
      chev: false,
    }) +
    note(
      "Les effets déjà réalisés ne sont pas annulés automatiquement. Une reprise sera une nouvelle tentative.",
      "warn",
      "info",
    ),
  {
    header: "Arrêter la mission",
    buttons: [
      ["Continuer", "", "play"],
      ["Annuler", "danger", "close"],
    ],
    textAlt: "Revenir sans changer",
  },
);

// Quatre références vocales, désormais rendues avec les mêmes vrais composants.
P.S097 = { ...P["01.3"], title: "Accueil vocal", home: true };
P.S098 = { ...P["05.2"], title: "Parler à Nora" };
P.S099 = {
  html:
    bubble("Tous les jours à 8 h, fais-moi le point sur mes projets.", "Toi") +
    bubble("C’est en place. Je choisirai les agents et le modèle adaptés.") +
    routine(),
  header: "Avec Nora",
  context: "Quotidien · exemple",
  voiceLabel: "Continuer à parler",
  title: "Routine créée par la voix",
};
P.S100 = {
  html:
    title("Tu peux aussi me les demander.") +
    toggle("Réponses à voix haute", true) +
    toggle("Transcription visible", true) +
    toggle("Me prévenir quand c’est prêt", true) +
    row("Voix de Nora", "Écouter ou changer", { ico: "play" }) +
    more("Modèles, budgets et connexions"),
  header: "Réglages rapides",
  voiceLabel: "Demander un réglage",
  title: "Réglages rapides",
};

const sideItems = [
  ["QG", "home"],
  ["Projets", "folder"],
  ["Tâches", "check"],
  ["Conversations", "book"],
  ["Équipe", "team"],
  ["Skills", "puzzle"],
  ["Prompts", "file"],
  ["Automatisations", "refresh"],
  ["Fichiers", "folder"],
  ["Mémoire", "book"],
  ["Modèles", "cpu"],
  ["Connexions", "link"],
  ["Réglages", "settings"],
];
const sidebar = (selected) =>
  `<aside class="sidebar"><div class="sidebar-label">Navigation</div>${sideItems.map(([t, i]) => `<button class="${t === selected ? "selected" : ""}">${icon(i, 20)}${t}</button>`).join("")}<button class="sidevoice">${icon("mic", 21)} Parler à Nora</button></aside>`;
const desktopTop = () =>
  `${brand()}<header class="responsive-top">${field("", "Rechercher un projet, un document…", { type: "search" })}${button("Parler à Nora", { ico: "mic" })}<button class="iconbutton" aria-label="Notifications">${icon("bell")}</button>${badge("Aperçu", "neutral")}</header>`;
function responsiveHTML(meta) {
  if (meta.id === "S103" || meta.id === "S104") {
    const s = {
      ...P["04.3"],
      id: meta.id,
      title: meta.title,
      format: "tablet",
      conversation: true,
      header: meta.id === "S103" ? "Avec Nora" : "Écrire · secours",
      context: "Nora mobile · aperçu",
      footer: meta.id === "S104" ? "text" : "voice",
      keyboard: meta.id === "S104",
      noNav: true,
      composer: "La piste B, plus sobre.",
    };
    if (meta.id === "S103")
      s.html =
        portrait(true) +
        bubble("Que reste-t-il à décider ?", "Toi") +
        bubble(
          "Le choix du style des personnages. Le reste du travail continue.",
        ) +
        row("Ouvrir le storyboard", "Retour à cet échange après lecture", {
          ico: "image",
        });
    return shell(s);
  }
  let selected = "QG",
    body = "";
  if (meta.id === "S101" || meta.id === "S105")
    body =
      scene() +
      title("Bonjour Jérôme.", "Voici ce qui mérite ton attention.") +
      `<div class="responsive-grid"><div class="column">${card("<h3>Priorités</h3>" + row("Choisir le style des personnages", "Nora mobile · décision attendue", { ico: "help", status: "Ton avis", tone: "warn" }) + row("Comparatif prêt à lire", "Atlas · vérifié par Nora", { ico: "file" }))}${card("<h3>Projets actifs</h3>" + row("Nora mobile", "Storyboard détaillé", { ico: "phone" }) + row("Atlas", "Recherche et comparaison", { ico: "folder" }))}</div><div class="column">${card("<h3>Parler à Nora</h3>" + portrait(true) + "<p>Demande le point, confie une tâche ou ajuste une routine.</p>" + button("Démarrer la voix", { ico: "mic" }) + '<button class="inline-link">Écrire · secours</button>')}</div></div>`;
  else if (meta.id === "S102" || meta.id === "S106") {
    selected = "Projets";
    body =
      title("Nora mobile", "Projet · contexte partagé entre voix et écrit.") +
      `<div class="responsive-grid"><div class="column">${segment(["Le cap", "Missions", "Fichiers"])}${card("<h3>Prochaine décision</h3><p>Choisir le style des personnages du QG.</p>" + button("Voir les propositions", { ico: "image" }))}${files()}${squad()}</div><aside class="nora-pane"><h3>Direction visuelle</h3>${instruments()}${portrait(true)}${bubble("Où en sommes-nous ?", "Toi")}${bubble("Le cadrage est vérifié. Tu peux regarder les propositions ; la recherche continue.")}<div class="footer">${button("Parler de ce projet", { ico: "mic" })}${composer("Écrire · secours")}</div></aside></div>`;
  } else if (meta.id === "S107") {
    selected = "Automatisations";
    body =
      title(
        "Lire, résumer et classer",
        "Nora a préparé ce workflow ; les réglages restent accessibles.",
      ) +
      `<div class="workspace-stepgrid">${card(
        "<h3>Étapes</h3>" +
          timeline([
            ["Document ajouté", "Déclencheur"],
            ["Lire et résumer", "Étape sélectionnée", true],
            ["Vérifier", "Critères du projet"],
            ["Classer", "Sans doublon"],
          ]),
      )}${card(backup() + field("Rôle", "Recherche", { type: "select" }) + field("Skill", "Analyser un document", { type: "select" }) + field("Résultat attendu", "Une synthèse courte et sourcée", { type: "textarea" }) + more() + button("Enregistrer", { ico: "check" }))}${card("<h3>Historique</h3>" + row("Aujourd’hui · 08:00", "Bilan prêt", { ico: "check", status: "Réussie" }) + row("Hier · 08:00", "Quota temporaire", { ico: "clock", status: "Reprise", tone: "warn" }) + toggle("Workflow actif", true))}</div>`;
  } else {
    selected = "Activité";
    body =
      title(
        "L’équipe au travail",
        "Capacité et quotas suivis sans monopoliser les places.",
      ) +
      `<div class="responsive-grid"><div class="column">${segment(["Actifs", "En file", "Terminés"])}${row("Comparatif", "Recherche · analyse en cours", { ico: "file", status: "En cours" })}${row("Storyboard", "Design · préparation des vues", { ico: "image", status: "En cours" })}${row("Point du matin", "Attend le retour du quota", { ico: "clock", status: "Quota", tone: "warn" })}${steps()}</div><div class="column">${card("<h3>Capacité · exemple</h3><p>2 places utilisées sur 3 configurées.</p>" + toggle("Équité entre projets", true) + toggle("Place pour les échanges", true))}${card('<h3>Budget API · simulation</h3><p>12 € sur 30 € autorisés.</p><p class="small">Quotas d’abonnement suivis séparément.</p>' + toggle("Repli payant", false))}</div></div>`;
  }
  return `<main class="responsive" data-screen="${meta.id}">${sidebar(selected)}<section class="responsive-main">${desktopTop()}<div class="responsive-body">${body}</div></section></main>`;
}

// Station claire: shared screen additions and corrected conversation/menu definitions.
P["01.6"] = {
  header: "Menu",
  footer: "none",
  html:
    heading("Jérôme", "Connecté à ton espace") +
    row("Conversations", "Retrouver ou commencer un échange", { ico: "book" }) +
    row("Projets", "Caps et prochaines actions", { ico: "folder" }) +
    row("Agents", "Rôles et missions", { ico: "team" }) +
    row("Tâches et routines", "Agenda et récurrences", { ico: "calendar" }) +
    row("Workflows", "Événements et étapes", { ico: "link" }) +
    '<div class="divider"></div>' +
    row("Skills", "Procédures réutilisables", { ico: "puzzle" }) +
    row("Prompts", "Bibliothèque et prompts actifs", { ico: "file" }) +
    row("Connexions", "Services et outils", { ico: "link" }) +
    row("Modèles et fournisseurs", "Choix, quotas et budgets", { ico: "cpu" }) +
    row("Réglages", "Profil, voix et autonomie", { ico: "sliders" }),
};
P["04.3"] = {
  header: "Refonte accueil",
  context: "Site Natio",
  footer: "text",
  noNav: true,
  html:
    bubble("Prépare une version plus compacte pour mobile.", "Toi") +
    bubble(
      "Voici une proposition compacte. Les commandes restent accessibles en bas.",
    ) +
    row("accueil.html", "Proposition prête à consulter", {
      ico: "file",
      status: "Voir",
    }),
};
P["04.5"].context = "Site Natio";
P["04.5"].header = "Refonte accueil";
const promptItems = () =>
  card(
    row(
      "Relire du code",
      "Analyse ce code et propose des corrections ciblées.",
      {
        ico: "file",
        chev: false,
        end: `<button class="prompt-edit" aria-label="Modifier le prompt">${icon("pen", 18)}</button>`,
      },
    ) + button("Insérer", { ico: "plus" }),
  ) +
  card(
    row("Préparer un plan", "Décompose cet objectif en étapes concrètes.", {
      ico: "file",
      chev: false,
      end: `<button class="prompt-edit" aria-label="Modifier le prompt">${icon("pen", 18)}</button>`,
    }) + button("Insérer", { ico: "plus" }),
  );
const sheet = (title, html) =>
  `<div class="sheet"><div class="handle"></div><div class="flex between"><h3>${esc(title)}</h3><button class="iconbutton" aria-label="Fermer">${icon("close", 19)}</button></div>${html}</div>`;
const params = () =>
  row("Modèle", "Automatique · selon tâche et budget", { ico: "cpu" }) +
  row("Skills", "Design web", { ico: "puzzle" }) +
  row("Outils", "Fichiers · Navigateur", { ico: "tool" }) +
  row("Autorisations", "Valider avant modification", { ico: "shield" }) +
  row("Prompts", "Style concis · 1 actif", { ico: "file" });
p(
  "S109",
  segment(["À insérer", "Pour la conversation"]) +
    field("Rechercher un prompt", "", { type: "search" }) +
    act("Créer un prompt", "primary", "plus") +
    promptItems(),
  { header: "Prompts", footer: "none" },
);
p(
  "S110",
  field("Nom", "Relire du code") +
    field(
      "Contenu du prompt",
      "Analyse ce code, explique les risques et propose des corrections ciblées.",
      { type: "textarea" },
    ) +
    field("Usage", "À insérer dans le brouillon", { type: "select" }) +
    field("Portée", "Personnel", { type: "select" }) +
    note("Enregistrer un prompt n’envoie aucun message."),
  { header: "Créer un prompt", manual: true, noNav: true },
);
p(
  "S111",
  field("Nom", "Style concis") +
    field(
      "Contenu du prompt",
      "Réponds en français, de façon directe et concise.",
      { type: "textarea" },
    ) +
    field("Usage", "Pour la conversation", { type: "select" }) +
    row("Version", "v2 · modifiée aujourd’hui", { ico: "clock" }) +
    act("Supprimer ce prompt", "text", "trash"),
  { header: "Modifier un prompt", manual: true, noNav: true },
);
p(
  "S112",
  card(
    "<h3>Relire du code</h3><p>Analyse ce code et propose des corrections ciblées.</p>",
  ) +
    field("Variables", "Fichier : accueil.ts", { type: "textarea" }) +
    note("Insérer remplit le brouillon. Tu gardes la main sur l’envoi."),
  {
    header: "Insérer un prompt",
    buttons: [["Insérer dans le brouillon", "primary", "plus"]],
    noNav: true,
  },
);
p(
  "S113",
  toggle("Style concis", true, {
    sub: "Personnel · actif dans cette conversation",
  }) +
    toggle("Références sourcées", true, { sub: "Hérité du projet" }) +
    row("Ajouter un prompt", "Choisir dans la bibliothèque", { ico: "plus" }) +
    more("Afficher le contenu effectivement appliqué"),
  {
    header: "Prompts",
    buttons: [["Terminé", "primary", "check"]],
    noNav: true,
  },
);
p(
  "S114",
  title("Où appliquer ce prompt ?") +
    checkbox("Cette conversation", true, true) +
    checkbox("Ce projet", false, true) +
    checkbox("Mes nouvelles conversations", false, true) +
    note("Les conversations existantes ne changent pas sans action explicite."),
  {
    header: "Portée du prompt",
    buttons: [["Appliquer à cette portée", "primary", "check"]],
    noNav: true,
  },
);
p(
  "S115",
  sheet(
    "Ajouter du contenu",
    act("Fichier", "soft", "attach") +
      " " +
      act("Photo", "soft", "image") +
      row("Contexte du projet", "Site Natio · choisir les fichiers", {
        ico: "folder",
      }) +
      row("accueil.html", "Déjà joint à cette demande", {
        ico: "file",
        status: "Retirer",
      }),
  ) + note("Le modèle, les skills et les droits se règlent séparément."),
  { header: "Ajouter du contenu", footer: "none", noNav: true },
);
p(
  "S116",
  sheet(
    "Réglages de conversation",
    badge("Hérités du projet") +
      params() +
      act("Rétablir les réglages du projet", "text", "refresh"),
  ),
  {
    header: "Réglages",
    buttons: [["Terminé", "primary", "check"]],
    noNav: true,
  },
);
p(
  "S117",
  instruments() +
    row("Contexte utilisé", "54 000 tokens sur 128 000", {
      ico: "file",
      chev: false,
    }) +
    row(
      "Ce qui est inclus",
      "Messages, prompts, fichiers et résultats d’outils",
      { ico: "layers", chev: false },
    ) +
    row("Dernière compaction", "Aujourd’hui · 17:20", { ico: "clock" }) +
    note(
      "Une compaction conserve un résumé et peut réduire le contexte utilisé.",
    ) +
    more("Inspecter le contexte transmis"),
  { header: "Contexte", footer: "none", noNav: true },
);
p(
  "S118",
  card(
    "<h3>Codex · limite générale</h3>" +
      row("Fenêtre de 5 heures", "71 % restants · reset aujourd’hui 18:40", {
        ico: "battery",
        chev: false,
      }) +
      row("Fenêtre de 7 jours", "43 % restants · reset lundi 08:00", {
        ico: "calendar",
        chev: false,
      }),
  ) +
    card(
      "<h3>Limite propre au modèle</h3>" +
        row("Modèle sélectionné", "Non communiquée actuellement", {
          ico: "cpu",
          chev: false,
        }),
    ) +
    note("Horaires Indian/Reunion · actualisé à 17:33. Valeurs d’exemple."),
  { header: "Quotas et resets", footer: "none", noNav: true },
);
p(
  "S119",
  row("Fournisseur", "OpenAI · exemple", { ico: "globe", chev: false }) +
    row("Modèle effectif", "GPT-5 · exemple", { ico: "cpu", chev: false }) +
    row("Durée", "12 s d’exécution · attente 1 s", {
      ico: "clock",
      chev: false,
    }) +
    row("Tokens d’entrée", "1 000 · contexte complet de la requête", {
      ico: "file",
      chev: false,
    }) +
    row("Tokens de sortie", "240 · total communiqué : 1 240", {
      ico: "file",
      chev: false,
    }) +
    row("Cache et sous-agents", "Non communiqués", {
      ico: "team",
      chev: false,
    }) +
    note(
      "Les tokens du message utilisateur et ceux du contexte complet sont distincts.",
    ),
  { header: "Détail de la réponse", footer: "none", noNav: true },
);
p(
  "S120",
  bubble("Prépare une version plus compacte pour mobile.", "Toi") +
    sheet(
      "Relancer cette demande ?",
      "<p>Une nouvelle tentative sera ajoutée à l’historique.</p>" +
        row("Tentative précédente", "Conservée avec son résultat", {
          ico: "clock",
          chev: false,
        }) +
        note(
          "Une action externe d’issue inconnue sera vérifiée avant tout rejeu.",
          "warn",
          "shield",
        ),
    ),
  {
    header: "Relancer",
    buttons: [
      ["Annuler", "", "close"],
      ["Relancer", "primary", "refresh"],
    ],
    noNav: true,
  },
);
p(
  "S121",
  segment(["Automatique", "Choix manuel"]) +
    row("Automatique", "Nora choisit selon la tâche et le budget", {
      ico: "cpu",
      status: "Actif",
    }) +
    row("OpenAI · Modèle A", "Profil approfondi · disponible", { ico: "cpu" }) +
    row("OpenRouter · Modèle B", "Profil économique · gratuit si disponible", {
      ico: "cpu",
    }) +
    row("Local · Modèle C", "Aucun appel externe · capacité limitée", {
      ico: "cpu",
    }) +
    note(
      "Les outils, le contexte et la reprise doivent être compatibles avec le modèle choisi.",
    ),
  {
    header: "Modèle",
    buttons: [["Appliquer", "primary", "check"]],
    noNav: true,
  },
);
p(
  "S122",
  portrait(true) +
    title("Je t’écoute.", "Pose ta question ou décris le résultat attendu.") +
    row("Ajouter un fichier", "Facultatif", { ico: "attach" }),
  {
    header: "Nouvelle conversation",
    context: "Site Natio",
    conversation: true,
    footer: "text",
    noNav: true,
  },
);
p(
  "S123",
  callout("Le fournisseur ne communique pas ces métriques.", "", "info") +
    row("Contexte", "Non communiqué", { ico: "file", chev: false }) +
    row("Quota et reset", "Non communiqués", { ico: "clock", chev: false }) +
    row("Tokens de la réponse", "Non communiqués", {
      ico: "cpu",
      chev: false,
    }) +
    note("Aucun zéro ni pourcentage estimé n’est affiché à leur place."),
  { header: "Métriques indisponibles", footer: "none", noNav: true },
);
p(
  "S124",
  title("Voix indépendante du modèle") +
    row("Reconnaissance vocale", "Fournisseur A · français", { ico: "mic" }) +
    row("Synthèse vocale", "Fournisseur B · voix choisie", {
      ico: "headphones",
    }) +
    toggle("Transcription visible", true) +
    toggle("Reprendre au clavier si la voix échoue", true) +
    row("Test micro et restitution", "Aperçu avant enregistrement", {
      ico: "play",
    }) +
    note(
      "Les combinaisons de fournisseurs sont à qualifier, pas garanties par le dessin.",
    ),
  {
    header: "Fournisseurs de voix",
    buttons: [["Enregistrer", "primary", "check"]],
    noNav: true,
  },
);
p(
  "S125",
  portrait(true) +
    title(
      "Ce lien a expiré.",
      "Tes données sont conservées. Utilise un nouveau lien personnel pour te connecter.",
    ) +
    act("Revenir à l’aperçu", "soft", "home"),
  { header: "Connexion", footer: "none", noNav: true },
);
p(
  "S126",
  portrait(true) +
    title("Aperçu public") +
    note(
      "Pour envoyer une demande et retrouver tes missions privées, ouvre ton lien personnel.",
    ) +
    act("Comment me connecter ?", "soft", "lock"),
  { header: "Bienvenue", footer: "none", noNav: true },
);
p(
  "S127",
  field("Commande", "/", { focus: true }) +
    row("Nouveau sujet", "Commencer une conversation", { ico: "plus" }) +
    row("Prompts", "Insérer un message réutilisable", { ico: "file" }) +
    row("Joindre un fichier", "Ajouter du contenu", { ico: "attach" }) +
    row("Compacter le contexte", "Voir le résumé avant reprise", {
      ico: "layers",
    }) +
    row("Réglages", "Modèle, skills, outils et droits", { ico: "sliders" }),
  { header: "Commandes", footer: "text", noNav: true },
);
p(
  "S128",
  row("Renommer", "Modifier le titre de la conversation", { ico: "pen" }) +
    row("Prompts", "Gérer les prompts actifs", { ico: "file" }) +
    row("Contexte et quotas", "Inspecter les métriques disponibles", {
      ico: "cpu",
    }) +
    row("Exporter", "Messages et pièces jointes", { ico: "download" }) +
    row("Créer une branche", "Reprendre sans écraser l’historique", {
      ico: "plus",
    }) +
    row("Archiver", "Conserver dans les archives", { ico: "folder" }),
  { header: "Menu de conversation", footer: "none", noNav: true },
);
export function getScreen(meta) {
  if (meta.format !== "mobile") return { html: responsiveHTML(meta), meta };
  const data = P[meta.source] ?? P[meta.id];
  if (!data) throw Error("Missing screen " + meta.id);
  const conversation =
    ["04.3", "04.4", "04.5", "05.1", "05.2", "05.3", "05.4", "17.2"].includes(
      meta.source,
    ) || ["S098"].includes(meta.id);
  const s = {
    ...meta,
    ...data,
    conversation: data.conversation ?? conversation,
    context: data.context ?? "",
  };
  if (s.conversation && s.footer !== "voice") s.footer = "text";
  return { html: shell(s), meta: s };
}
export const pageDefinitions = P;
