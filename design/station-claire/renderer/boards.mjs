import {
  icon,
  heading,
  brand,
  instruments,
  esc,
  button,
  badge,
  row,
  toggle,
  field,
  checkbox,
  segment,
  callout,
  card,
  doc,
  bubble,
  composer,
  nav,
  portrait,
  timeline,
  backup,
  wave,
} from "./components.mjs";
const cell = (title, html) =>
  `<section class="component-cell"><h3>${esc(title)}</h3>${html}</section>`;
const label = (text) => `<div class="label">${esc(text)}</div>`;
const B = {};
B.C01 = [
  cell(
    "01 · Entrée vocale",
    button("Parler à Nora", { ico: "mic" }) +
      label("Action principale · hauteur 46 px") +
      button("Écrire · secours", { type: "text", ico: "pen" }),
  ),
  cell(
    "02 · Micro explicite",
    badge("Micro fermé", "neutral") +
      label("Après permission et geste") +
      badge("Micro actif") +
      wave() +
      badge("Micro coupé", "warn"),
  ),
  cell(
    "03 · Voix et arrêt",
    `<div class="voicecontrols"><button class="voicecontrol"><span class="circle">${icon("mute", 23)}</span>Micro</button><button class="voicecontrol end"><span class="circle">${icon("stop", 23)}</span>Terminer</button></div>` +
      label("Couper le micro ≠ terminer la session"),
  ),
  cell(
    "04 · Composer par écrit",
    composer("Une précision…") +
      label("Alternative à la voix, même contexte") +
      button("Reprendre en voix", { type: "text", ico: "mic" }),
  ),
  cell(
    "05 · Navigation principale",
    nav("Projets") + label("Libellés stables · cibles de 48 px ou plus"),
  ),
  cell(
    "06 · Choisir un contexte",
    field("Contexte de travail", "Nora mobile", { type: "select" }) +
      row("Quotidien", "Sans projet particulier", { ico: "calendar" }) +
      row("Nora mobile", "Projet actif", { ico: "folder", status: "Choisi" }),
  ),
  cell(
    "07 · Une seule question",
    bubble("Quelle échéance ?") +
      `<div class="actions">${button("Aujourd’hui", { type: "soft" })}${button("Demain", { type: "soft" })}</div>` +
      label("Demander uniquement l’information manquante"),
  ),
  cell(
    "08 · Transcription incertaine",
    field("J’ai compris…", "Le point demain à huit heures", { focus: true }) +
      callout(
        "Confirme seulement l’horaire si la reconnaissance reste incertaine.",
        "warn",
      ),
  ),
  cell(
    "09 · Clavier et espace",
    `<div style="border:1px solid var(--line);padding:16px;border-radius:12px"><p>Conversation : espace disponible</p>${composer("Saisie de secours")}<div style="background:#d7dcd8;padding:14px;border-radius:6px;margin-top:8px;text-align:center">Clavier AZERTY</div></div>` +
      label("Composeur juste au-dessus du clavier"),
  ),
];
B.C02 = [
  cell(
    "01 · Boutons",
    button("Parler à Nora", { ico: "mic" }) +
      label("Secondaire") +
      button("Modifier", { type: "", ico: "pen" }) +
      label("Action sensible") +
      button("Supprimer", { type: "danger", ico: "trash" }),
  ),
  cell(
    "02 · États explicites",
    button("Enregistrer", { disabled: true }) +
      label("Désactivé : raison visible") +
      button("Enregistrement…", { type: "soft", ico: "refresh" }) +
      label("Chargement : aucune réussite annoncée"),
  ),
  cell(
    "03 · Champ et aide",
    field("Nom du projet", "Nora mobile", {
      help: "Ce nom peut être modifié ensuite.",
    }) + field("Description", "", { optional: true }),
  ),
  cell(
    "04 · Focus et erreur",
    field("Nom du projet", "Nora mobile", { focus: true }) +
      field("Heure de la routine", "", {
        error: true,
        help: "Précise une heure avant de continuer.",
      }),
  ),
  cell(
    "05 · Switches rapides",
    toggle("Routine active", true) +
      toggle("Repli payant", false, {
        sub: "Dans le budget autorisé seulement.",
      }) +
      toggle("Accès indisponible", false, { disabled: true }),
  ),
  cell(
    "06 · Sélection",
    checkbox("Écouter les réponses", true) +
      checkbox("Afficher la transcription", false) +
      checkbox("Choix automatique", true, true) +
      checkbox("Choix manuel", false, true),
  ),
  cell(
    "07 · Liste et menu",
    field("Modèle", "Choix automatique", { type: "select" }) +
      `<div class="panel-open"><div class="option selected">${icon("check", 16)} Choix automatique</div><div class="option">Économique</div><div class="option">Approfondi</div></div>`,
  ),
  cell(
    "08 · Horaire et fuseau",
    field("Heure", "08:00", { type: "time" }) +
      field("Fuseau", "Indian/Reunion", { type: "select" }) +
      label("Aucun horaire inventé en cas d’ambiguïté"),
  ),
  cell(
    "09 · Manuel en secours",
    backup() +
      field("Résultat attendu", "Un bilan court et sourcé", {
        type: "textarea",
      }) +
      button("Décrire à Nora", { type: "text", ico: "mic" }),
  ),
];
B.C03 = [
  cell(
    "01 · États d’une mission",
    badge("En file", "neutral") +
      label("Agent en cours") +
      badge("En cours") +
      label("Attente fournisseur") +
      badge("En attente de quota", "warn") +
      label("Revue") +
      badge("À vérifier", "warn") +
      label("Résultat") +
      badge("Vérifié"),
  ),
  cell(
    "02 · Agent spécialisé",
    row("Recherche", "Lecture et comparaison", {
      avatar: "RE",
      status: "En cours",
    }) +
      row("Design", "Prêt à démarrer", {
        avatar: "DE",
        status: "En file",
        tone: "neutral",
      }),
  ),
  cell(
    "03 · Résultat concret",
    row("comparatif.md", "Résultat relu par Nora", {
      ico: "file",
      status: "Vérifié",
    }) +
      doc(
        "comparatif.md",
        "Résumé",
        "La voix est principale ; la saisie reste accessible.",
      ),
  ),
  cell(
    "04 · Décision préparée",
    card(
      "<h3>Publier cette version ?</h3><p>Périmètre : prototype seulement.</p><p>Coût : pas de dépense nouvelle.</p>",
    ) +
      `<div class="actions">${button("Refuser", { type: "" })}${button("Confirmer", { ico: "check" })}</div>`,
  ),
  cell(
    "05 · Dépendances",
    timeline([
      ["Recherche", "Résultat vérifié"],
      ["Design", "En cours", true],
      ["Revue Nora", "Attend le livrable"],
    ]) + label("Aucun pourcentage d’avancement inventé"),
  ),
  cell(
    "06 · Outil et provenance",
    row("Lire un fichier", "Entrée et sortie consultables", {
      ico: "terminal",
      status: "Réussi",
    }) +
      row("Source du souvenir", "Échange Direction visuelle", { ico: "link" }),
  ),
  cell(
    "07 · Validation distincte",
    row("Critère non satisfait", "Une correction reste nécessaire", {
      ico: "warning",
      status: "À corriger",
      tone: "warn",
    }) +
      button("Accepter", { disabled: true }) +
      button("Demander une reprise", { type: "text", ico: "refresh" }),
  ),
  cell(
    "08 · Issue inconnue",
    callout(
      "Publication peut-être effectuée. Vérifier l’état avant tout nouvel envoi.",
      "warn",
      "shield",
    ) + button("Vérifier l’état", { ico: "refresh" }),
  ),
  cell(
    "09 · État terminal",
    callout("Mission annulée : aucune nouvelle étape ne démarre.", "", "stop") +
      label("Une reprise sera une nouvelle tentative") +
      button("Préparer la reprise", { type: "", ico: "play" }),
  ),
];
B.C04 = [
  cell(
    "01 · Recherche et filtres",
    field("Rechercher", "storyboard", { type: "search" }) +
      segment(["Tout", "Fichiers", "Messages"]) +
      row("storyboard.png", "Nora mobile", { ico: "image" }),
  ),
  cell(
    "02 · Confirmation",
    `<div class="sheet"><div class="handle"></div><h3>Archiver le projet ?</h3><p>Le contenu restera consultable.</p><div class="actions">${button("Annuler", { type: "" })}${button("Archiver", { type: "danger" })}</div></div>`,
  ),
  cell(
    "03 · Succès séparé",
    `<div class="toast">${icon("check", 20)} Routine enregistrée.</div>` +
      label("Afficher après réussite vérifiée, jamais avant") +
      button("Ouvrir la routine", { type: "", ico: "calendar" }),
  ),
  cell(
    "04 · Hors ligne",
    callout(
      "Connexion coupée · micro inactif. Brouillon conservé.",
      "warn",
      "wifi",
    ) +
      button("Réessayer", { ico: "refresh" }) +
      button("Écrire hors ligne", { type: "text", ico: "pen" }),
  ),
  cell(
    "05 · Accès au micro",
    callout(
      "Permission micro refusée. Continuer par écrit ou réessayer.",
      "warn",
      "mic",
    ) + button("Continuer par écrit", { type: "", ico: "pen" }),
  ),
  cell(
    "06 · OAuth personnel",
    callout(
      "Ouvre le fournisseur pour autoriser cette connexion.",
      "",
      "lock",
    ) +
      button("Ouvrir la connexion", { ico: "globe" }) +
      label("Le retour déclenche une vérification réelle"),
  ),
  cell(
    "07 · Chargement",
    `<div class="skeleton"><i></i><i></i></div><div class="skeleton"><i></i><i></i></div>` +
      label("Même structure : pas de saut des commandes"),
  ),
  cell(
    "08 · État vide",
    row("Aucun résultat", "Essaie un autre mot ou demande à Nora.", {
      ico: "search",
      chev: false,
    }) + button("Demander à Nora", { ico: "mic" }),
  ),
  cell(
    "09 · Versions",
    `<div class="diffline">+ Une commande vocale principale.</div><div class="diffline red">− Un formulaire imposé.</div>` +
      button("Comparer les versions", { type: "", ico: "file" }),
  ),
];
B.C05 = [
  cell(
    "01 · En-tête et footer utilisateur",
    bubble("Prépare une version compacte.", "Toi"),
  ),
  cell(
    "02 · En-tête et footer Nora",
    bubble("Je prépare la proposition et je vérifie le résultat."),
  ),
  cell("03 · Composeur commun", composer()),
  cell(
    "04 · Prompts",
    row("Prompts", "À insérer ou pour la conversation", { ico: "file" }) +
      button("Créer un prompt", { ico: "plus" }) +
      callout("Insérer remplit le brouillon sans l’envoyer."),
  ),
  cell(
    "05 · Pièces jointes",
    row("Fichier", "Ajouter du contenu", { ico: "attach" }) +
      row("Photo", "Choisir ou prendre une photo", { ico: "image" }) +
      row("Contexte", "Choisir des fichiers du projet", { ico: "folder" }),
  ),
  cell(
    "06 · Réglages distincts",
    row("Modèle", "Automatique", { ico: "cpu" }) +
      row("Skills", "Design web", { ico: "puzzle" }) +
      row("Outils", "Fichiers · Navigateur", { ico: "tool" }) +
      row("Autorisations", "Valider avant modification", { ico: "shield" }),
  ),
];
B.C06 = [
  cell(
    "01 · Logo et en-tête commun",
    brand() + heading("Refonte accueil", "Projet · Site Natio"),
  ),
  cell(
    "02 · Compteurs compacts",
    instruments() +
      label(
        "Contexte occupé, quota restant, prochain reset ; détail au toucher",
      ),
  ),
  cell(
    "03 · Données absentes",
    row("Contexte", "Non communiqué", { ico: "file" }) +
      row("Quota et reset", "Non communiqués", { ico: "clock" }),
  ),
  cell(
    "04 · Portée explicite",
    segment(["À insérer", "Pour la conversation"]) +
      toggle("Style concis", true, { sub: "Prompt personnel actif ici" }),
  ),
  cell(
    "05 · Identité des icônes",
    row("Modèle", "Processeur", { ico: "cpu" }) +
      row("Skills", "Puzzle", { ico: "puzzle" }) +
      row("Prompts", "Document", { ico: "file" }),
  ),
  cell(
    "06 · Effets d’une relance",
    callout(
      "Tentative conservée dans l’historique. Vérifier une issue inconnue avant de répéter.",
      "warn",
      "shield",
    ),
  ),
];
export function componentBoard(id, title) {
  return `<main class="componentboard"><h1>Nora · ${esc(title)}</h1><p class="board-sub">${id} · Composants communs du Station claire · états explicitement séparés</p><div class="component-grid">${B[id].join("")}</div><footer class="component-footer">Maquette de composants réels rendus · voix principale, écrit en secours · mesures CSS de conception, sans intégration backend</footer></main>`;
}
export const flowSpecs = [
  {
    id: "F01",
    title: "Parler, agir, corriger",
    subtitle:
      "La voix lance le travail ; le clavier reprend la même intention.",
    nodes: [
      ["S003", "Accueil", "Toucher « Parler à Nora »"],
      ["S098", "Demande vocale", "« Tous les jours à 8 h… »"],
      ["S099", "Routine enregistrée", "Switch actif ; résultat visible"],
      ["S100", "Réglages rapides", "Seulement si tu veux ajuster"],
    ],
    branches: [
      "Secours écrit : S021 (échange) → S023 (clavier). Même contexte et mêmes actions que la voix.",
      "La routine est enregistrée uniquement après succès du service. Une demande complète déjà autorisée ne déclenche pas une confirmation redondante.",
    ],
  },
  {
    id: "F02",
    title: "Du projet aux résultats",
    subtitle:
      "Nora organise, délègue et vérifie ; tu ne coordonnes pas les agents.",
    nodes: [
      ["S007", "Tes projets", "Décrire le but à Nora"],
      ["S009", "Fiche du projet", "Cap et prochaine action"],
      ["S034", "Mission confiée", "Nora choisit le rôle et le modèle"],
      ["S035", "Travail délégué", "Les missions avancent"],
      ["S036", "Revue du résultat", "Reprise si un critère manque"],
    ],
    branches: [
      "Configuration manuelle en secours : S008 (projet) et S033 (rôle).",
      "S041 présente un résultat prêt ; S018 concerne un accord matériel spécifique. Un run terminé ne signifie pas que son résultat est vérifié.",
    ],
  },
  {
    id: "F03",
    title: "Routines et événements",
    subtitle:
      "Demander une automatisation, puis agir sur un résumé plutôt que remplir un assistant de configuration.",
    nodes: [
      ["S098", "Demande vocale", "Horaire et périmètre compris"],
      ["S099", "Routine enregistrée", "Résumé prêt, switch actif"],
      ["S049", "Tes automatisations", "Activer ou mettre en pause"],
      ["S037", "File d’exécution", "Respecter capacité et budgets"],
      ["S053", "Historique", "Lire le résultat de l’occurrence"],
    ],
    branches: [
      "Branche événement : S051 (déclencheur) → S052 (workflow) → S037. Secours manuel : S050 (récurrence), S054 (étape).",
      "S042 : attendre le quota ou utiliser un repli déjà autorisé. Aucun dépassement de plafond, aucun rejeu aveugle.",
    ],
  },
  {
    id: "F04",
    title: "Continuer malgré les coupures",
    subtitle: "Les exceptions ne doivent pas te faire recommencer la demande.",
    nodes: [
      ["S026", "Voix active", "Transcription et contexte"],
      ["S093", "Hors ligne", "Micro inactif, brouillon gardé"],
      ["S094", "Erreur temporaire", "Reprise bornée et sûre"],
      ["S095", "Issue inconnue", "Réconcilier avant de répéter"],
    ],
    branches: [
      "Micro refusé : S030 → S021/S023 pour continuer par écrit. Annulation explicite : S096.",
      "Changer de harness : S089 prépare un export et les écarts ; S090 prépare une restauration. La source est conservée et les effets nouveaux attendent une décision.",
    ],
  },
];
flowSpecs.push(
  {
    id: "F05",
    title: "Composer et utiliser un prompt",
    subtitle:
      "Joindre du contenu, préparer le texte, puis envoyer volontairement.",
    nodes: [
      ["S021", "Conversation", "Ouvrir les ajouts ou Prompts"],
      ["S115", "Ajouter du contenu", "Fichier, photo ou contexte"],
      ["S109", "Prompts", "Choisir dans la bibliothèque"],
      ["S112", "Insérer", "Remplir le brouillon sans envoyer"],
      ["S021", "Revenir au message", "Relire puis envoyer"],
    ],
    branches: [
      "Réglages d’exécution séparés : S116, modèle S121, prompts actifs S113 et portée S114.",
      "La voix et le clavier conservent le même brouillon et le même contexte.",
    ],
  },
  {
    id: "F06",
    title: "Comprendre le contexte et les quotas",
    subtitle:
      "Indicateurs compacts, détails inspectables et aucune donnée inventée.",
    nodes: [
      ["S021", "Conversation", "Toucher un compteur"],
      ["S117", "Contexte", "Voir la consommation et la compaction"],
      ["S118", "Quotas", "Voir les fenêtres et resets réels"],
      ["S119", "Réponse", "Fournisseur, modèle, durée, tokens"],
    ],
    branches: [
      "S123 montre les valeurs non communiquées ; ce n’est jamais un faux zéro.",
      "S120 relance une demande avec historique ; S095 réconcilie une issue inconnue avant rejeu.",
    ],
  },
);
export function flowBoard(spec, screenMap) {
  return `<main class="flowboard"><h1>Nora · ${esc(spec.title)}</h1><p class="flow-sub">${spec.id} · ${esc(spec.subtitle)}</p><div class="flow-lane">${spec.nodes.map(([id, title, action], i) => `${i ? `<div class="flow-connector">${icon("chevron", 24)}</div>` : ""}<section class="flow-node"><div class="nodehead">${esc(title)}<small>${id} · ${esc(screenMap[id]?.title ?? "")}</small></div><div class="phone-mini"><img src="/images/${id}.png" alt="Écran ${id}"></div><div class="nodeaction">${esc(action)}</div></section>`).join("")}</div>${spec.branches.map((b) => `<div class="branch">${esc(b)}</div>`).join("")}<div class="coverage-footer">Chaque écran existe en image individuelle à son format cible. Les actions sont documentées ; cette planche reste une maquette statique, pas une intégration fonctionnelle.</div></main>`;
}
