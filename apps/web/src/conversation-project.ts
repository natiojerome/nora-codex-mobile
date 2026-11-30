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
function draw() {
  if (overlayKind() !== "conversation-project") return;
  if (!state.authenticated) {
    closeOverlay();
    return;
  }
  showOverlay(
    "conversation-project",
    mode === "create" ? "Nouvelle conversation" : "Associer à un projet",
    `<form id="conversation-project-form">
  ${mode === "create" && state.globalDraft ? '<p class="overlay-caption">Le prompt sera placé dans le brouillon, sans envoi.</p>' : ""}
  ${mode === "attach" ? '<p class="overlay-caption">Historique conservé. Les prochains messages utiliseront le dossier du projet. Aucun fichier déplacé.</p>' : ""}
  <fieldset class="thread-project-choices" aria-label="Projet de la conversation" ${saving ? "disabled" : ""}>
  ${mode === "create" ? `<label class="thread-project-choice"><input type="radio" name="projectId" value="" ${selected === "" ? "checked" : ""}>${icon("book", 20)}<span>Espace personnel</span></label>` : ""}
  ${items
    .filter((p) => p.status !== "archived")
    .map(
      (p) =>
        `<label class="thread-project-choice"><input type="radio" name="projectId" value="${p.id}" ${selected === p.id ? "checked" : ""}>${icon("folder", 20)}<span title="${esc(p.name)}">${esc(p.name)}</span></label>`,
    )
    .join("")}</fieldset>
  ${loading ? '<p role="status" class="overlay-caption"><span class="spinner"></span> Chargement des projets…</p>' : ""}
  ${issue ? `<p role="alert" class="account-error">${esc(issue)}</p><button type="button" class="button soft" data-action="thread-project-retry">Réessayer</button>` : ""}
  ${!loading && !issue && !items.length ? '<p class="overlay-caption">Aucun projet trouvé.</p>' : ""}
  ${cursor ? '<button type="button" class="button text" data-action="thread-project-more">Charger la suite</button>' : ""}
  <button type="submit" class="button primary" ${saving || (mode === "attach" && !selected) ? "disabled" : ""}>${saving ? '<span class="spinner"></span> Enregistrement…' : mode === "create" ? "Créer la conversation" : "Associer au projet"}</button></form>`,
    {
      toolbar: `<label class="field"><span class="sr-only">Rechercher un projet</span><input type="search" id="thread-project-search" placeholder="Rechercher un projet…" value="${esc(query)}" ${saving ? "disabled" : ""}></label>`,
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
      "/projects?limit=30" +
        (query ? "&query=" + encodeURIComponent(query) : "") +
        (more && cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
    );
    if (ticket !== generation) return;
    items = more
      ? [...new Map([...items, ...page.items].map((p) => [p.id, p])).values()]
      : page.items;
    const current = details.get(route().session ?? "")?.project;
    if (
      mode === "create" &&
      current?.id === selected &&
      !items.some((p) => p.id === selected)
    )
      items.unshift({ ...current, status: "active" });
    cursor = page.nextCursor;
  } catch (e) {
    if (ticket !== generation) return;
    issue =
      e instanceof ApiError && [401, 403, 503].includes(e.status)
        ? "Projets indisponibles. Vérifie la connexion MCP dans Connexions."
        : (e as Error).message;
  } finally {
    if (ticket === generation) {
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
  mode = kind;
  session = kind === "attach" ? route().session : undefined;
  if (kind === "attach" && (!session || details.get(session)?.project))
    throw Error("Ce fil est déjà associé ou indisponible.");
  selected =
    kind === "create"
      ? (route().project ??
        details.get(route().session ?? "")?.project?.id ??
        "")
      : "";
  items = [];
  query = "";
  cursor = null;
  issue = "";
  loading = true;
  showOverlay(
    "conversation-project",
    kind === "create" ? "Nouvelle conversation" : "Associer à un projet",
    '<p role="status">Chargement…</p>',
  );
  await fetchProjects();
}
let searchTimer: ReturnType<typeof setTimeout> | undefined;
export function searchConversationProjects(value: string) {
  query = value;
  selected = "";
  clearTimeout(searchTimer);
  ++generation;
  searchTimer = setTimeout(() => {
    void fetchProjects();
  }, 250);
}
export function selectConversationProject(value: string) {
  selected = value;
  draw();
}
export async function conversationProjectAction(action: string) {
  if (saving) return;
  await fetchProjects(action === "thread-project-more");
}
export async function submitConversationProject(render: () => void) {
  if (saving) return;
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
