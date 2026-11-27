import type { Screen } from "./catalog.js";
import { go } from "./router.js";
const routes: Record<string, string> = {
  Conversations: "S019",
  Projets: "S007",
  Agents: "S031",
  Équipe: "S031",
  Skills: "S043",
  Prompts: "S109",
  Connexions: "S061",
  Réglages: "S079",
  Modèles: "S055",
  "Modèles et fournisseurs": "S055",
  "Tâches et routines": "S049",
  Workflows: "S052",
  "Mes tâches": "S013",
  Fichiers: "S067",
  Mémoire: "S073",
  "Nora mobile": "S009",
  "Projet Atlas": "S009",
  Quotidien: "S020",
  Recherche: "S032",
  Design: "S032",
  Modèle: "S121",
  "Modèle par défaut": "S121",
  Outils: "S066",
  Autorisations: "S064",
  Permissions: "S064",
  Portée: "S114",
  Contexte: "S117",
  "Contexte du projet": "S117",
  "Lire un skill": "S044",
  "Bibliothèque de skills": "S043",
};
export function preview(meta: Screen) {
  return meta.html
    .replace('class="app ', 'class="app preview-mode ')
    .replace('class="responsive"', 'class="responsive preview-mode"');
}
export function bindPreview(root: HTMLElement, meta: Screen) {
  const frame = root.querySelector(".app,.responsive");
  if (!frame) return;
  const badge = document.createElement("aside");
  badge.className = "preview-label";
  badge.innerHTML =
    '<strong>Aperçu</strong><small>Données d’exemple</small><button data-action="exit-preview">Mode réel</button>';
  frame.append(badge);
  for (const el of root.querySelectorAll<HTMLElement>(".row,.sidebar button")) {
    const label = (
      el.querySelector("strong")?.textContent ??
      el.textContent ??
      ""
    ).trim();
    const target = routes[label];
    if (target) {
      el.dataset.go = target;
      el.tabIndex = 0;
      el.setAttribute("role", "link");
    }
  }
  root
    .querySelectorAll<HTMLElement>(".navbar button")
    .forEach((b, i) => (b.dataset.go = ["S003", "S007", "S037"][i]!));
  root.querySelectorAll<HTMLElement>(".topbar .iconbutton").forEach((b) => {
    const label = b.getAttribute("aria-label");
    if (label === "Retour") b.dataset.action = "back";
    else if (label === "Nouvelle conversation") b.dataset.go = "S122";
    else if (label === "Menu" || label === "Plus d’options")
      b.dataset.go = meta.id === "S021" ? "S128" : "S006";
    else if (label === "Recherche") b.dataset.go = "S004";
  });
  root
    .querySelectorAll<HTMLElement>(".compose-options button")
    .forEach((b, i) => (b.dataset.go = ["S121", "S109", "S116"][i]!));
  root.querySelectorAll<HTMLElement>(".composer button").forEach((b) => {
    const label = b.getAttribute("aria-label");
    if (label === "Ajouter du contenu") b.dataset.go = "S115";
    else if (label === "Parler à Nora") b.dataset.go = "S026";
  });
  root
    .querySelectorAll<HTMLElement>(".instrument")
    .forEach((b, i) => (b.dataset.go = i === 0 ? "S117" : "S118"));
  const labelRoutes: Record<string, string> = {
    "Créer un prompt": "S110",
    Modifier: "S111",
    Insérer: "S112",
    "Insérer dans le brouillon": "S021",
    "Parler à Nora": "S026",
    "Écrire à Nora": "S021",
    "Écrire · secours": "S023",
    "Continuer par écrit": "S021",
    Enregistrer: "S009",
    "Créer une branche": "S024",
    Reprendre: "S021",
    "Préparer avec Nora": "S002",
    "Démarrer la voix": "S026",
    "Parler dans ce contexte": "S026",
    Terminé: "S021",
  };
  for (const b of root.querySelectorAll<HTMLElement>("button")) {
    const label = (b.textContent ?? "").trim();
    if (!b.dataset.go && !b.dataset.action && labelRoutes[label])
      b.dataset.go = labelRoutes[label]!;
    if (!b.dataset.go && !b.dataset.action) {
      b.dataset.action = "unavailable";
      b.title = "Aperçu : service non raccordé. Aucun changement réel.";
    }
  }
  // Every intended journey remains accessible, including views without a backend yet.
  if (meta.destinations.length) {
    const panel = document.createElement("section");
    panel.className = "preview-destinations";
    panel.innerHTML = "<h2>Parcours de cet écran</h2>";
    for (const d of meta.destinations) {
      const b = document.createElement("button");
      b.className = "button soft";
      b.dataset.go = d.to;
      b.textContent = d.title;
      panel.append(b);
    }
    root.querySelector(".content,.responsive-body")?.append(panel);
  }
  root
    .querySelectorAll("input,textarea,select")
    .forEach((el) =>
      el.setAttribute(
        "aria-description",
        "Aperçu visuel : les modifications ne sont pas enregistrées dans un service.",
      ),
    );
}
export function previewGo(id: string) {
  go(id, { design: "1" });
}
