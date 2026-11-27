import { request, type Mission, type Page } from "./api.js";
import { icon, notify } from "./ui.js";
import { composer, screen, titles, type View } from "./screens.js";
const root = document.querySelector<HTMLDivElement>("#app")!;
let authenticated = false,
  missions: Mission[] = [],
  nextAfter: string | null = null,
  sessionId: string | undefined,
  view: View = "home",
  pending = false;
let draft = sessionStorage.getItem("nora-draft") ?? "",
  submitKey: string | undefined;
function render() {
  document.title = `${titles[view]} · Nora`;
  const state = {
    view,
    authenticated,
    missions,
    sessionId,
    nextAfter,
    pending,
    draft,
  };
  const tabs = ["home", "chat", "projects", "activity"] as const;
  root.innerHTML = `<header><div class="breadcrumbs" role="navigation" aria-label="Fil d’Ariane"><ol><li><a class="brand" href="#" id="brand" aria-label="Nora, accueil">Nora</a></li><li class="current-page" aria-current="page"><span class="breadcrumb-chevron">${icon("chevron")}</span><h1 class="page-chip">${titles[view]}</h1></li></ol></div><button class="icon-button" id="menu" aria-label="Réglages et connexion">${icon("menu")}</button></header><main tabindex="-1">${screen(state)}</main>${authenticated && view === "chat" ? `<div class="dock chat-dock">${composer(state)}</div>` : ""}<nav aria-label="Navigation principale">${tabs.map((tab, i) => `<button data-view="${tab}" ${view === tab ? 'aria-current="page"' : ""}>${icon(tab === "projects" ? "folder" : tab === "chat" ? "pen" : tab)}<span>${["QG", "Conversation", "Projets", "Activité"][i]}</span></button>`).join("")}</nav>`;
  root
    .querySelectorAll<HTMLButtonElement>("[data-view]")
    .forEach((b) => (b.onclick = () => go(b.dataset.view! as View)));
  root.querySelector("#brand")?.addEventListener("click", (e) => {
    e.preventDefault();
    go("home");
  });
  root.querySelector("#menu")?.addEventListener("click", settings);
  root
    .querySelectorAll("[data-connection]")
    .forEach((b) => b.addEventListener("click", settings));
  root.querySelector("#new-chat")?.addEventListener("click", () => {
    sessionId = undefined;
    render();
  });
  root.querySelectorAll<HTMLButtonElement>("[data-mission]").forEach(
    (b) =>
      (b.onclick = () => {
        sessionId = missions.find((m) => m.id === b.dataset.mission)?.sessionId;
        go("chat");
      }),
  );
  root.querySelectorAll<HTMLButtonElement>("[data-cancel]").forEach(
    (b) =>
      (b.onclick = async () => {
        try {
          await request("/missions/" + b.dataset.cancel + "/cancel", "POST");
          await refresh();
        } catch (e) {
          notify((e as Error).message);
        }
      }),
  );
  root.querySelector("#more")?.addEventListener("click", async () => {
    try {
      const p = await request<Page>("/missions?after=" + nextAfter);
      missions.push(...p.items);
      nextAfter = p.nextAfter;
      render();
    } catch (e) {
      notify((e as Error).message);
    }
  });
  const input = root.querySelector<HTMLTextAreaElement>("#prompt");
  input?.addEventListener("input", () => {
    draft = input.value;
    sessionStorage.setItem("nora-draft", draft);
    submitKey = undefined;
  });
  root.querySelector("#composer")?.addEventListener("submit", send);
}
function go(target: View) {
  view = target;
  render();
  window.scrollTo({ top: 0 });
}
async function send(event: Event) {
  event.preventDefault();
  if (pending || !draft.trim()) return;
  if (!authenticated) {
    notify("Ouvre ton lien personnel pour lancer une mission.");
    return;
  }
  pending = true;
  submitKey ??= crypto.randomUUID();
  render();
  try {
    const m = await request<Mission>(
      "/missions",
      "POST",
      {
        workspace: "demo",
        prompt: draft.trim(),
        policy: "read-only",
        maxAttempts: 1,
        ...(sessionId ? { sessionId } : {}),
      },
      submitKey,
    );
    sessionId = m.sessionId;
    draft = "";
    sessionStorage.removeItem("nora-draft");
    submitKey = undefined;
    await refresh();
  } catch (e) {
    notify((e as Error).message);
  } finally {
    pending = false;
    render();
  }
}
async function refresh() {
  if (!authenticated) return;
  const p = await request<Page>("/missions");
  const byId = new Map(missions.map((m) => [m.id, m]));
  p.items.forEach((m) => byId.set(m.id, m));
  missions = [...byId.values()];
  nextAfter = p.nextAfter;
  const input = root.querySelector<HTMLTextAreaElement>("#prompt");
  if (document.activeElement !== input && !pending) render();
}
function settings() {
  const modal = document.querySelector<HTMLDialogElement>("#settings")!;
  modal.innerHTML = `<button class="icon-button light close" id="close-settings" aria-label="Fermer">${icon("close")}</button><h2>${authenticated ? "Ton espace" : "Connexion"}</h2>${authenticated ? "<p>Tu es connecté. Tes conversations et tes missions sont privées.</p>" : "<p>Pour te connecter, ouvre ton <strong>lien personnel d’accès</strong> dans ce navigateur.</p><p>La page dev.natio.re est un aperçu public. Ton lien personnel ouvre ton espace privé. Il est temporaire et à usage unique.</p>"}<div class="availability"><h3>Disponible dans cette version</h3><p>Conversation écrite et suivi des missions dans l’espace de test, sans modifier les fichiers.</p><h3>À venir</h3><p>Voix, connexion de tes projets et automatisations.</p></div>${authenticated ? '<button class="secondary" id="logout">Se déconnecter</button>' : ""}`;
  modal
    .querySelector("#close-settings")
    ?.addEventListener("click", () => modal.close());
  modal.querySelector("#logout")?.addEventListener("click", async () => {
    await request("/logout", "POST");
    authenticated = false;
    missions = [];
    sessionId = undefined;
    modal.close();
    go("home");
  });
  modal.showModal();
}
async function start() {
  render();
  try {
    const ticket = new URLSearchParams(location.hash.slice(1)).get("access");
    if (ticket) {
      history.replaceState(null, "", location.pathname);
      await request("/session", "POST", { ticket });
      notify("Bienvenue dans ton espace.");
    }
    authenticated = (await request<{ authenticated: boolean }>("/session"))
      .authenticated;
    await refresh();
  } catch (e) {
    notify((e as Error).message);
  }
  render();
}
void start();
window.addEventListener("hashchange", () => {
  void start();
});
let fetching = false;
setInterval(() => {
  if (!fetching && !document.hidden) {
    fetching = true;
    void refresh()
      .catch(() => {})
      .finally(() => {
        fetching = false;
      });
  }
}, 3000);
