import {
  localMcpCard,
  localMcpMatches,
  type LocalMcpModule,
} from "./local-mcps.js";
import { pageRefresh } from "./page-toolbar.js";
import { capabilityNavigation } from "./capability-navigation.js";
import { assistantName } from "./assistant.js";
import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { route } from "./router.js";
import { esc, notify } from "./ui.js";
import { icon } from "./design-kit.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
interface Tool {
  name: string;
  description: string;
  readOnly: boolean | null;
  digest: string;
  access: "read" | "write" | null;
  alias: string;
}
export interface McpSummary {
  required?: boolean;
  managedService?: string;
  configured?: boolean;
  id: string;
  name: string;
  url: string;
  auth: "none" | "bearer" | "oauth";
  clientId?: string | null;
  version: number;
  enabled: boolean;
  projectIds: string[] | null;
  status: string;
  error: string | null;
  tools: number;
  allowedTools: number;
  truncated: boolean;
  checkedAt: string | null;
}
interface Detail extends McpSummary {
  toolDetails: Tool[];
  authorizationUrl?: string;
}
interface Draft {
  name: string;
  url: string;
  auth: McpSummary["auth"];
  token: string;
  clientId: string;
  enabled: boolean;
  projectIds: string[] | null;
  grants: Map<string, Tool>;
}
interface Dialog {
  mode: "create" | "manage" | "delete" | "projects";
  item: Detail | null;
  draft: Draft;
  operationId: string;
  owner: string;
  location: string;
  busy: boolean;
  busyLabel: string;
  error: string;
  query: string;
  pages: number;
  projects: { id: string; name: string }[];
  projectCursor: string | null;
  projectLoading: boolean;
  projectGeneration: number;
  configurationOpen: boolean;
  projectNames: Map<string, string>;
}
let query = "",
  filter = "all";
let localItems: LocalMcpModule[] = [];
let items: McpSummary[] = [],
  loading = false,
  issue = "",
  generation = 0,
  dialog: Dialog | null = null;
const labels: Record<string, string> = {
  connected: "Connecté",
  auth_required: "À reconnecter",
  disconnected: "À connecter",
  error: "À vérifier",
};
const message = (e: unknown) =>
  e instanceof ApiError
    ? ({
        MCP_REQUIRED:
          "Ce service est essentiel à Nora et doit rester connecté.",
        MCP_CONFLICT:
          "La connexion a changé. Actualise ses réglages avant d’enregistrer.",
        MCP_INVALID: "Vérifie l’URL, l’authentification et les champs saisis.",
        MCP_DENIED:
          "Destination ou accès refusé. Utilise l’URL HTTPS publique directe du serveur MCP.",
        MCP_LIMIT:
          "Limite atteinte :24 serveurs et300 outils découverts par serveur.",
        MCP_AUTH_REQUIRED:
          "L’accès doit être rétabli. Vérifie la clé ou reconnecte ton compte OAuth.",
        MCP_OAUTH_EXPIRED:
          "Cette autorisation a expiré ou a déjà été utilisée. Recommence la connexion.",
        MCP_NOT_FOUND: "Cette connexion n’existe plus dans ce profil.",
        MCP_UNAVAILABLE:
          "Le serveur MCP est indisponible ou ne répond pas au protocole attendu.",
      }[e.code ?? ""] ?? e.message)
    : "La connexion MCP n’a pas pu être confirmée.";
const active = (d: Dialog) =>
  dialog === d &&
  state.authenticated &&
  d.owner === state.account?.account?.id &&
  d.location === location.pathname + location.search &&
  overlayKind() === "remote-mcp" &&
  !!document.querySelector<HTMLDialogElement>("#settings")?.open;
