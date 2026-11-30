import {
  conversations,
  createConversation,
  switchDraft,
  type Summary,
} from "./conversations.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { route, go, href, type Route } from "./router.js";
import { esc, notify } from "./ui.js";
import {
  frame,
  link,
  input,
  note,
  empty,
  stamp,
  messageDate,
} from "./components.js";
import type { Screen } from "./catalog.js";
import { icon } from "./design-kit.js";
interface Project {
  id: string;
  name: string;
  objective: string;
  objectiveExcerpt?: string;
  description: string;
  nextAction: string;
  status: string;
  version: number;
  successCriteria?: string;
  evidence?: string;
  updatedAt: string;
}
interface Item {
  id: string;
  projectId: string;
  kind: string;
  title: string;
  details?: string;
  status: string;
  version: number;
  successCriteria?: string;
  evidence?: string;
  parentId?: string | null;
}
interface Overview {
  project: Project;
  items: Item[];
  nextCursor: string | null;
  statistics: { kind: string; status: string; count: number }[];
}
interface Service {
  id: string;
  configured: boolean;
  connected: boolean;
  tools: number;
  toolDetails?: {
    name: string;
    description: string;
    readOnly: boolean | null;
  }[];
  error?: string;
}
interface SyncStatus {
  automatic: true;
  conversations: number;
  pending: number;
  errors: number;
  lastPublishedAt: string | null;
  bindings: {
    sessionId: string;
    remoteId: string | null;
    draft?: boolean;
    deleted?: boolean;
  }[];
}
let syncStatus: SyncStatus | null = null,
  syncError = "",
  syncAt = 0,
  syncLoading = false;
export async function pollConversationSync(render: () => void) {
  if (
    !state.authenticated ||
    !state.account?.accountRequired ||
    route().id !== "S019" ||
    route().shared ||
    syncLoading ||
    Date.now() - syncAt < 5000
  )
    return;
  syncLoading = true;
  syncAt = Date.now();
  try {
    syncStatus = await request<SyncStatus>("/conversations/sync");
    syncError = "";
  } catch (e) {
    syncError = (e as Error).message;
  } finally {
    syncLoading = false;
    if (route().id === "S019") render();
  }
}
export function conversationSyncSummary() {
  if (!state.account?.accountRequired) return "";
  const connected = services.some(
    (s) => s.id === "conversations" && s.configured,
  );
  return `<p class="conversation-sync-status" role="status">${icon(connected ? "check" : "clock", 16)}<span>${!connected ? "Sauvegarde automatique dès connexion du compte Conversations." : syncError ? "État de sauvegarde indisponible. Tes messages restent sur Nora." : syncStatus?.errors ? `${syncStatus.errors} conversation${syncStatus.errors > 1 ? "s" : ""} à vérifier · sauvegarde en attente` : syncStatus?.pending ? `Sauvegarde automatique · ${syncStatus.pending} en attente` : "Sauvegarde automatique sur ton compte"}</span><a href="${href("S061")}" aria-label="Vérifier la connexion Conversations">${icon("chevron", 16)}</a></p>`;
}
export function remoteConversationRows() {
  if (state.showArchived || conversations.trash) return "";
  const mapped = new Set(
    syncStatus?.bindings
      .filter((b) => !b.draft || b.deleted)
      .map((b) => b.remoteId)
      .filter(Boolean) ?? [],
  );
  return (
    threads
      .filter((t) => t.lastSequence > 0 && !mapped.has(t.id))
      .map(
        (t) =>
          `<a class="route-row conversation-entry remote-conversation" href="${href("S019", { shared: t.id })}"><span class="rowicon">${icon("book", 18)}</span><span class="conversation-row-copy"><strong>${esc(t.title)}</strong><small>Sur ton compte · ${esc(stamp(t.updatedAt))}</small></span>${icon("chevron", 16)}</a>`,
      )
      .join("") +
    (sharedNext
      ? button("data-more-threads", "Charger la suite du compte")
      : "")
  );
}
interface SharedThread {
  id: string;
  title: string;
  updatedAt: string;
  lastSequence: number;
}
interface SharedMessage {
  id: string;
  role: string;
  content: string;
  createdAt: string;
  sequence: number;
}
const projectStates: Record<string, string> = {
  planning: "À préparer",
  active: "En cours",
  blocked: "Bloqué",
  paused: "En pause",
  completed: "Terminé",
  archived: "Archivé",
};
const kinds: Record<string, string> = {
  goal: "Objectif",
  task: "Tâche",
  blocker: "Blocage",
  decision: "Décision",
};
const itemStates: Record<string, Record<string, string>> = {
  goal: {
    proposed: "Proposé",
    active: "En cours",
    blocked: "Bloqué",
    completed: "Terminé",
    cancelled: "Annulé",
  },
  task: {
    todo: "À faire",
    in_progress: "En cours",
    blocked: "Bloqué",
    done: "Terminé",
    cancelled: "Annulé",
  },
  blocker: { open: "Ouvert", resolved: "Résolu" },
  decision: { current: "En vigueur", superseded: "Remplacée" },
};
let projects: Project[] = [],
  next: string | null = null,
  overview: Overview | null = null,
  services: Service[] = [],
  threads: SharedThread[] = [],
  messages: SharedMessage[] = [];
