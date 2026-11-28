import {
  openSkillEditor,
  resetSkillEditor,
  skillEditorAction,
} from "./skills-editor.js";
import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { details } from "./conversations.js";
import { frame } from "./components.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { route } from "./router.js";
import { esc, notify } from "./ui.js";
import type { Screen } from "./catalog.js";
interface Skill {
  id: string;
  name: string;
  description: string;
  scope: string;
  enabled: boolean;
}
interface Catalog {
  workspace: string;
  revision: string;
  items: Skill[];
  warnings: number;
  truncated: boolean;
}
const scopes: Record<string, string> = {
  system: "Système",
  user: "Installation",
  repo: "Workspace",
  admin: "Administration",
  unknown: "Non précisé",
};
let catalog: Catalog | null = null,
  loading = false,
  busy = false,
  error = "",
  query = "",
  filter = "all",
  generation = 0;
const workspace = () =>
  state.session ? (details.get(state.session)?.workspace ?? "demo") : "demo";
const message = (e: unknown) => {
  const code = e instanceof ApiError ? e.code : "";
  return code === "BUSY_RUNS"
    ? "Un run attend ou s’exécute. Réessaie une fois la file au repos."
    : code === "CONFLICT"
      ? "Le catalogue a changé ailleurs. Actualise avant de modifier ce réglage."
      : code === "OUTCOME_UNKNOWN"
        ? "Le résultat de la modification est à vérifier. Actualise le catalogue avant de recommencer."
        : code === "NOT_FOUND"
          ? "Ce skill n’est plus disponible dans cet espace."
          : code === "UNAUTHENTICATED"
            ? "Reconnecte-toi pour consulter tes skills."
            : "Le catalogue n’est pas disponible. Réessaie dans un instant.";
};
export function resetSkills() {
  resetSkillEditor(!state.authenticated);
  if (overlayKind() === "skill-details") closeOverlay();
  catalog = null;
  loading = false;
  busy = false;
  error = "";
  generation++;
}
export async function prepareSkills(id: string, render: () => void) {
  if (id !== "S151") {
    resetSkillEditor();
    if (overlayKind() === "skill-details") closeOverlay();
    return;
  }
  if (!state.authenticated) return;
  await loadSkills(render);
}
async function loadSkills(render: () => void) {
  if (state.session && !details.has(state.session)) {
    catalog = null;
    loading = false;
    error =
      "Le contexte de cette conversation n’est pas disponible. Rouvre un fil existant.";
    render();
    return;
  }
  const ticket = ++generation,
    context = workspace();
  if (catalog?.workspace !== context) catalog = null;
  loading = true;
  error = "";
  render();
  try {
    const value = await request<Catalog>(
      "/skills?workspace=" + encodeURIComponent(context),
    );
    if (ticket === generation && state.authenticated) catalog = value;
  } catch (e) {
    if (ticket === generation) {
      catalog = null;
      error = message(e);
    }
  } finally {
    if (ticket === generation) {
      loading = false;
      if (route().id === "S151") render();
    }
  }
}
export async function reloadSkills(render: () => void) {
  await loadSkills(render);
}
function rows() {
  if (!catalog) return "";
  const items = catalog.items.filter(
    (item) =>
      (filter === "all" || item.enabled === (filter === "active")) &&
      (item.name + " " + item.description)
        .toLocaleLowerCase("fr")
        .includes(query.toLocaleLowerCase("fr")),
  );
  return items.length
    ? items
        .map(
          (item) =>
            `<article class="skill-row"><button class="skill-summary" data-action="skills-detail" data-skill="${item.id}"><strong>${esc(item.name)}</strong><small>${esc(item.description)}</small><span class="badge">${esc(scopes[item.scope] ?? scopes.unknown)}</span></button><button class="skill-switch" role="switch" aria-checked="${item.enabled}" aria-label="${esc(item.name)}" data-action="skills-toggle" data-skill="${item.id}" ${busy || loading || !!error ? "disabled" : ""}><span></span></button></article>`,
        )
        .join("")
    : '<p class="empty-state">Aucun skill ne correspond à ces filtres.</p>';
}
export function skillsPage(meta: Screen) {
  const tools = `<div id="skills-toolbar"><label class="field"><span>Rechercher un skill</span><input id="skill-search" type="search" value="${esc(query)}" placeholder="Nom ou description…"></label><div class="segment" aria-label="Filtrer les skills">${[
    ["all", "Tous"],
    ["active", "Actifs"],
    ["inactive", "Inactifs"],
  ]
    .map(
      ([value, label]) =>
        `<button data-action="skills-filter" data-filter="${value}" class="${filter === value ? "selected" : ""}" aria-pressed="${filter === value}">${label}</button>`,
    )
    .join("")}</div></div>`;
  const body =
    tools +
    `<div class="skills-heading"><span>${catalog ? catalog.items.length + " skills" : ""}</span><button class="button soft" data-action="skills-refresh" ${loading || busy ? "disabled" : ""}>${loading ? '<span class="spinner"></span> Chargement…' : "Actualiser"}</button></div>${error ? `<p class="account-error" role="alert">${esc(error)}</p>` : ""}${busy ? '<p class="skill-saving" role="status"><span class="spinner"></span> Enregistrement…</p>' : ""}<div id="skills-results">${catalog ? rows() : loading ? '<p role="status" class="empty-prompts">Découverte des skills…</p>' : ""}</div>${catalog?.warnings ? '<p class="hint">Certains fichiers n’ont pas pu être chargés ou sont hors du périmètre autorisé.</p>' : ""}${catalog?.truncated ? '<p class="hint">Affichage limité à 300 skills.</p>' : ""}<p class="skill-policy">Réglage de cette installation, appliqué aux prochains chargements. Les instructions déjà présentes dans un historique restent dans ce fil.</p>`;
  return frame(meta, body, {
    title: "Skills",
    creationDisabled: !catalog || loading || busy || !!error,
    subtitle: "Catalogue de l’espace courant",
  });
}
export function filterSkills(value: string) {
  query = value;
  const host = document.querySelector("#skills-results");
  if (host) host.innerHTML = rows();
}
export async function skillsAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "skills-package-open") {
    if (catalog && !busy && !loading && !error)
      openSkillEditor(
        catalog.workspace,
        state.session ? details.get(state.session)?.project?.name : undefined,
      );
    return;
  }
  if (action.startsWith("skills-package-")) {
    skillEditorAction(action);
    return;
  }
  if (action === "skills-refresh") {
    await loadSkills(render);
    return;
  }
  if (action === "skills-filter") {
    filter = ["all", "active", "inactive"].includes(target.dataset.filter ?? "")
      ? target.dataset.filter!
      : "all";
    render();
    return;
  }
  const item = catalog?.items.find((s) => s.id === target.dataset.skill);
  if (!item || !catalog) return;
  if (action === "skills-detail") {
    showOverlay(
      "skill-details",
      item.name,
      `<p class="overlay-caption">${esc(scopes[item.scope] ?? scopes.unknown)} · ${item.enabled ? "Activé" : "Désactivé"}</p><p>${esc(item.description)}</p><p class="hint">Un skill fournit des instructions. L’activer ne lance aucun script et ne donne aucun droit supplémentaire. Ses outils et dépendances doivent être disponibles.</p>`,
    );
    return;
  }
  if (action !== "skills-toggle" || busy || loading || error) return;
  const ticket = ++generation,
    context = workspace(),
    revision = catalog.revision;
  busy = true;
  error = "";
  render();
  try {
    const value = await request<Catalog>("/skills/config", "POST", {
      workspace: context,
      id: item.id,
      enabled: !item.enabled,
      revision,
    });
    if (ticket === generation && state.authenticated) {
      catalog = value;
      notify(item.enabled ? "Skill désactivé." : "Skill activé.");
    }
  } catch (e) {
    if (ticket === generation) error = message(e);
  } finally {
    if (ticket === generation) {
      busy = false;
      if (route().id === "S151") render();
    }
  }
}