export function closeRemoteMcp() {
  dialog = null;
  if (overlayKind() === "remote-mcp") closeOverlay();
}
export function resetRemoteMcp() {
  generation++;
  items = [];
  localItems = [];
  query = "";
  filter = "all";
  loading = false;
  issue = "";
  closeRemoteMcp();
}
async function load(render: () => void) {
  const ticket = ++generation,
    owner = state.account?.account?.id;
  loading = true;
  issue = "";
  render();
  try {
    const [remote, local] = await Promise.allSettled([
      request<{ items: McpSummary[] }>("/mcp/connections"),
      request<{ items: LocalMcpModule[] }>("/mcp/local"),
    ]);
    if (ticket === generation && owner === state.account?.account?.id) {
      items = remote.status === "fulfilled" ? remote.value.items : [];
      localItems = local.status === "fulfilled" ? local.value.items : [];
      issue = [
        remote.status === "rejected" ? message(remote.reason) : "",
        local.status === "rejected"
          ? "Catalogue des modules MCP locaux indisponible."
          : "",
      ]
        .filter(Boolean)
        .join(" ");
    }
  } finally {
    if (ticket === generation) {
      loading = false;
      if (route().id === "S061") render();
    }
  }
}
export async function prepareRemoteMcp(id: string, render: () => void) {
  if (id !== "S061") {
    generation++;
    closeRemoteMcp();
    return;
  }
  if (!state.authenticated || !state.account?.mcpConnections) return;
  const owner = state.account.account?.id;
  let outcome: { result?: string; connectionId?: string; at?: number } | null =
    null;
  try {
    const key = "nora-mcp-oauth:" + owner;
    outcome = JSON.parse(sessionStorage.getItem(key) ?? "null");
    sessionStorage.removeItem(key);
  } catch {}
  await load(render);
  if (
    owner !== state.account?.account?.id ||
    !state.authenticated ||
    route().id !== "S061"
  )
    return;
  if (
    outcome &&
    typeof outcome.at === "number" &&
    Date.now() - outcome.at < 60000
  ) {
    notify(
      outcome.result === "ok"
        ? "Compte MCP connecté. Choisis maintenant ses outils."
        : "Autorisation MCP à vérifier. Rouvre la connexion pour réessayer.",
    );
    if (
      outcome.result === "ok" &&
      items.some((i) => i.id === outcome?.connectionId)
    ) {
      const target = document.createElement("button");
      target.dataset.mcp = outcome.connectionId;
      await remoteMcpAction("mcp-open", target, render);
    }
  }
}
export function managedConnection(service: string) {
  return items.find((item) => item.managedService === service);
}
const serviceIcons: Record<string, string> = {
  projects: "folder",
  memory: "memory",
  conversations: "book",
  vault: "lock",
};
function connectionCard(item: McpSummary) {
  const status = !item.enabled
    ? "Suspendu"
    : (labels[item.status] ?? "À vérifier");
  const repair =
    item.managedService &&
    (!item.configured || item.status === "auth_required");
  return `<article class="card mcp-service connection-service ${item.required ? "mcp-required" : ""}" data-service="${esc(item.managedService ?? item.id)}"><button class="mcp-card-open" data-action="mcp-open" data-mcp="${esc(item.id)}" aria-label="Gérer ${esc(item.name)}"><span class="capability-symbol">${icon(serviceIcons[item.managedService ?? ""] ?? "plug", 22)}</span><span class="mcp-card-copy"><strong class="mcp-card-name">${esc(item.name)}</strong><span class="connection-service-heading"><span class="badge ${item.status === "connected" && item.enabled ? "" : "warn"}">${item.enabled && item.status === "connected" && item.tools > 0 && !item.allowedTools ? "Connexion prête · aucun outil autorisé" : esc(status)}</span><span class="mcp-service-facts" title="Outils autorisés sur les outils découverts">${item.allowedTools}/${item.tools}${item.truncated ? "+" : ""} outils</span>${item.required ? `<span class="mcp-essential-mark" title="Service essentiel">${icon("lock", 13)}<span class="sr-only">Service essentiel</span></span>` : ""}</span></span>${icon("chevron", 16)}</button>${repair ? `<button class="button text mcp-card-repair" data-action="connection-manage" data-service="${esc(item.managedService)}" data-connected="${!!item.configured}">Reconnecter</button>` : ""}</article>`;
}
const searchable = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("fr");
function resultRows() {
  const selected = items.filter(
    (item) =>
      (filter === "all" ||
        (filter === "essential" ? !!item.required : !item.required)) &&
      searchable(item.name + " " + item.url).includes(searchable(query.trim())),
  );
  const selectedLocal = localItems.filter(
    (item) => filter !== "essential" && localMcpMatches(item, query),
  );
  const count = selected.length + selectedLocal.length;
  return `<div class="capability-summary"><p class="capability-count" role="status">${count} serveur${count > 1 ? "s" : ""}</p></div>${count ? `<div class="connection-services">${selected.map(connectionCard).join("")}${selectedLocal.map(localMcpCard).join("")}</div>` : !loading && !issue ? '<p class="empty-state">Aucun serveur dans cette sélection.</p>' : ""}`;
}
export function remoteMcpToolbar() {
  return `<div id="capability-toolbar">${capabilityNavigation("S061")}<label class="field"><span class="sr-only">Rechercher un serveur MCP</span><input id="mcp-server-search" type="search" value="${esc(query)}" placeholder="Nom ou adresse du serveur…"></label><div class="segment" aria-label="Filtrer les serveurs MCP">${[
    ["all", "Tous"],
    ["essential", "Essentiels"],
    ["optional", "Facultatifs"],
  ]
    .map(
      ([value, label]) =>
        `<button data-action="mcp-filter" data-filter="${value}" class="${filter === value ? "selected" : ""}" aria-pressed="${filter === value}">${label}</button>`,
    )
    .join("")}</div></div>`;
}
export function remoteMcpSection() {
  if (!state.account?.mcpConnections)
    return '<p class="account-error" role="alert">La gestion des serveurs MCP est indisponible. Actualise la page.</p>';
  return `${pageRefresh("mcp-list-refresh", "Actualiser les serveurs MCP", loading)}<section class="remote-mcp-section">${loading ? '<p role="status"><span class="spinner"></span> Chargement des serveurs…</p>' : ""}${issue ? `<p class="account-error" role="alert">${esc(issue)}</p>` : ""}<div id="mcp-results">${resultRows()}</div></section>`;
}