let sharedNext: string | null = null,
  messageNext: number | null = null,
  through: number | undefined,
  query = "",
  filter = "",
  loading = false,
  busy = false,
  error = "",
  editor: Item | { kind: string } | null = null,
  connect = false;
let generation = 0;
let projectThreads: Summary[] = [],
  threadsAfter: string | null = null,
  threadsError = "";
let projectTools = false,
  memoryTools = false;
let servicesAt = 0;
const supported = new Set([
  "S007",
  "S008",
  "S009",
  "S010",
  "S011",
  "S012",
  "S061",
]);
export const dataRoute = (id: string) =>
  supported.has(id) && !!state.account?.accountRequired;
const button = (action: string, label: string, primary = false, attrs = "") =>
  `<button class="button ${primary ? "primary" : "soft"}" data-action="${action}" ${attrs} ${busy ? "disabled" : ""}>${label}</button>`;
function select(
  name: string,
  label: string,
  options: Record<string, string>,
  current = "",
) {
  return `<label class="field"><span>${label}</span><select name="${name}">${Object.entries(
    options,
  )
    .map(
      ([k, v]) =>
        `<option value="${k}" ${k === current ? "selected" : ""}>${esc(v)}</option>`,
    )
    .join("")}</select></label>`;
}
function pending() {
  try {
    return JSON.parse(
      sessionStorage.getItem("nora-project-create") ?? "null",
    ) as { path: string; body: Record<string, unknown> } | null;
  } catch {
    return null;
  }
}
export function resetData() {
  syncStatus = null;
  syncError = "";
  syncAt = 0;
  projects = [];
  next = null;
  overview = null;
  services = [];
  threads = [];
  messages = [];
  editor = null;
  connect = false;
  error = "";
  generation++;
  projectThreads = [];
  threadsAfter = null;
  threadsError = "";
}
export async function prepareDataRoute(r: Route, render: () => void) {
  if (
    !state.authenticated ||
    r.design ||
    !state.account?.accountRequired ||
    (!supported.has(r.id) && r.id !== "S019")
  )
    return;
  const token = ++generation;
  loading = true;
  error = "";
  editor = null;
  if (overview?.project.id !== r.project) {
    overview = null;
    projectThreads = [];
    threadsAfter = null;
    threadsError = "";
  }
  render();
  try {
    if (r.id === "S007") {
      const p = await request<{ items: Project[]; nextCursor: string | null }>(
        "/projects?limit=30" +
          (query ? "&query=" + encodeURIComponent(query) : "") +
          (filter ? "&status=" + filter : ""),
      );
      if (token === generation) {
        projects = p.items;
        next = p.nextCursor;
      }
    }
    if (["S009", "S010", "S011", "S012"].includes(r.id) && r.project) {
      const p = await request<Overview>("/projects/" + r.project + "?limit=30");
      if (token === generation) overview = p;
      try {
        const threads = await request<{
          items: Summary[];
          nextAfter: string | null;
        }>("/sessions?projectId=" + r.project);
        if (token === generation) {
          projectThreads = threads.items;
          threadsAfter = threads.nextAfter;
          threadsError = "";
        }
      } catch (e) {
        if (token === generation) threadsError = (e as Error).message;
      }
    }
    if (r.id === "S019") {
      try {
        syncStatus = await request<SyncStatus>("/conversations/sync");
        syncError = "";
        syncAt = Date.now();
      } catch (e) {
        syncError = (e as Error).message;
      }
      const linked = syncStatus?.bindings.find(
        (b) => b.remoteId === r.shared && !b.draft && !b.deleted,
      );
      if (linked) {
        go("S021", { session: linked.sessionId });
        return;
      }
    }
    if (r.id === "S061" || r.id === "S019") {
      const p =
        servicesAt > Date.now() - 30000
          ? { services }
          : await request<{ services: Service[] }>("/data/status");
      servicesAt = Date.now();
      if (token !== generation) return;
      services = p.services;
      if (r.id === "S061") {
        const policy = await request<{
          projectTools: boolean;
          memoryTools?: boolean;
        }>("/mcp/policy");
        if (token !== generation) return;
        projectTools = policy.projectTools;
        memoryTools = policy.memoryTools ?? false;
      }
      if (
        r.id === "S019" &&
        services.some((s) => s.id === "conversations" && s.connected)
      ) {
        if (r.shared) {
          const p = await request<{
            items: SharedMessage[];
            nextAfter: number | null;
            throughSequence: number;
          }>("/shared-conversations/" + r.shared + "/messages?limit=30");
          if (token === generation) {
            messages = p.items;
            messageNext = p.nextAfter;
            through = p.throughSequence;
          }
        } else {
          const p = await request<{
            items: SharedThread[];
            nextAfterId?: string | null;
            nextAfter?: string | null;
          }>("/shared-conversations?limit=30&status=active");
          if (token === generation) {
            threads = p.items;
            sharedNext = p.nextAfterId ?? p.nextAfter ?? null;
          }
        }
      }
    }
  } catch (e) {
    if (token === generation) error = (e as Error).message;
  } finally {
    if (token === generation) {
      loading = false;
      render();
    }
  }
}
function projectForm(create: boolean) {
  const p = create ? null : overview?.project;
  if (!create && !p)
    return (
      empty("Choisis un projet", "Ouvre un projet depuis la liste.") +
      link("S007", "Mes projets", "folder")
    );
  return `<form id="data-project-form" class="data-form" data-id="${esc(p?.id ?? "")}" data-version="${p?.version ?? ""}">${input("name", "Nom du projet", p?.name ?? "", "text", true)}${input("objective", "Résultat attendu", p?.objective ?? "", "textarea", true)}${input("nextAction", "Prochaine action", p?.nextAction ?? "")}${select("status", "État", projectStates, p?.status ?? "planning")}${input("description", "Description", p?.description ?? "", "textarea")}${input("successCriteria", "Critères de réussite", p?.successCriteria ?? "", "textarea")}${input("evidence", "Résultat vérifié ou preuve", p?.evidence ?? "", "textarea")}<p class="account-hint">Un projet terminé doit avoir des critères et une preuve. Le workspace local sera préparé au premier fil du projet.</p><button class="button primary" ${busy ? "disabled" : ""}>${busy ? "Enregistrement…" : create ? "Créer le projet" : "Enregistrer"}</button></form>${link(p ? "S009" : "S007", "Annuler", "back", p ? { project: p.id } : {})}`;
}
function itemForm() {
  if (!editor) return "";
  const existing = "id" in editor ? editor : null,
    kind = editor.kind;
  return `<section class="card"><h2>${existing ? "Modifier" : "Ajouter"} · ${kinds[kind]}</h2><form id="data-item-form" class="data-form" data-id="${existing?.id ?? ""}" data-version="${existing?.version ?? ""}" data-kind="${kind}">${input("title", "Titre", existing?.title ?? "", "text", true)}${input("details", "Détails", existing?.details ?? "", "textarea")}${select("status", "État", itemStates[kind] ?? {}, existing?.status ?? Object.keys(itemStates[kind] ?? {})[0])}${input("successCriteria", "Critères de réussite", existing?.successCriteria ?? "", "textarea")}${input("evidence", "Résultat vérifié ou preuve", existing?.evidence ?? "", "textarea")}<p class="account-hint">Terminer un objectif ou une tâche exige des critères et une preuve.</p><button class="button primary" ${busy ? "disabled" : ""}>Enregistrer</button>${button("data-close-editor", "Annuler")}</form></section>`;
}
function projectDetail(id: string) {
  if (!overview)
    return loading
      ? ""
      : empty("Aucun projet sélectionné", "Choisis un projet dans la liste.") +
          link("S007", "Mes projets", "folder");
  const p = overview.project,
    items = overview.items.filter((i) =>
      id === "S011"
        ? i.kind === "blocker"
        : id === "S010"
          ? ["goal", "task"].includes(i.kind)
          : true,
    );
  return `<span class="badge">${esc(projectStates[p.status] ?? p.status)}</span><p class="lead">${esc(p.objective)}</p><section class="card project-conversations"><div class="skills-heading"><h2>Conversations</h2>${p.status !== "archived" ? `<button class="iconbutton paper" data-action="data-new-chat" aria-label="Nouvelle conversation dans ce projet" ${busy ? "disabled" : ""}>${icon("plus", 18)}</button>` : ""}</div>${threadsError ? `<p role="alert" class="account-error">${esc(threadsError)}</p>` : projectThreads.length ? projectThreads.map((t) => `<a class="route-row" href="${href("S021", { session: t.id })}"><span>${icon("book", 16)}</span><span><strong>${esc(t.title ?? t.prompt)}</strong><small>${esc(stamp(t.updatedAt))}</small></span>${icon("chevron", 16)}</a>`).join("") : `<p class="hint">Aucune conversation liée.</p>`}${threadsAfter ? button("data-more-threads", "Charger d’autres conversations") : ""}</section><section class="card"><h2>Prochaine action</h2><p>${esc(p.nextAction || "À définir")}</p></section><div class="data-links">${link("S012", "Réglages du projet", "sliders", { project: p.id })}${link("S010", "Objectifs et tâches", "check", { project: p.id })}${link("S011", "Blocages", "activity", { project: p.id })}</div>${p.description ? `<p class="preserve-lines">${esc(p.description)}</p>` : ""}<div class="data-statistics">${overview.statistics.map((s) => `<span class="badge">${s.count} · ${esc(kinds[s.kind] ?? s.kind)} · ${esc(itemStates[s.kind]?.[s.status] ?? s.status)}</span>`).join("")}</div><div class="actions">${["goal", "task", "blocker", "decision"].map((kind) => button("data-add-item", `+ ${kinds[kind]}`, false, `data-kind="${kind}"`)).join("")}</div>${items.length ? items.map((i) => `<section class="card data-item"><span class="badge">${esc(kinds[i.kind] ?? i.kind)} · ${esc(itemStates[i.kind]?.[i.status] ?? i.status)}</span><h2>${esc(i.title)}</h2>${i.details ? `<p class="preserve-lines">${esc(i.details)}</p>` : ""}${button("data-edit-item", "Modifier", false, `data-item="${i.id}"`)}</section>`).join("") : empty("Aucun élément dans cette vue", "Ajoute le prochain résultat à atteindre ou une action utile.")}${overview.nextCursor ? button("data-more-items", "Charger la suite") : ""}${link("S007", "Tous les projets", "folder")}`;
}
function connections() {
  const names: Record<string, string> = {
    projects: "Projets",
    conversations: "Conversations",
    memory: "Mémoire",
    vault: "Coffre",
  };
  return `<p class="lead">Connexions MCP</p><p>Serveur de données · mcps.natio.re</p><section class="card mcp-engine"><div class="flex between"><div><h2>Outils Projets pour Nora</h2><p>Recherche et lecture de fiches dans les nouvelles conversations. Aucune modification de projet par le modèle. Maximum 12 appels par demande.</p></div><button class="mcp-toggle ${projectTools ? "enabled" : ""}" role="switch" aria-checked="${projectTools}" aria-label="Outils Projets pour les nouvelles conversations" data-action="data-toggle-project-tools" ${busy ? "disabled" : ""}><span></span></button></div><small>${projectTools ? "Activés pour les nouvelles conversations" : "Désactivés pour le moteur"}</small></section>${`<section class="card mcp-engine"><div class="flex between"><div><h2>Lecture mémoire pour Nora</h2><p>Recherche et lecture des souvenirs du compte, toutes portées. Sources et contextes inclus. Aucune modification par le modèle.</p></div><button class="mcp-toggle ${memoryTools ? "enabled" : ""}" role="switch" aria-checked="${memoryTools}" aria-label="Lecture mémoire pour Nora" data-action="data-toggle-memory-tools" ${busy ? "disabled" : ""}><span></span></button></div><small>${memoryTools ? "Activée au prochain envoi" : "Désactivée pour le moteur"}</small></section>`}${services.map((s) => `<section class="card mcp-service"><div class="flex between"><h2>${esc(names[s.id] ?? s.id)}</h2><span class="badge ${s.connected ? "" : "warn"}">${s.connected ? "Connecté" : s.configured ? "Accès à rétablir" : "À autoriser"}</span></div><p>${s.id === "projects" ? "Projets et objectifs dans l’interface. Deux outils de lecture peuvent être activés pour Nora." : s.id === "conversations" ? "Sauvegarde automatique de toutes tes conversations, avec rattrapage des fils déjà présents. Les messages restent disponibles sur Nora pendant une coupure." : s.id === "memory" ? "Souvenirs partagés, provenance, révisions et gestion depuis Nora. Deux outils de lecture peuvent être activés pour le modèle." : "Connexion reconnue. Aucun secret de ce coffre n’est transmis au modèle."}</p>${s.toolDetails?.length ? `<details class="mcp-tools"><summary>${s.tools} outils découverts</summary>${s.toolDetails.map((t) => `<div><code>${esc(t.name)}</code><small>${t.readOnly === true ? "Lecture" : t.readOnly === false ? "Peut modifier des données" : "Droits non précisés"}</small><p>${esc(t.description)}</p></div>`).join("")}</details>` : ""}${s.id === "projects" && s.connected ? link("S007", "Ouvrir mes projets", "folder") : s.id === "memory" && s.connected ? link("S153", "Ouvrir la mémoire", "memory") : s.id === "conversations" && s.connected ? link("S019", "Voir les conversations", "book") : s.id === "conversations" && (!s.configured || s.error === "DATA_AUTH_REQUIRED") ? button("data-connect-history", s.configured ? "Rétablir l’historique" : "Connecter l’historique", true) : ""}</section>`).join("")}`;
}
function historyForm() {
  return `<section class="card"><h2>Autoriser Conversations</h2><p>Confirme le compte MCP ${esc(state.account?.account?.email ?? "")}. Une clé du service Conversations sera créée pour cette installation. Nora l’utilise pour lire l’historique. La copie des échanges terminés exige ensuite une activation explicite dans chaque fil. Les accès existants sont conservés.</p><form id="data-history-form" class="data-form"><label class="field"><span>Mot de passe du compte MCP</span><input name="password" type="password" autocomplete="current-password" maxlength="1024" required></label><label class="check-row"><input type="checkbox" name="consent" required><span>Autoriser Conversations pour cette installation.</span></label><button class="button primary" ${busy ? "disabled" : ""}>Autoriser Conversations</button></form>${button("data-close-editor", "Annuler")}</section>`;
}
export function closeDataOverlay() {
  editor = null;
  connect = false;
  error = "";
  const r = route();
  if (r.id === "S008") go("S007");
  if (r.id === "S012") go("S009", { project: r.project });
}
export function renderDataOverlay() {
  const r = route();
  let content = "",
    title = "",
    kind = "";
  if (editor) {
    content = itemForm();
    title = "Élément du projet";
    kind = "data-item";
  } else if (connect) {
    content = historyForm();
    title = "Connecter l’historique MCP";
    kind = "data-history";
  } else if (r.id === "S008" || r.id === "S012") {
    content = loading
      ? '<p role="status">Chargement…</p>'
      : projectForm(r.id === "S008");
    title = r.id === "S008" ? "Nouveau projet" : "Modifier le projet";
    kind = "data-project";
  }
  if (kind) {
    const saved = pending();
    if (saved && kind !== "data-history")
      content =
        note(
          "Une création reste à vérifier. La même demande sera réutilisée, sans doublon.",
        ) +
        `<p>${esc(saved.body.name ?? saved.body.title ?? "")}</p>` +
        button("data-retry-create", "Vérifier la création", true);
    showOverlay(
      kind,
      title,
      (error ? `<p role="alert" class="account-error">${esc(error)}</p>` : "") +
        content,
    );
  } else if (overlayKind()?.startsWith("data-")) closeOverlay();
}
export function dataPage(meta: Screen) {
  let body = "",
    title = meta.title;
  if (meta.id === "S007")
    body = `<form id="data-search-form" class="data-form"><label class="field project-query"><span class="sr-only">Rechercher un projet</span><input name="query" type="search" placeholder="Rechercher un projet…" value="${esc(query)}" maxlength="200"></label>${select("status", "État", { "": "Tous les états", ...projectStates }, filter)}<button class="iconbutton paper" type="submit" aria-label="Rechercher">${icon("search", 20)}</button></form>${projects.length ? `<div class="project-grid">` + projects.map((p) => `<a class="project-card card" href="${href("S009", { project: p.id })}"><span class="badge">${esc(projectStates[p.status] ?? p.status)}</span><h2>${esc(p.name)}</h2><p>${esc(p.objectiveExcerpt ?? p.objective ?? "")}</p><small>${esc(stamp(p.updatedAt))}</small></a>`).join("") + `</div>` : loading ? "" : empty("Aucun projet dans cette vue", "Crée un projet ou modifie les filtres.")}${next ? button("data-more-projects", "Charger d’autres projets") : ""}`;
  else if (meta.id === "S008") body = link("S007", "Mes projets", "folder");
  else if (meta.id === "S012") {
    body = projectDetail("S009");
    title = "Réglages du projet";
  } else if (meta.id === "S061") body = connections();
  else {
    body = projectDetail(meta.id);
    title = overview?.project.name ?? meta.title;
  }
  const saved = pending();
  return frame(
    meta,
    `${loading ? '<p role="status">Chargement des données MCP…</p>' : ""}${error && !editor && !connect && !["S008", "S012"].includes(meta.id) ? `<p role="alert" class="account-error">${esc(error)}</p>` : ""}${saved && !editor && !connect && !["S008", "S012"].includes(meta.id) ? note("Une création reste à vérifier. Réutiliser la même demande évite un doublon.") + button("data-retry-create", "Vérifier la création", true) : ""}${body}${button("data-refresh", "Actualiser")}`,
    { title },
  );
}
export function sharedHistory() {
  if (!state.account?.accountRequired) return "";
  if (!services.some((s) => s.id === "conversations" && s.connected)) return "";
  const id = route().shared;
  if (!id) return "";
  return `<section class="card"><h2>Conversation du compte · lecture seule</h2><p>Cette conversation vient d’une autre installation. Tu peux la consulter ici ; sa reprise dans le moteur reste à raccorder.</p>${error ? `<p role="alert">${esc(error)}</p>` : ""}${loading ? '<p role="status">Chargement…</p>' : ""}${id ? `${link("S019", "Revenir à la liste", "back")}${messages.map((m) => `<article class="data-history-message"><header><strong>${m.role === "assistant" ? "Nora" : m.role === "user" ? "Toi" : esc(m.role)}</strong><time datetime="${esc(m.createdAt)}" title="${esc(stamp(m.createdAt))}">${esc(messageDate(m.createdAt))}</time><button class="iconbutton" data-action="data-copy-message" data-message="${esc(m.id)}" aria-label="Copier le message">${icon("copy", 14)}</button></header><p class="preserve-lines">${esc(m.content)}</p></article>`).join("")}${messageNext !== null ? button("data-more-messages", "Messages suivants") : ""}` : `${threads.length ? threads.map((t) => link("S019", t.title, "book", { shared: t.id })).join("") : empty("Aucune conversation partagée", "Les nouvelles conversations sont sauvegardées automatiquement.")}${sharedNext ? button("data-more-threads", "Charger la suite") : ""}`}</section>`;
}
async function create(path: string, body: Record<string, unknown>) {
  let saved = pending();
  if (saved) throw Error("Vérifie d’abord la création en attente.");
  saved = { path, body: { ...body, operationId: crypto.randomUUID() } };
  sessionStorage.setItem("nora-project-create", JSON.stringify(saved));
  try {
    const r = await request<{ id: string }>(path, "POST", saved.body);
    sessionStorage.removeItem("nora-project-create");
    return r;
  } catch (e) {
    if (e instanceof ApiError && e.status === 400)
      sessionStorage.removeItem("nora-project-create");
    throw e;
  }
}
export async function dataAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "data-new-chat") {
    if (busy || !overview || overview.project.id !== route().project) return;
    const project = overview.project.id,
      origin = location.href;
    // Keep this UUID for uncertain outcomes; repeating cannot duplicate a conversation.
    const key = "nora-project-thread:" + project;
    const id = sessionStorage.getItem(key) ?? crypto.randomUUID();
    sessionStorage.setItem(key, id);
    busy = true;
    error = "";
    render();
    try {
      const thread = await createConversation(id, project);
      sessionStorage.removeItem(key);
      if (location.href === origin) {
        switchDraft(thread.id);
        go("S021", { session: thread.id });
      } else notify("Conversation créée dans son projet.");
    } catch (e) {
      error = (e as Error).message;
    } finally {
      busy = false;
      render();
    }
    return;
  }
  if (action === "data-more-threads") {
    if (busy || !overview || !threadsAfter) return;
    const project = overview.project.id,
      cursor = threadsAfter;
    busy = true;
    render();
    try {
      const page = await request<{
        items: Summary[];
        nextAfter: string | null;
      }>("/sessions?projectId=" + project + "&after=" + cursor);
      if (overview?.project.id === project) {
        projectThreads = [
          ...new Map(
            [...projectThreads, ...page.items].map((t) => [t.id, t]),
          ).values(),
        ];
        threadsAfter = page.nextAfter;
        threadsError = "";
      }
    } catch (e) {
      threadsError = (e as Error).message;
    } finally {
      busy = false;
      render();
    }
    return;
  }
  if (
    action === "data-toggle-project-tools" ||
    action === "data-toggle-memory-tools"
  ) {
    if (busy) return;
    busy = true;
    render();
    try {
      const saved = await request<{
        projectTools: boolean;
        memoryTools: boolean;
      }>(
        "/mcp/policy",
        "POST",
        action === "data-toggle-memory-tools"
          ? { memoryTools: !memoryTools }
          : { projectTools: !projectTools },
      );
      projectTools = saved.projectTools;
      memoryTools = saved.memoryTools ?? false;
      if (action === "data-toggle-memory-tools")
        notify(
          memoryTools
            ? "Lecture mémoire activée au prochain envoi."
            : "Lecture mémoire désactivée pour les prochains appels.",
        );
      else
        notify(
          projectTools
            ? "Outils Projets activés pour les nouvelles conversations."
            : "Outils Projets désactivés pour les prochains appels.",
        );
    } finally {
      busy = false;
      render();
    }
    return;
  }
  if (busy) return;
  error = "";
  if (action === "data-add-item") {
    editor = { kind: target.dataset.kind ?? "task" };
    render();
    return;
  }
  if (action === "data-close-editor") {
    editor = null;
    connect = false;
    render();
    return;
  }
  if (action === "data-connect-history") {
    connect = true;
    render();
    return;
  }
  busy = true;
  render();
  try {
    if (action === "data-refresh") {
      servicesAt = 0;
      await prepareDataRoute(route(), render);
    }
    if (action === "data-edit-item")
      editor = await request<Item>("/project-items/" + target.dataset.item);
    if (action === "data-more-projects" && next) {
      const p = await request<{ items: Project[]; nextCursor: string | null }>(
        "/projects?limit=30&cursor=" +
          encodeURIComponent(next) +
          (query ? "&query=" + encodeURIComponent(query) : "") +
          (filter ? "&status=" + filter : ""),
      );
      projects = [
        ...projects,
        ...p.items.filter((v) => !projects.some((old) => old.id === v.id)),
      ];
      next = p.nextCursor;
    }
    if (action === "data-more-items" && overview?.nextCursor) {
      const p = await request<Overview>(
        "/projects/" +
          overview.project.id +
          "?limit=30&cursor=" +
          encodeURIComponent(overview.nextCursor),
      );
      overview = {
        ...p,
        items: [
          ...overview.items,
          ...p.items.filter(
            (v) => !overview!.items.some((old) => old.id === v.id),
          ),
        ],
      };
    }
    if (action === "data-more-threads" && sharedNext) {
      const p = await request<{
        items: SharedThread[];
        nextAfterId?: string | null;
        nextAfter?: string | null;
      }>("/shared-conversations?limit=30&status=active&afterId=" + sharedNext);
      threads = [...threads, ...p.items];
      sharedNext = p.nextAfterId ?? p.nextAfter ?? null;
    }
    if (action === "data-more-messages" && messageNext !== null) {
      const p = await request<{
        items: SharedMessage[];
        nextAfter: number | null;
      }>(
        "/shared-conversations/" +
          route().shared +
          "/messages?limit=30&after=" +
          messageNext +
          "&through=" +
          through,
      );
      messages = [...messages, ...p.items];
      messageNext = p.nextAfter;
    }
    if (action === "data-copy-message") {
      const m = messages.find((m) => m.id === target.dataset.message);
      if (m) {
        await navigator.clipboard.writeText(m.content);
        notify("Message copié.");
      }
    }
    if (action === "data-retry-create") {
      const saved = pending();
      if (saved) {
        const result = await request<{ id: string }>(
          saved.path,
          "POST",
          saved.body,
        );
        sessionStorage.removeItem("nora-project-create");
        editor = null;
        if (saved.path === "/projects") go("S009", { project: result.id });
        else {
          const parent = /^\/projects\/([a-f0-9-]+)\/items$/.exec(saved.path);
          if (parent) go("S010", { project: parent[1] });
        }
        await prepareDataRoute(route(), render);
        notify("Création vérifiée.");
      }
    }
  } catch (e) {
    error = (e as Error).message;
  } finally {
    busy = false;
    render();
  }
}
export async function submitData(form: HTMLFormElement, render: () => void) {
  if (busy) return;
  const data = new FormData(form);
  if (form.id === "data-search-form") {
    query = String(data.get("query") ?? "");
    filter = String(data.get("status") ?? "");
    await prepareDataRoute(route(), render);
    return;
  }
  let password: string | undefined;
  if (form.id === "data-history-form") {
    password = String(data.get("password") ?? "");
    data.delete("password");
    const field = form.querySelector<HTMLInputElement>('[name="password"]');
    if (field) field.value = "";
  }
  // Preserve editable values after an error; never retain the password.
  busy = true;
  error = "";
  const values = Object.fromEntries(data) as Record<string, string>;
  try {
    if (form.id === "data-history-form") {
      render();
      const r = await request<{ status: string }>(
        "/data/conversations/connect",
        "POST",
        {
          password,
          consent: data.get("consent") === "on",
          replace: services.some(
            (s) =>
              s.id === "conversations" &&
              s.configured &&
              s.error === "DATA_AUTH_REQUIRED",
          ),
        },
      );
      password = undefined;
      if (r.status !== "connected")
        throw Error(
          r.status === "auth_failed"
            ? "Mot de passe incorrect. Réessaie."
            : r.status === "rate_limited"
              ? "Trop de tentatives. Attends avant de réessayer."
              : "Autorisation non confirmée. Aucune nouvelle tentative automatique ; vérifie les accès avant de réessayer.",
        );
      connect = false;
      servicesAt = 0;
      await prepareDataRoute(route(), render);
      notify("Conversations partagées connectées.");
    } else if (form.id === "data-project-form") {
      const id = form.dataset.id;
      const p = id
        ? await request<{ id: string }>("/projects/" + id, "PATCH", {
            ...values,
            expectedVersion: Number(form.dataset.version),
          })
        : await create("/projects", values);
      go("S009", { project: p.id });
      await prepareDataRoute({ ...route(), id: "S009", project: p.id }, render);
      notify("Projet enregistré.");
    } else if (form.id === "data-item-form" && overview) {
      const id = form.dataset.id,
        body = {
          ...values,
          ...(id
            ? { expectedVersion: Number(form.dataset.version) }
            : { kind: form.dataset.kind }),
        };
      if (id) await request("/project-items/" + id, "PATCH", body);
      else await create("/projects/" + overview.project.id + "/items", body);
      editor = null;
      await prepareDataRoute(route(), render);
      notify("Élément enregistré.");
    }
  } catch (e) {
    error = (e as Error).message;
  } finally {
    password = undefined;
    busy = false;
    render();
    // Restore non-secret fields only if the same form is still displayed.
    const next = document.getElementById(form.id) as HTMLFormElement | null;
    if (error && next)
      for (const [name, value] of Object.entries(values)) {
        const field = next.elements.namedItem(name);
        if (
          field instanceof HTMLInputElement ||
          field instanceof HTMLTextAreaElement ||
          field instanceof HTMLSelectElement
        )
          field.value = value;
      }
  }
}
