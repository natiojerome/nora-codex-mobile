import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import {
  details,
  createConversation,
  readSession,
  switchDraft,
  loadSessions,
  type Conversation,
} from "./conversations.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { route, go } from "./router.js";
import { esc, notify } from "./ui.js";
import { icon } from "./design-kit.js";
interface Project {
  id: string;
  name: string;
  status: string;
}
let mode: "create" | "attach" = "create";
let session: string | undefined;
let selected = "";
let items: Project[] = [];
let cursor: string | null = null;
let query = "";
let issue = "";
let loading = false;
let saving = false;
let generation = 0;
let choosing = false;
let selectedName = "";
let openedAt = "",
  owner = "";
const active = () =>
  overlayKind() === "conversation-project" &&
  document.querySelector<HTMLDialogElement>("#settings")?.open &&
  state.authenticated &&
  state.account?.account?.id === owner &&
  location.pathname + location.search === openedAt;
function draw() {
  if (!active()) return;
  const picker = `<fieldset class="thread-project-choices" aria-label="Projet de la conversation" ${saving ? "disabled" : ""}>
  ${mode === "create" ? `<label class="thread-project-choice"><input type="radio" name="projectId" value="" ${selected === "" ? "checked" : ""}>${icon("book", 20)}<span>Espace personnel</span></label>` : ""}
  ${items
    .filter((p) => p.status !== "archived")
    .map(
      (p) =>
        `<label class="thread-project-choice"><input type="radio" name="projectId" value="${esc(p.id)}" ${selected === p.id ? "checked" : ""}>${icon("folder", 20)}<span title="${esc(p.name)}">${esc(p.name)}</span></label>`,
    )
    .join("")}</fieldset>
  ${loading ? '<p role="status" class="overlay-caption"><span class="spinner"></span> Chargement des projets…</p>' : ""}
  ${!loading && !issue && !items.length ? '<p class="overlay-caption">Aucun projet trouvé.</p>' : ""}
  ${cursor ? '<div class="catalog-pager"><button type="button" class="button soft" data-action="thread-project-more">Charger la suite</button></div>' : ""}`;
  showOverlay(
    "conversation-project",
    choosing
      ? "Choisir un projet"
      : mode === "create"
        ? "Nouvelle conversation"
        : "Associer à un projet",
    `<form id="conversation-project-form">
    ${mode === "create" && state.globalDraft ? '<p class="overlay-caption">Le prompt sera placé dans le brouillon, sans envoi.</p>' : ""}
    ${mode === "attach" ? '<p class="overlay-caption">Historique conservé. Les prochains messages utiliseront le dossier du projet. Aucun fichier déplacé.</p>' : ""}
    ${choosing ? picker : `<p class="hint">Un espace personnel, ou un projet si nécessaire.</p><input type="hidden" name="projectId" value="${esc(selected)}"><button type="button" class="thread-project-picker" data-action="thread-project-choose" ${saving ? "disabled" : ""}><span class="thread-project-symbol">${icon(selected ? "folder" : "book", 20)}</span><span class="thread-project-copy"><strong>${esc(selected ? selectedName || "Projet sélectionné" : "Espace personnel")}</strong><small>${selected ? "Conversation liée au projet" : "Projet facultatif"}</small></span>${icon("chevron", 16)}</button>`}
    ${issue ? `<p role="alert" class="account-error">${esc(issue)}</p>${choosing ? '<button type="button" class="button soft" data-action="thread-project-retry">Réessayer</button>' : ""}` : ""}
    ${!choosing || mode === "attach" ? `<button type="submit" class="button primary" ${saving || (mode === "attach" && !selected) ? "disabled" : ""}>${saving ? '<span class="spinner"></span> Enregistrement…' : mode === "create" ? "Créer la conversation" : "Associer au projet"}</button>` : ""}</form>`,
    {
      leading:
        choosing && mode === "create"
          ? `<button type="button" class="iconbutton" data-action="thread-project-back" aria-label="Retour à la création">${icon("back", 20)}</button>`
          : "",
      toolbar: choosing
        ? `<label class="field"><span class="sr-only">Rechercher un projet</span><input type="search" id="thread-project-search" placeholder="Rechercher un projet…" value="${esc(query)}" ${saving ? "disabled" : ""}></label>`
        : "",
    },
  );
}
async function fetchProjects(more = false) {
  const ticket = ++generation;
  loading = true;
  issue = "";
  draw();
  try {
    const page = await request<{ items: Project[]; nextCursor: string | null }>(
      "/projects?limit=" +
        (!query && !more ? "5" : "30") +
        (query ? "&query=" + encodeURIComponent(query) : "") +
        (more && cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
    );
    if (ticket !== generation || !active()) return;
    items = more
      ? [...new Map([...items, ...page.items].map((p) => [p.id, p])).values()]
      : page.items;
    cursor = page.nextCursor;
    selectedName = items.find((p) => p.id === selected)?.name ?? selectedName;
  } catch (e) {
    if (ticket !== generation || !active()) return;
    issue =
      e instanceof ApiError && [401, 403, 503].includes(e.status)
        ? "Projets indisponibles. Vérifie la connexion MCP dans Connexions."
        : (e as Error).message;
  } finally {
    if (ticket === generation && active()) {
      loading = false;
      draw();
    }
  }
}
export async function openConversationProject(kind: "create" | "attach") {
  if (saving) return;
  if (!state.authenticated)
    throw Error("Connecte-toi pour créer une conversation.");
  clearTimeout(searchTimer);
  ++generation;
  mode = kind;
  session = kind === "attach" ? route().session : undefined;
  if (kind === "attach" && (!session || details.get(session)?.project))
    throw Error("Ce fil est déjà associé ou indisponible.");
  const current = details.get(route().session ?? "")?.project;
  selected = kind === "create" ? (route().project ?? current?.id ?? "") : "";
  selectedName = current?.id === selected ? current.name : "";
  choosing = kind === "attach";
  items = [];
  query = "";
  cursor = null;
  issue = "";
  loading = false;
  owner = state.account?.account?.id ?? "";
  openedAt = location.pathname + location.search;
  showOverlay(
    "conversation-project",
    kind === "create" ? "Nouvelle conversation" : "Associer à un projet",
    "",
  );
  draw();
  if (choosing) await fetchProjects();
  else if (selected && !selectedName) {
    const target = selected,
      ticket = generation;
    try {
      const result = await request<{ project: Project }>(
        "/projects/" + encodeURIComponent(target),
      );
      if (active() && ticket === generation && selected === target) {
        selectedName = result.project.name;
        draw();
      }
    } catch (e) {
      if (active() && ticket === generation) {
        issue = (e as Error).message;
        draw();
      }
    }
  }
}
let searchTimer: ReturnType<typeof setTimeout> | undefined;
export function searchConversationProjects(value: string) {
  query = value;
  items = [];
  cursor = null;
  issue = "";
  loading = true;
  draw();
  clearTimeout(searchTimer);
  ++generation;
  searchTimer = setTimeout(() => {
    if (active() && choosing) void fetchProjects();
  }, 250);
}
export function selectConversationProject(value: string) {
  selected = value;
  selectedName = items.find((p) => p.id === value)?.name ?? selectedName;
  if (mode === "create") {
    choosing = false;
    clearTimeout(searchTimer);
    ++generation;
    loading = false;
    issue = "";
  }
  draw();
}
export async function conversationProjectAction(action: string) {
  if (saving || !active()) return;
  if (action === "thread-project-back") {
    clearTimeout(searchTimer);
    ++generation;
    choosing = false;
    loading = false;
    issue = "";
    draw();
    return;
  }
  if (action === "thread-project-choose") {
    choosing = true;
    query = "";
    cursor = null;
    items = [];
    await fetchProjects();
    return;
  }
  await fetchProjects(action === "thread-project-more");
}
export async function submitConversationProject(render: () => void) {
  if (saving || !active() || (choosing && mode === "create")) return;
  clearTimeout(searchTimer);
  ++generation;
  loading = false;
  const target = selected;
  if (mode === "attach" && !target) throw Error("Choisis un projet.");
  saving = true;
  issue = "";
  draw();
  try {
    if (mode === "create") {
      const created = await createConversation(undefined, target || undefined);
      if (overlayKind() !== "conversation-project") {
        await loadSessions();
        notify("Conversation créée. Ta navigation est conservée.");
        return;
      }
      switchDraft(created.id);
      if (state.globalDraft) {
        state.draft = state.globalDraft;
        sessionStorage.setItem("nora-draft:" + created.id, state.draft);
        state.globalDraft = "";
        sessionStorage.removeItem("nora-global-draft");
      }
      state.selectedMission = undefined;
      closeOverlay();
      go("S021", { session: created.id });
    } else {
      const updated = await request<Conversation>(
        "/sessions/" + session + "/project",
        "POST",
        { projectId: target },
      );
      details.set(updated.id, updated);
      await loadSessions();
      if (overlayKind() !== "conversation-project") return;
      closeOverlay();
      go("S021", { session: updated.id });
      render();
      notify("Conversation associée au projet.");
    }
  } catch (e) {
    // A lost response is resolved by reading the same thread; no repeated mutation.
    if (mode === "attach" && session) {
      try {
        const current = await readSession(session);
        if (current.project?.id === target) {
          if (overlayKind() !== "conversation-project") return;
          closeOverlay();
          go("S021", { session });
          render();
          notify("Conversation associée au projet.");
          return;
        }
      } catch {
        /* Keep the error in the dialog. */
      }
    }
    issue =
      e instanceof ApiError && e.status === 409
        ? "Association impossible : termine la demande en cours ou actualise ce fil."
        : (e as Error).message;
  } finally {
    saving = false;
    draw();
  }
}