const choices = (value: string) =>
  [
    ["none", "Accès public"],
    ["bearer", "Clé Bearer"],
    ["oauth", "Compte OAuth"],
  ]
    .map(
      ([id, label]) =>
        `<option value="${id}" ${value === id ? "selected" : ""}>${label}</option>`,
    )
    .join("");
function filteredTools(d: Dialog) {
  return (d.item?.toolDetails ?? []).filter((t) =>
    (t.name + " " + t.description)
      .toLocaleLowerCase("fr")
      .includes(d.query.trim().toLocaleLowerCase("fr")),
  );
}
function toolRows(d: Dialog) {
  const filtered = filteredTools(d),
    visible = filtered.slice(0, d.pages * 60);
  const allSelected = filtered.every((t) => d.draft.grants.has(t.name));
  const anySelected = filtered.some((t) => d.draft.grants.has(t.name));
  return `<p class="hint mcp-grant-count" role="status">${d.draft.grants.size} autorisé(s) · ${filtered.length} résultat(s)</p><div class="mcp-selection-actions" role="group" aria-label="Sélection des outils"><button type="button" class="button soft" data-action="mcp-tools-all" ${d.busy || !filtered.length || allSelected ? "disabled" : ""}>${d.query.trim() ? "Cocher les résultats" : "Tout cocher"}</button><button type="button" class="button soft" data-action="mcp-tools-none" ${d.busy || !anySelected ? "disabled" : ""}>${d.query.trim() ? "Décocher les résultats" : "Tout décocher"}</button></div><fieldset class="mcp-tool-choices" ${d.busy ? "disabled" : ""} aria-label="Outils autorisés">${visible.map((t) => `<label class="mcp-tool-choice"><input type="checkbox" name="grant" value="${esc(t.name)}" ${d.draft.grants.has(t.name) ? "checked" : ""}><span><strong>${esc(t.name)}</strong><small>${esc(t.description)}</small><span class="badge ${t.readOnly === true ? "" : "warn"}">${t.readOnly === true ? "Lecture déclarée" : "Action"}</span></span></label>`).join("")}</fieldset>${filtered.length > visible.length ? `<div class="catalog-pager"><span>${visible.length} sur ${filtered.length}</span><button type="button" class="button soft" data-action="mcp-more-tools">Afficher60 autres outils</button></div>` : ""}${!filtered.length ? '<p class="hint">Aucun outil dans cette sélection.</p>' : ""}`;
}
export function renderRemoteMcp() {
  const d = dialog;
  if (!d) return;
  if (
    d.owner !== state.account?.account?.id ||
    !state.authenticated ||
    d.location !== location.pathname + location.search
  ) {
    closeRemoteMcp();
    return;
  }
  let body = "",
    toolbar = "",
    footer = "";
  if (d.mode === "delete")
    body = `<p>Retirer ${esc(d.item?.name)} de ce profil ?</p><p class="hint">Les clés sont supprimées de Nora. Les autorisations accordées chez le fournisseur ne sont pas révoquées. Un appel déjà parti peut se terminer.</p><form id="remote-mcp-form"><button class="button primary danger" ${d.busy ? "disabled" : ""}>${d.busy ? "Suppression…" : "Supprimer la connexion"}</button></form>`;
  else if (d.mode === "projects") {
    toolbar = `<label class="field"><span class="sr-only">Rechercher un projet</span><input id="mcp-project-search" type="search" value="${esc(d.query)}" placeholder="Rechercher un projet…"></label>`;
    body = `<fieldset class="thread-project-choices" aria-label="Projets autorisés">${d.projects.map((p) => `<label class="thread-project-choice"><input type="checkbox" name="mcp-project" value="${p.id}" ${d.draft.projectIds?.includes(p.id) ? "checked" : ""}><span>${esc(p.name)}</span></label>`).join("")}</fieldset>${d.projectLoading ? '<p role="status"><span class="spinner"></span> Chargement…</p>' : ""}${d.projectCursor ? '<div class="catalog-pager"><button class="button soft" data-action="mcp-more-projects">Charger la suite</button></div>' : ""}${!d.projectLoading && !d.projects.length ? '<p class="hint">Aucun projet trouvé.</p>' : ""}`;
    footer =
      '<button class="button primary" data-action="mcp-projects-back">Revenir aux accès</button>';
  } else {
    const create = d.mode === "create",
      draft = d.draft,
      managed = d.item?.managedService;
    if (!create)
      toolbar = `<label class="field"><span class="sr-only">Rechercher un outil MCP</span><input id="mcp-tool-search" type="search" placeholder="Filtrer les outils…" value="${esc(d.query)}"></label>`;
    body = `<form id="remote-mcp-form" class="data-form">${create ? "" : `<details class="mcp-configuration" ${d.configurationOpen ? "open" : ""}><summary>Connexion et authentification</summary><div>`}<label class="field"><span>Nom du serveur</span><input name="name" required maxlength="80" value="${esc(draft.name)}" ${d.busy || managed ? "disabled" : ""}></label>${create ? `<label class="field"><span>URL du serveur MCP</span><input name="url" type="url" required maxlength="2048" placeholder="https://service.example/mcp" value="${esc(draft.url)}" ${d.busy ? "disabled" : ""}></label><p class="hint">Serveur distant Streamable HTTP. Les commandes locales stdio se raccordent séparément.</p>` : `<p class="mcp-endpoint">${esc(d.item?.url)}</p>`}<label class="field"><span>Authentification</span><select name="auth" ${d.busy || managed ? "disabled" : ""}>${choices(draft.auth)}</select></label>${draft.auth === "bearer" && !managed ? `<label class="field"><span>${create ? "Clé d’accès" : "Nouvelle clé · facultative"}</span><input name="token" type="password" autocomplete="off" maxlength="8192" value="${esc(draft.token)}" ${create ? "required" : ""} ${d.busy ? "disabled" : ""}></label><p class="hint">La clé reste côté serveur. Son remplacement retire les outils autorisés pour vérification.</p>` : ""}${draft.auth === "oauth" && !managed ? `<label class="field"><span>Client ID OAuth · facultatif</span><input name="clientId" autocomplete="off" maxlength="500" value="${esc(draft.clientId)}" ${d.busy ? "disabled" : ""}></label><p class="hint">Laisse vide si le fournisseur accepte l’enregistrement automatique de Nora.</p>` : ""}${managed ? '<p class="hint">Clé liée à ton compte Nora. Son remplacement se gère depuis l’accès du compte.</p>' : ""}${create ? "" : "</div></details>"}${!create ? `<label class="checkrow"><input name="enabled" type="checkbox" ${draft.enabled ? "checked" : ""} ${d.busy || d.item?.required ? "disabled" : ""}>Connexion active${d.item?.required ? " · Obligatoire" : ""}</label>${managed ? `<p class="hint">${d.item?.required ? "La connexion de ce service essentiel reste active. Les autorisations ci-dessous concernent uniquement les outils du modèle." : "La suspension arrête les accès de ce service. Les autorisations ci-dessous concernent les outils du modèle."}</p>` : ""}<label class="field"><span>Portée des outils</span><select name="scope" ${d.busy ? "disabled" : ""}><option value="all" ${draft.projectIds === null ? "selected" : ""}>Tout ce profil</option><option value="projects" ${draft.projectIds !== null ? "selected" : ""}>Projets choisis</option></select></label>${draft.projectIds !== null ? `<button class="button soft" type="button" data-action="mcp-projects" ${d.busy ? "disabled" : ""}>${icon("folder", 16)}${draft.projectIds.length} projet(s) sélectionné(s)</button>` : ""}<div class="mcp-access-heading"><h3>Outils pour ${esc(assistantName())}</h3><button type="button" class="iconbutton paper" data-action="mcp-refresh" aria-label="Découvrir les outils" ${d.busy ? "disabled" : ""}>${icon("refresh", 18)}</button></div><p class="hint">Les actions suivent le mode d’exécution du fil. « Lecture déclarée » reste une indication du serveur.</p>${d.item?.truncated ? '<p class="hint">Catalogue partiel :300outils/10pages au maximum.</p>' : ""}<div id="mcp-tools-results">${toolRows(d)}</div>` : '<p class="hint">Aucun outil n’est autorisé avant ta sélection.</p>'}<button class="button primary" ${d.busy ? "disabled" : ""}>${d.busy ? '<span class="spinner"></span> ' + esc(d.busyLabel || "Chargement…") : create ? "Connecter et découvrir" : "Enregistrer les accès"}</button></form>${!create ? `<div class="mcp-management-actions"><button class="button soft" data-action="mcp-reconnect" ${d.busy ? "disabled" : ""}>${d.item?.auth === "oauth" ? "Reconnecter le compte OAuth" : "Vérifier la connexion"}</button>${managed ? `<button class="button soft" data-action="connection-manage" data-service="${esc(managed)}" data-connected="${!!d.item?.configured}">Gérer l’accès du compte</button>` : `<button class="button text danger" data-action="mcp-delete" ${d.busy ? "disabled" : ""}>Supprimer</button>`}</div>` : ""}`;
  }
  showOverlay(
    "remote-mcp",
    d.mode === "create"
      ? "Ajouter un serveur MCP"
      : d.mode === "projects"
        ? "Choisir les projets"
        : d.mode === "delete"
          ? "Supprimer la connexion"
          : (d.item?.name ?? "Connexion MCP"),
    body +
      (d.error
        ? `<p class="account-error" role="alert">${esc(d.error)}</p>${d.mode === "manage" && d.item ? '<button class="button soft" data-action="mcp-reread">Recharger les réglages enregistrés</button><p class="hint">Ce chargement remplace le formulaire actuel.</p>' : ""}`
        : ""),
    {
      toolbar,
      footer,
      leading:
        d.mode === "projects"
          ? '<button class="iconbutton" data-action="mcp-projects-back" aria-label="Retour aux accès">' +
            icon("back", 18) +
            "</button>"
          : "",
    },
  );
}
function applyItem(d: Dialog, item: Detail) {
  d.item = item;
  d.mode = "manage";
  d.draft = {
    name: item.name,
    url: item.url,
    auth: item.auth,
    token: "",
    clientId: item.clientId ?? "",
    enabled: item.enabled,
    projectIds: item.projectIds ? [...item.projectIds] : null,
    grants: new Map(
      item.toolDetails.filter((t) => t.access).map((t) => [t.name, t]),
    ),
  };
  d.query = "";
  d.pages = 1;
}
function makeDialog(): Dialog {
  return {
    mode: "create",
    item: null,
    draft: {
      name: "",
      url: "",
      auth: "none",
      token: "",
      clientId: "",
      enabled: true,
      projectIds: null,
      grants: new Map(),
    },
    operationId: crypto.randomUUID(),
    owner: state.account?.account?.id ?? "",
    location: location.pathname + location.search,
    busy: false,
    busyLabel: "",
    error: "",
    query: "",
    pages: 1,
    projects: [],
    projectCursor: null,
    projectLoading: false,
    projectGeneration: 0,
    configurationOpen: false,
    projectNames: new Map(),
  };
}
async function projects(d: Dialog, more = false) {
  const ticket = ++d.projectGeneration,
    query = d.query;
  d.projectLoading = true;
  d.error = "";
  renderRemoteMcp();
  try {
    const page = await request<{
      items: { id: string; name: string }[];
      nextCursor: string | null;
    }>(
      "/projects?limit=30" +
        (d.query ? "&query=" + encodeURIComponent(d.query) : "") +
        (more && d.projectCursor
          ? "&cursor=" + encodeURIComponent(d.projectCursor)
          : ""),
    );
    if (
      !active(d) ||
      ticket !== d.projectGeneration ||
      query !== d.query ||
      d.mode !== "projects"
    )
      return;
    d.projects = more
      ? [
          ...new Map(
            [...d.projects, ...page.items].map((p) => [p.id, p]),
          ).values(),
        ]
      : page.items;
    d.projectCursor = page.nextCursor;
    for (const p of page.items) d.projectNames.set(p.id, p.name);
  } catch (e) {
    if (active(d)) d.error = message(e);
  } finally {
    if (ticket === d.projectGeneration) {
      d.projectLoading = false;
      if (active(d)) renderRemoteMcp();
    }
  }
}
export function remoteMcpInput(target: HTMLElement, change = false) {
  if (target instanceof HTMLInputElement && target.id === "mcp-server-search") {
    query = target.value;
    const host = document.querySelector("#mcp-results");
    if (host) host.innerHTML = resultRows();
    return;
  }
  const d = dialog;
  if (!d || !active(d) || d.busy) return;
  const el = target as HTMLInputElement | HTMLSelectElement;
  if (el.id === "mcp-tool-search") {
    d.query = el.value;
    d.pages = 1;
    const host = document.querySelector("#mcp-tools-results");
    if (host) host.innerHTML = toolRows(d);
    return;
  }
  if (el.id === "mcp-project-search") {
    d.query = el.value;
    void projects(d);
    return;
  }
  if (el.name === "grant") {
    const t = d.item?.toolDetails.find((t) => t.name === el.value);
    if (t) {
      if ((el as HTMLInputElement).checked) d.draft.grants.set(t.name, t);
      else d.draft.grants.delete(t.name);
    }
    const count = document.querySelector("#mcp-tools-results .mcp-grant-count");
    if (count)
      count.textContent =
        d.draft.grants.size +
        " autorisé(s) · " +
        filteredTools(d).length +
        " résultat(s)";
    const filtered = filteredTools(d);
    const all = document.querySelector<HTMLButtonElement>(
      '[data-action="mcp-tools-all"]',
    );
    const none = document.querySelector<HTMLButtonElement>(
      '[data-action="mcp-tools-none"]',
    );
    if (all)
      all.disabled =
        !filtered.length || filtered.every((t) => d.draft.grants.has(t.name));
    if (none) none.disabled = !filtered.some((t) => d.draft.grants.has(t.name));
    return;
  }
  if (el.name === "mcp-project") {
    if ((el as HTMLInputElement).checked)
      d.draft.projectIds = [
        ...new Set([...(d.draft.projectIds ?? []), el.value]),
      ];
    else
      d.draft.projectIds =
        d.draft.projectIds?.filter((id) => id !== el.value) ?? [];
    return;
  }
  if (["name", "url", "token", "clientId"].includes(el.name))
    d.draft[el.name as "name" | "url" | "token" | "clientId"] = el.value;
  if (el.name === "enabled" && !d.item?.required)
    d.draft.enabled = (el as HTMLInputElement).checked;
  if (el.name === "scope") d.draft.projectIds = el.value === "all" ? null : [];
  if (el.name === "auth") {
    if (d.draft.auth !== el.value) {
      d.draft.token = "";
      d.draft.clientId = "";
    }
    d.draft.auth = el.value as McpSummary["auth"];
  }
  if (change && ["scope", "auth"].includes(el.name)) renderRemoteMcp();
}
export async function remoteMcpAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "mcp-filter") {
    filter = ["all", "essential", "optional"].includes(
      target.dataset.filter ?? "",
    )
      ? target.dataset.filter!
      : "all";
    render();
    return;
  }
  if (action === "mcp-list-refresh") {
    await load(render);
    return;
  }
  if (action === "mcp-add") {
    dialog = makeDialog();
    renderRemoteMcp();
    return;
  }
  if (action === "mcp-open") {
    const d = makeDialog();
    dialog = d;
    d.mode = "manage";
    d.busy = true;
    d.busyLabel = "Chargement…";
    renderRemoteMcp();
    try {
      const item = await request<Detail>(
        "/mcp/connections/" + target.dataset.mcp,
      );
      if (active(d)) applyItem(d, item);
    } catch (e) {
      if (active(d)) d.error = message(e);
    } finally {
      d.busy = false;
      if (active(d)) renderRemoteMcp();
    }
    return;
  }
  const d = dialog;
  if (!d || !active(d) || d.busy) return;
  if (action === "mcp-reread" && d.item) {
    d.busy = true;
    renderRemoteMcp();
    try {
      const item = await request<Detail>("/mcp/connections/" + d.item.id);
      if (active(d)) {
        applyItem(d, item);
        d.error = "";
      }
    } catch (e) {
      if (active(d)) d.error = message(e);
    } finally {
      d.busy = false;
      if (active(d)) renderRemoteMcp();
    }
    return;
  }
  if (
    d.mode === "manage" &&
    (action === "mcp-tools-all" || action === "mcp-tools-none")
  ) {
    for (const tool of filteredTools(d)) {
      if (action === "mcp-tools-all") d.draft.grants.set(tool.name, tool);
      else d.draft.grants.delete(tool.name);
    }
    const host = document.querySelector("#mcp-tools-results");
    if (host) host.innerHTML = toolRows(d);
    return;
  }
  if (action === "mcp-more-tools") {
    d.pages++;
    renderRemoteMcp();
    return;
  }
  if (action === "mcp-projects") {
    d.mode = "projects";
    d.query = "";
    d.projects = [];
    await projects(d);
    return;
  }
  if (action === "mcp-more-projects" && !d.projectLoading) {
    await projects(d, true);
    return;
  }
  if (action === "mcp-projects-back") {
    d.mode = "manage";
    d.query = "";
    renderRemoteMcp();
    return;
  }
  if (action === "mcp-delete") {
    d.mode = "delete";
    renderRemoteMcp();
    return;
  }
  if (action === "mcp-refresh" || action === "mcp-reconnect") {
    if (!d.item) return;
    d.busy = true;
    d.busyLabel = "Découverte…";
    d.error = "";
    renderRemoteMcp();
    try {
      const draftBefore = d.draft,
        queryBefore = d.query;
      const result = await request<Detail>(
        "/mcp/connections/" +
          d.item.id +
          (action === "mcp-reconnect" && d.item.auth === "oauth"
            ? "/oauth"
            : "/refresh"),
        "POST",
        { expectedVersion: d.item.version },
      );
      if (!active(d)) return;
      applyItem(d, result);
      if (action === "mcp-refresh" && !result.authorizationUrl) {
        d.draft = {
          ...draftBefore,
          grants: new Map(
            [...draftBefore.grants].filter(([name, t]) =>
              result.toolDetails.some(
                (next) => next.name === name && next.digest === t.digest,
              ),
            ),
          ),
        };
        d.query = queryBefore;
      }
      if (result.authorizationUrl) {
        location.assign(result.authorizationUrl);
        return;
      }
      if (result.status !== "connected")
        d.error = "Connexion non confirmée. Vérifie son accès puis réessaie.";
      await load(render);
    } catch (e) {
      if (active(d)) d.error = message(e);
    } finally {
      d.busy = false;
      if (active(d)) renderRemoteMcp();
    }
  }
}
export async function submitRemoteMcp(
  _form: HTMLFormElement,
  render: () => void,
) {
  const d = dialog;
  if (!d || !active(d) || d.busy) return;
  d.busy = true;
  d.busyLabel =
    d.mode === "create"
      ? "Connexion…"
      : d.mode === "delete"
        ? "Suppression…"
        : "Enregistrement…";
  d.error = "";
  const secret = d.draft.token;
  d.draft.token = "";
  renderRemoteMcp();
  try {
    if (d.mode === "delete" && d.item) {
      await request("/mcp/connections/" + d.item.id, "DELETE", {
        expectedVersion: d.item.version,
      });
      if (active(d)) closeRemoteMcp();
      notify("Connexion MCP supprimée.");
    } else if (d.mode === "create") {
      const item = await request<Detail>("/mcp/connections", "POST", {
        operationId: d.operationId,
        name: d.draft.name,
        url: d.draft.url,
        auth: d.draft.auth,
        ...(secret ? { token: secret } : {}),
        ...(d.draft.clientId ? { clientId: d.draft.clientId } : {}),
      });
      if (!active(d)) return;
      applyItem(d, item);
      const result = await request<Detail>(
        "/mcp/connections/" + item.id + "/refresh",
        "POST",
        { expectedVersion: item.version },
      );
      if (!active(d)) return;
      applyItem(d, result);
      if (result.authorizationUrl) {
        location.assign(result.authorizationUrl);
        return;
      }
      if (result.status !== "connected")
        d.error =
          "Serveur enregistré, mais connexion non confirmée. Vérifie l’authentification.";
    } else if (d.item) {
      const credentialsChanged =
        !!secret ||
        d.draft.auth !== d.item.auth ||
        d.draft.clientId !== (d.item.clientId ?? "");
      const body = {
        expectedVersion: d.item.version,
        name: d.draft.name,
        enabled: d.draft.enabled,
        projectIds: d.draft.projectIds,
        ...(credentialsChanged
          ? {
              auth: d.draft.auth,
              ...(secret ? { token: secret } : {}),
              ...(d.draft.clientId !== (d.item.clientId ?? "")
                ? { clientId: d.draft.clientId || null }
                : {}),
            }
          : {
              grants: [...d.draft.grants.values()].map((t) => ({
                name: t.name,
                digest: t.digest,
                access: t.readOnly === true ? "read" : "write",
              })),
            }),
      };
      const result = await request<Detail>(
        "/mcp/connections/" + d.item.id,
        "PATCH",
        body,
      );
      if (!active(d)) return;
      applyItem(d, result);
      notify(
        credentialsChanged
          ? "Authentification modifiée. Reconnecte le serveur et revalide ses outils."
          : "Accès MCP enregistrés.",
      );
    }
    if (
      d.owner === state.account?.account?.id &&
      state.authenticated &&
      route().id === "S061"
    )
      await load(render);
  } catch (e) {
    if (active(d)) {
      d.error = message(e);
      if (d.mode === "create") {
        try {
          const saved = await request<Detail>(
            "/mcp/connections/" + d.operationId,
          );
          if (!active(d)) return;
          applyItem(d, saved);
          const recovered = await request<Detail>(
            "/mcp/connections/" + saved.id + "/refresh",
            "POST",
            { expectedVersion: saved.version },
          );
          if (!active(d)) return;
          applyItem(d, recovered);
          if (recovered.authorizationUrl) {
            location.assign(recovered.authorizationUrl);
            return;
          }
          d.error =
            recovered.status === "connected"
              ? ""
              : "Connexion enregistrée. Vérifie son accès.";
          await load(render);
        } catch {
          /* Keep the original creation error; never repeat a credential write. */
        }
      }
    }
  } finally {
    d.busy = false;
    if (active(d)) renderRemoteMcp();
  }
}

export function remoteMcpToggle(target: HTMLDetailsElement) {
  if (
    dialog &&
    active(dialog) &&
    target.classList.contains("mcp-configuration")
  )
    dialog.configurationOpen = target.open;
}
