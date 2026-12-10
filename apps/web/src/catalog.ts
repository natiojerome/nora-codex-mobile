// Product routes only. Historical designs are not runtime fallbacks.
export interface Screen {
  id: string;
  title: string;
  domain: string;
  format: "mobile" | "tablet" | "desktop";
}
export const productScreens: Screen[] = [
  {
    id: "S159",
    title: "Données privées",
    domain: "Données privées",
    format: "mobile",
  },
  {
    id: "S160",
    title: "Saisie privée",
    domain: "Données privées",
    format: "mobile",
  },
  {
    id: "S158",
    title: "Actifs du wallet",
    domain: "Wallets",
    format: "mobile",
  },
  { id: "S157", title: "Wallets", domain: "Wallets", format: "mobile" },
  {
    id: "S156",
    title: "Outils",
    domain: "Outils et connexions",
    format: "mobile",
  },
  {
    id: "S155",
    title: "Notifications",
    domain: "Notifications",
    format: "mobile",
  },
  { id: "S154", title: "Tâches", domain: "Automatisations", format: "mobile" },
  { id: "S153", title: "Mémoire", domain: "Mémoire", format: "mobile" },
  {
    id: "S152",
    title: "Personnalité Nora",
    domain: "Réglages",
    format: "mobile",
  },
  { id: "S151", title: "Skills", domain: "Skills", format: "mobile" },
  { id: "S150", title: "Agents", domain: "Agents", format: "mobile" },
  {
    id: "S001",
    title: "Bienvenue",
    domain: "Accueil et accès",
    format: "mobile",
  },
  {
    id: "S002",
    title: "Premier démarrage",
    domain: "Accueil et accès",
    format: "mobile",
  },
  {
    id: "S003",
    title: "Aujourd’hui",
    domain: "Accueil et accès",
    format: "mobile",
  },
  {
    id: "S004",
    title: "Recherche globale",
    domain: "Accueil et accès",
    format: "mobile",
  },
  {
    id: "S006",
    title: "Menu du QG",
    domain: "Accueil et accès",
    format: "mobile",
  },
  {
    id: "S007",
    title: "Projets",
    domain: "Projets",
    format: "mobile",
  },
  { id: "S008", title: "Nouveau projet", domain: "Projets", format: "mobile" },
  { id: "S009", title: "Vue du projet", domain: "Projets", format: "mobile" },
  {
    id: "S010",
    title: "Objectifs et jalons",
    domain: "Projets",
    format: "mobile",
  },
  { id: "S011", title: "Blocages", domain: "Projets", format: "mobile" },
  {
    id: "S012",
    title: "Réglages du projet",
    domain: "Projets",
    format: "mobile",
  },
  {
    id: "S019",
    title: "Conversations",
    domain: "Conversations",
    format: "mobile",
  },
  {
    id: "S021",
    title: "Refonte accueil",
    domain: "Conversations",
    format: "mobile",
  },
  {
    id: "S037",
    title: "En cours et en file",
    domain: "File d’exécution et reprises",
    format: "mobile",
  },
  {
    id: "S039",
    title: "Détail d’un run",
    domain: "File d’exécution et reprises",
    format: "mobile",
  },
  {
    id: "S040",
    title: "Outils et journal",
    domain: "File d’exécution et reprises",
    format: "mobile",
  },
  {
    id: "S055",
    title: "Catalogue des modèles",
    domain: "Modèles, fournisseurs et coûts",
    format: "mobile",
  },
  {
    id: "S061",
    title: "MCP",
    domain: "Connexions et outils",
    format: "mobile",
  },
  {
    id: "S079",
    title: "Profil et horaires",
    domain: "Réglages et préférences",
    format: "mobile",
  },
  {
    id: "S083",
    title: "Appareils et sessions",
    domain: "Réglages et préférences",
    format: "mobile",
  },
  {
    id: "S085",
    title: "Capacités du moteur",
    domain: "Codex, capacités et portabilité",
    format: "mobile",
  },
  {
    id: "S089",
    title: "Export et changement",
    domain: "Codex, capacités et portabilité",
    format: "mobile",
  },
  { id: "S109", title: "Prompts", domain: "Prompts", format: "mobile" },
  { id: "S110", title: "Créer un prompt", domain: "Prompts", format: "mobile" },
  {
    id: "S111",
    title: "Modifier un prompt",
    domain: "Prompts",
    format: "mobile",
  },
  {
    id: "S112",
    title: "Insérer un prompt",
    domain: "Prompts",
    format: "mobile",
  },
  { id: "S113", title: "Prompts actifs", domain: "Prompts", format: "mobile" },
  {
    id: "S115",
    title: "Ajouter du contenu",
    domain: "Conversation et composeur",
    format: "mobile",
  },
  {
    id: "S116",
    title: "Réglages de conversation",
    domain: "Conversation et composeur",
    format: "mobile",
  },
  {
    id: "S121",
    title: "Choisir le modèle",
    domain: "Conversation et composeur",
    format: "mobile",
  },
  {
    id: "S122",
    title: "Conversation vide",
    domain: "Conversation et composeur",
    format: "mobile",
  },
  {
    id: "S125",
    title: "Lien expiré",
    domain: "Cas complémentaires",
    format: "mobile",
  },
  {
    id: "S128",
    title: "Menu de conversation",
    domain: "Cas complémentaires",
    format: "mobile",
  },
];
export const aliases: Record<string, string> = {
  S005: "S037",
  S013: "S037",
  S016: "S039",
  S020: "S122",
  S022: "S021",
  S023: "S021",
  S024: "S019",
  S041: "S039",
  S042: "S039",
  S060: "S055",
  S067: "S115",
  S068: "S115",
  S080: "S079",
  S081: "S079",
  S084: "S116",
  S088: "S085",
  S094: "S039",
  S095: "S039",
  S096: "S039",
  S097: "S003",
  S100: "S079",
  S114: "S109",
  S120: "S039",
  S126: "S001",
  S127: "S128",
};
export let catalog: Screen[] = [];
export const liveIds = new Set(productScreens.map((s) => s.id));
export async function loadCatalog() {
  const res = await fetch("/assets/catalog.json");
  if (!res.ok) throw Error("Les écrans ne peuvent pas être chargés.");
  const data: unknown = await res.json();
  if (
    !Array.isArray(data) ||
    data.length !== productScreens.length ||
    JSON.stringify(data) !== JSON.stringify(productScreens)
  )
    throw Error("Manifeste produit incompatible.");
  catalog = data;
}
export function screenById(id: string) {
  return productScreens.find((s) => s.id === id);
}
export function canonicalId(id: string) {
  const target = aliases[id] ?? id;
  return liveIds.has(target) ? target : "S003";
}

export const navigation = [
  ["S159", "Données privées", "shield"],
  ["S157", "Wallets", "wallet"],
  ["S154", "Tâches", "clock"],
  ["S003", "Aujourd’hui", "home"],
  ["S019", "Conversations", "book"],
  ["S007", "Projets", "folder"],
  ["S037", "File des runs", "activity"],
  ["S150", "Agents", "team"],
  ["S151", "Skills", "puzzle"],
  ["S109", "Prompts", "quote"],
  ["S153", "Mémoire", "memory"],
  ["S152", "Personnalité", "persona"],
  ["S055", "Fournisseurs", "cpu"],
  ["S061", "MCP", "plug"],
  ["S156", "Outils", "tool"],
  ["S079", "Réglages", "sliders"],
] as const;

// Contextual product actions open real overlays; they are not standalone routes.
export const fileExplorerAction = {
  label: "Fichiers",
  action: "chat-file-explorer",
  icon: "folder",
} as const;
