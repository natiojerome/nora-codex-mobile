import { instructionDocument } from "./instruction-document.js";
import { pageRefresh } from "./page-toolbar.js";
import { capabilityNavigation } from "./capability-navigation.js";
import { href } from "./router.js";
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
interface TeamSkill {
  name: string;
  description: string;
  instructions: string;
}
interface TeamAgent {
  id: string;
  name: string;
  role: string;
  enabled: boolean;
  skills: TeamSkill[];
  selectedSkills?: string[];
}
let team: TeamAgent[] | null = null,
  teamError = "";
const scopes: Record<string, string> = {
  system: "Système",
  user: "Profil",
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
  generation = 0,
  detailGeneration = 0;
const workspace = () =>
  state.session ? (details.get(state.session)?.workspace ?? "demo") : "demo";
const message = (e: unknown) => {
  const code = e instanceof ApiError ? e.code : "";
  return code === "BUSY_RUNS"
    ? "Une demande est en attente ou en cours. Réessaie une fois la file au repos."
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
  team = null;
  teamError = "";
  loading = false;
  busy = false;
  error = "";
  generation++;
  detailGeneration++;
}
export async function prepareSkills(id: string, render: () => void) {
  if (id !== "S151") {
    detailGeneration++;
    resetSkillEditor();
    if (overlayKind() === "skill-details") closeOverlay();
    return;
  }
  if (!state.authenticated) return;
  await loadSkills(render);
}
async function loadSkills(render: () => void) {
  detailGeneration++;
  if (overlayKind() === "skill-details") closeOverlay();
  if (state.session && !details.has(state.session)) {
    catalog = null;
    loading = false;
    error =
      "Le contexte de cette conversation n’est pas disponible. Rouvre une conversation existante.";
    render();
    return;
  }
  const ticket = ++generation,
    context = workspace();
  if (catalog?.workspace !== context) catalog = null;
  loading = true;
  team = null;
  teamError = "";
  error = "";
  render();
  const teamRead = request<{ agents: TeamAgent[] }>("/team").then(
    (value) => {
      if (ticket === generation) team = value.agents;
    },
    () => {
      if (ticket === generation)
        teamError = "Catalogue des skills de l’équipe indisponible.";
    },
  );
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
    await teamRead;
    if (ticket === generation) {
      loading = false;
      if (route().id === "S151") render();
    }
  }
}
export async function reloadSkills(render: () => void) {
  await loadSkills(render);
}
function teamRows() {
  const items = (team ?? [])
    .flatMap((agent) =>
      agent.skills.map((skill) => ({
        agent,
        skill,
        enabled:
          agent.enabled &&
          (agent.selectedSkills ?? agent.skills.map((s) => s.name)).includes(
            skill.name,
          ),
      })),
    )
    .filter(
      ({ agent, skill, enabled }) =>
        (filter === "all" || enabled === (filter === "active")) &&
        (agent.name + " " + skill.name + " " + skill.description)
          .toLocaleLowerCase("fr")
          .includes(query.toLocaleLowerCase("fr")),
    );
  return `<section class="team-skills"><h2>Skills des spécialistes</h2>${teamError ? `<p class="hint" role="status">${esc(teamError)}</p>` : items.length ? `<div class="capability-list">${items.map(({ agent, skill, enabled }) => `<button class="capability-row" data-action="skills-team-detail" data-agent="${esc(agent.id)}" data-skill="${esc(skill.name)}"><span class="capability-copy"><strong>${esc(skill.name)}</strong><small>${esc(skill.description)}</small><span class="capability-facts"><span>${esc(agent.name)}</span><span>${enabled ? "Sélectionné" : "Inactif"}</span></span></span></button>`).join("")}</div>` : loading ? "" : `<p class="hint">Aucun skill de spécialiste dans cette sélection.</p>`}</section>`;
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
  const tools = `<div id="skills-toolbar">${capabilityNavigation("S151")}<label class="field"><span>Rechercher un skill</span><input id="skill-search" type="search" value="${esc(query)}" placeholder="Nom ou description…"></label><div class="segment" aria-label="Filtrer les skills">${[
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
    `<div class="skills-heading"><span>${catalog ? catalog.items.length + " skills natifs" : ""}</span>${pageRefresh("skills-refresh", "Actualiser les skills", loading || busy)}</div>${error ? `<p class="account-error" role="alert">${esc(error)}</p>` : ""}${busy ? '<p class="skill-saving" role="status"><span class="spinner"></span> Enregistrement…</p>' : ""}<div id="skills-results">${catalog ? rows() : loading ? '<p role="status" class="empty-prompts">Découverte des skills…</p>' : ""}</div><div id="team-skills-results">${teamRows()}</div>${catalog?.warnings ? '<p class="hint">Certains fichiers n’ont pas pu être chargés ou sont hors du périmètre autorisé.</p>' : ""}${catalog?.truncated ? '<p class="hint">Affichage limité à 300 skills.</p>' : ""}`;
  return frame(meta, body, {
    title: "Skills",
    creationDisabled: !catalog || loading || busy || !!error,
    subtitle: "Méthodes de travail de l’espace",
  });
}
export function filterSkills(value: string) {
  query = value;
  const host = document.querySelector("#skills-results");
  if (host) host.innerHTML = rows();
  const teamHost = document.querySelector("#team-skills-results");
  if (teamHost) teamHost.innerHTML = teamRows();
}
export async function skillsAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "skills-team-detail") {
    const agent = team?.find((a) => a.id === target.dataset.agent),
      skill = agent?.skills.find((s) => s.name === target.dataset.skill);
    if (agent && skill)
      showOverlay(
        "skill-details",
        skill.name,
        `<p class="overlay-caption">${esc(agent.name)} · ${esc(agent.role)}</p><p>${esc(skill.description)}</p>${instructionDocument(skill.instructions)}<a class="button soft" href="${href("S150")}">Configurer l’équipe</a>`,
      );
    return;
  }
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
  if (action === "skills-detail" || action === "skills-detail-retry") {
    const read = ++detailGeneration,
      ticket = generation,
      context = catalog.workspace,
      account = state.account?.account?.id;
    showOverlay(
      "skill-details",
      item.name,
      `<p class="overlay-caption">${esc(scopes[item.scope] ?? scopes.unknown)}</p><p>${esc(item.description)}</p><p role="status" data-native-skill="${esc(item.id)}">Chargement du SKILL.md…</p>`,
    );
    const current = () =>
      read === detailGeneration &&
      ticket === generation &&
      state.authenticated &&
      account === state.account?.account?.id &&
      route().id === "S151" &&
      overlayKind() === "skill-details" &&
      !!document.querySelector('[data-native-skill="' + item.id + '"]');
    try {
      const value = await request<{ item: Skill; markdown: string }>(
        "/skills/content?workspace=" +
          encodeURIComponent(context) +
          "&id=" +
          encodeURIComponent(item.id),
      );
      if (current())
        showOverlay(
          "skill-details",
          value.item.name,
          `<p class="overlay-caption">${esc(scopes[value.item.scope] ?? scopes.unknown)}</p><p>${esc(value.item.description)}</p>${instructionDocument(value.markdown, "SKILL.md")}`,
        );
    } catch (e) {
      if (current())
        showOverlay(
          "skill-details",
          item.name,
          `<p role="alert">${esc(e instanceof ApiError && e.code === "UNSUPPORTED" ? "Ce fichier ne peut pas être affiché : format non pris en charge ou taille supérieure à 256 Kio." : message(e))}</p><button type="button" class="button soft" data-action="skills-detail-retry" data-skill="${esc(item.id)}">Réessayer</button>`,
        );
    }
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
