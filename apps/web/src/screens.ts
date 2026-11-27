import type { Mission } from "./api.js";
import { esc, icon, statuses } from "./ui.js";

export const titles = {
  home: "Le QG",
  chat: "Conversation",
  projects: "Projets",
  activity: "Activité",
};
export type View = keyof typeof titles;
interface ScreenState {
  view: View;
  authenticated: boolean;
  missions: Mission[];
  sessionId?: string | undefined;
  nextAfter: string | null;
  pending: boolean;
  draft: string;
}
const active = (m: Mission) => ["queued", "running"].includes(m.status);

function connection() {
  return `<div class="connection-note"><h2>Tu consultes l’aperçu public</h2><p>Connecte-toi avec ton lien personnel pour envoyer une demande et retrouver tes missions.</p><button class="secondary" data-connection>Comment me connecter ?</button></div>`;
}
function cards(list: Mission[]) {
  return list
    .map(
      (m) =>
        `<button class="mission-row" data-mission="${m.id}"><span class="tile">${icon(active(m) ? "activity" : "layers")}</span><span class="row-copy"><strong>${esc(m.prompt)}</strong><small>Espace de test · ${esc(new Date(m.createdAt).toLocaleDateString("fr-FR"))}</small></span><span class="badge ${m.status}">${esc(statuses[m.status] ?? m.status)}</span></button>`,
    )
    .join("");
}
function home(s: ScreenState) {
  const busy = s.missions.filter(active).length;
  return `<section class="welcome"><div class="welcome-heading"><div><h2>${s.authenticated ? "Bonjour Jérôme." : "Bienvenue chez Nora."}</h2><p>Une demande à me confier ?</p></div><img src="/assets/nora.png" alt="" fetchpriority="high"></div>${s.authenticated ? `<button class="primary" data-view="chat">${icon("pen")} Écrire à Nora</button><div class="section-title"><h2>Suivi des missions</h2></div><button class="summary" data-view="activity"><span class="tile">${icon("activity")}</span><span><strong>${busy ? `${busy} mission${busy > 1 ? "s" : ""} en cours` : "Aucune mission en cours"}</strong><small>Voir les demandes et leurs résultats</small></span>${icon("chevron")}</button>${s.missions.length ? `<div class="section-title"><h2>Demandes récentes</h2></div>${cards(s.missions.slice(-3).reverse())}` : `<p class="muted">Tes demandes apparaîtront ici après leur envoi.</p>`}` : connection()}</section>`;
}
function chat(s: ScreenState) {
  if (!s.authenticated)
    return `<section class="chat">${connection()}</section>`;
  const history = s.missions.filter((m) => m.sessionId === s.sessionId);
  return `<section class="chat"><div class="conversation-context"><span>Espace de test · lecture seule</span><button class="secondary" id="new-chat">${icon("plus")} Nouvelle discussion</button></div>${history.length ? "" : `<div class="chat-empty"><img src="/assets/nora.png" alt=""><h2>Je t’écoute.</h2><p>Pose une question sur les fichiers de démonstration.<br>Je peux les lire, sans les modifier.</p></div>`}<div class="messages">${history.map((m) => `<article class="message you"><small>TOI</small><p>${esc(m.prompt)}</p></article><article class="message nora"><small>NORA · ${esc(statuses[m.status] ?? m.status)}</small><p>${esc(m.result ?? (m.errorCode ? "La demande a échoué. Retrouve son état dans Activité." : m.status === "cancelled" ? "Demande annulée." : m.status === "needs_reconciliation" ? "Cette demande nécessite une vérification avant de continuer." : "Je m’en occupe…"))}</p>${active(m) ? `<button class="text-button" data-cancel="${m.id}" ${m.cancelRequested ? "disabled" : ""}>${m.cancelRequested ? "Arrêt demandé" : "Arrêter cette demande"}</button>` : ""}</article>`).join("")}</div></section>`;
}
function projects() {
  return `<section><p class="intro">Un seul espace est disponible pour le moment.</p><div class="project-card"><div class="project-heading"><span class="tile">${icon("folder")}</span><div><h2>Espace de test</h2><span class="project-state">Lecture seule</span></div></div><p>Des fichiers de démonstration pour essayer Nora.</p><button class="secondary" data-view="chat">Ouvrir la conversation ${icon("chevron")}</button></div><p class="muted">La connexion de tes projets arrive dans une prochaine étape.</p></section>`;
}
function activity(s: ScreenState) {
  return `<section>${s.authenticated ? `<p class="intro">Retrouve chaque demande, son état et sa réponse.</p>${s.missions.length ? cards([...s.missions].reverse()) : '<div class="empty"><h2>Aucune demande envoyée</h2><p>Écris à Nora dans Conversation. Tu pourras suivre le résultat ici.</p></div>'}${s.nextAfter ? '<button class="secondary" id="more">Voir les demandes suivantes</button>' : ""}` : connection()}</section>`;
}
export function screen(s: ScreenState) {
  switch (s.view) {
    case "home":
      return home(s);
    case "chat":
      return chat(s);
    case "projects":
      return projects();
    case "activity":
      return activity(s);
  }
}
export function composer(s: ScreenState) {
  return `<form id="composer"><label class="sr-only" for="prompt">Ta demande à Nora</label><textarea id="prompt" rows="2" placeholder="Ta question ou ta demande…" ${s.pending ? "disabled" : ""}>${esc(s.draft)}</textarea><button class="primary send" type="submit" ${s.pending ? "disabled" : ""}>${s.pending ? "Envoi…" : "Envoyer"}</button></form>`;
}
