import { request, type Mission, type Page } from "./api.js";
import { esc, icon, notify, statuses } from "./ui.js";
const root = document.querySelector<HTMLDivElement>("#app")!;
let authenticated = false,
  missions: Mission[] = [],
  nextAfter: string | null = null,
  sessionId: string | undefined,
  view = "home",
  pending = false;
let draft = sessionStorage.getItem("nora-draft") ?? "",
  submitKey: string | undefined;
const active = (m: Mission) => ["queued", "running"].includes(m.status);
function cards(list: Mission[]) {
  return list
    .map(
      (m) =>
        `<button class="mission-row" data-mission="${m.id}"><span class="tile">${icon(active(m) ? "activity" : "layers")}</span><span class="row-copy"><strong>${esc(m.prompt)}</strong><small>${esc(m.workspace)} · ${esc(new Date(m.createdAt).toLocaleDateString("fr-FR"))}</small></span><span class="badge ${m.status}">${esc(statuses[m.status] ?? m.status)}</span></button>`,
    )
    .join("");
}
function render() {
  const titles: Record<string, string> = {
    home: "Le QG",
    chat: "Conversation",
    projects: "Projets",
    activity: "Activité",
  };
  document.title = `${titles[view] ?? "Le QG"} · Nora`;
  const busy = missions.filter(active).length;
  let body = "";
  if (view === "home")
    body = `<section class="welcome"><div class="studio"><img src="/assets/equipe.png" alt="L’équipe de Nora autour de sa table de travail" fetchpriority="high"></div><h2 class="greeting">Bonjour Jérôme.</h2><p class="intro">Qu’est-ce qu’on fait avancer ?</p><button class="summary" data-view="activity"><span class="tile">${icon("layers")}</span><span><strong>${authenticated ? (busy === 0 ? "Tout est calme." : `${busy} mission${busy > 1 ? "s" : ""} en cours`) : "Ton espace personnel"}</strong><small>${authenticated ? (busy ? "Je te tiens au courant." : "On commence quand tu veux.") : "Ouvre ton lien privé pour retrouver tes missions."}</small></span>${icon("chevron")}</button><div class="section-title"><h2>À portée de main</h2></div><button class="shortcut" data-view="chat"><span class="tile">${icon("pen")}</span><span><strong>Une idée, une demande ?</strong><small>On la pose et on avance ensemble.</small></span>${icon("chevron")}</button>${authenticated && missions.length ? `<div class="section-title"><h2>Dernièrement</h2></div>${cards(missions.slice(-3).reverse())}` : ""}</section>`;
  else if (view === "chat") {
    const history = missions.filter((m) => m.sessionId === sessionId);
    body = `<section class="chat"><div class="conversation-actions"><button class="icon-button light" id="new-chat" aria-label="Nouvelle conversation">${icon("plus")}</button></div>${history.length ? "" : `<div class="chat-empty"><img src="/assets/nora.png" alt="Nora"><h2>Je t’écoute.</h2><p>Dis-moi ce que tu veux faire avancer.<br>Pour ce premier essai, j’explore l’espace démo en lecture seule.</p></div>`}<div class="messages">${history.map((m) => `<article class="message you"><small>TOI</small><p>${esc(m.prompt)}</p></article><article class="message nora"><small>NORA · ${esc(statuses[m.status] ?? m.status)}</small><p>${esc(m.result ?? (m.errorCode ? "La mission s’est interrompue. Consulte son état dans Activité." : m.status === "cancelled" ? "Mission annulée." : m.status === "needs_reconciliation" ? "Cette mission demande une vérification avant de continuer." : "Je m’en occupe…"))}</p>${active(m) ? `<button class="text-button" data-cancel="${m.id}" ${m.cancelRequested ? "disabled" : ""}>${m.cancelRequested ? "Arrêt demandé" : "Arrêter la mission"}</button>` : ""}</article>`).join("")}</div></section>`;
  } else if (view === "projects")
    body = `<section><p class="intro">Une chose à la fois, avec le bon contexte.</p><button class="project-card" data-view="chat"><span class="tile">${icon("folder")}</span><h2>Le labo Nora</h2><p>Espace démo disponible en lecture seule.</p><span class="badge">Ouvrir une conversation</span></button><p class="muted">Le raccordement de tes projets aux services MCP est la prochaine étape. Aucun projet fictif n’est ajouté à ton compte.</p></section>`;
  else
    body = `<section><p class="intro">Les demandes, leur état, leur résultat.</p>${authenticated ? (missions.length ? cards([...missions].reverse()) : '<div class="empty">Aucune mission pour l’instant. On en lance une ?</div>') : '<div class="empty">Les missions sont privées. Ouvre ton lien personnel pour les retrouver.</div>'}${nextAfter ? '<button class="secondary" id="more">Voir les missions suivantes</button>' : ""}</section>`;
  const composer =
    view === "chat"
      ? `<form id="composer"><label class="sr-only" for="prompt">Ta demande à Nora</label><textarea id="prompt" rows="2" placeholder="Écris à Nora…" ${pending ? "disabled" : ""}>${esc(draft)}</textarea><button class="primary send" type="submit" ${pending ? "disabled" : ""}>${pending ? "Envoi…" : "Envoyer"}</button><small>Démo · lecture seule · une exécution à la fois</small></form>`
      : `<div class="voice-note">${icon("mic")} La voix arrive dans la prochaine étape</div><button class="primary" data-view="chat">${icon("pen")} Écrire à Nora</button>`;
  root.innerHTML = `<header><div class="breadcrumbs" role="navigation" aria-label="Fil d’Ariane"><ol><li><a class="brand" href="#" id="brand" aria-label="Nora, accueil">Nora</a></li><li class="current-page" aria-current="page"><span class="breadcrumb-chevron">${icon("chevron")}</span><h1 class="page-chip">${esc(titles[view] ?? "Le QG")}</h1></li></ol></div><button class="icon-button" id="menu" aria-label="Réglages et connexion">${icon("menu")}</button></header><main tabindex="-1">${body}</main><div class="dock ${view === "chat" ? "chat-dock" : ""}">${composer}</div><nav aria-label="Navigation principale">${(["home", "projects", "activity"] as const).map((tab, i) => `<button data-view="${tab}" ${view === tab ? 'aria-current="page"' : ""}>${icon(tab === "projects" ? "folder" : tab)}<span>${["QG", "Projets", "Activité"][i]}</span></button>`).join("")}</nav>`;
  root
    .querySelectorAll<HTMLButtonElement>("[data-view]")
    .forEach((b) => (b.onclick = () => go(b.dataset.view!)));
  root.querySelector("#brand")?.addEventListener("click", (e) => {
    e.preventDefault();
    go("home");
  });
  root.querySelector("#menu")?.addEventListener("click", settings);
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
function go(target: string) {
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
  modal.innerHTML = `<button class="icon-button light close" id="close-settings" aria-label="Fermer">${icon("close")}</button><h2>Réglages</h2><p>${authenticated ? "Tu es connecté à ton espace privé." : "L’aperçu est public. Tes missions demandent un lien personnel."}</p><ul><li>Codex natif · lecture seule</li><li>Voix et connexions MCP à venir</li><li>Les demandes sont conservées côté serveur.</li></ul>${authenticated ? '<button class="secondary" id="logout">Se déconnecter</button>' : ""}`;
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
