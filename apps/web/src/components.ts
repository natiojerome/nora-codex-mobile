import { brand, icon } from "./design-kit.js";
import { esc, statuses } from "./ui.js";
import type { Mission } from "./api.js";
import { state } from "./state.js";
import { preferences, title } from "./store.js";
import { route, href } from "./router.js";
import type { Screen } from "./catalog.js";
export const busy = (m: Mission) => ["queued", "running"].includes(m.status);
export const action = (id: string, label: string, ico = "", type = "soft") =>
  `<button class="button ${type}" data-action="${id}">${ico ? icon(ico, 18) : ""}${esc(label)}</button>`;
export const link = (
  id: string,
  label: string,
  ico = "file",
  params: Record<string, string | undefined> = {},
) =>
  `<a class="route-row" href="${href(id, params)}"><span class="rowicon">${icon(ico, 20)}</span><span>${esc(label)}</span>${icon("chevron", 16)}</a>`;
export const note = (text: string) =>
  `<div class="callout">${icon("info", 18)}<span>${esc(text)}</span></div>`;
export const empty = (heading: string, text: string) =>
  `<section class="empty-state"><h2>${esc(heading)}</h2><p>${esc(text)}</p></section>`;
export const access = () =>
  empty(
    "Ton espace est privé",
    "Ouvre ton lien personnel pour envoyer une demande et retrouver tes conversations.",
  ) + action("connection", "Comment me connecter ?", "lock");
export function stamp(date: string) {
  const d = new Date(date);
  return Number.isFinite(d.getTime())
    ? new Intl.DateTimeFormat("fr-FR", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Indian/Reunion",
      }).format(d)
    : "Date non communiquée";
}
export function sessionTitle(id: string) {
  return (
    title(id) ??
    state.missions.find((m) => m.sessionId === id)?.prompt.slice(0, 65) ??
    "Nouvelle conversation"
  );
}
export function selected() {
  return (
    state.missions.find(
      (m) => m.id === (route().mission ?? state.selectedMission),
    ) ?? state.missions.at(-1)
  );
}
export function missionRows(list: Mission[]) {
  return list
    .map(
      (m) =>
        `<a class="mission-entry" href="${href("S021", { session: m.sessionId, mission: m.id })}"><span class="rowicon">${icon(busy(m) ? "activity" : "file", 20)}</span><span class="rowmain"><strong>${esc(m.prompt)}</strong><small>${esc(stamp(m.createdAt))}</small></span><span class="badge ${m.status === "failed" ? "bad" : ""}">${esc(statuses[m.status] ?? m.status)}</span></a>`,
    )
    .join("");
}
export function counters() {
  return `<div class="instrument-rail"><a class="instrument" href="${href("S117")}"><span class="mini-gauge unknown"></span><span><small>Contexte</small><b>—</b></span></a><a class="instrument" href="${href("S118")}">${icon("battery", 20)}<span><small>Quota</small><b>—</b></span></a><a class="instrument" href="${href("S118")}">${icon("clock", 20)}<span><small>Reset</small><b>—</b></span></a></div>`;
}
export function message(m: Mission, user: boolean) {
  const id = esc(m.id),
    status = statuses[m.status] ?? m.status;
  const elapsed =
    !user && !busy(m) && m.updatedAt
      ? Math.max(
          0,
          Math.round(
            (Date.parse(m.updatedAt) - Date.parse(m.createdAt)) / 1000,
          ),
        )
      : null;
  const text = user
    ? m.prompt
    : (m.result ??
      (m.status === "cancelled"
        ? "Demande annulée."
        : m.status === "failed"
          ? "La demande a échoué. Le détail est disponible dans Activité."
          : m.status === "needs_reconciliation"
            ? "Une vérification est nécessaire avant toute nouvelle tentative."
            : m.status === "queued"
              ? "Ta demande est en file d’attente."
              : "Je m’en occupe…"));
  return `<article data-mission="${id}" class="bubble ${user ? "user" : "nora"}">${user ? "" : '<img class="message-avatar" src="/assets/drone.png" alt="">'}<header class="message-head"><strong>${esc(user ? preferences().name : "Nora")}</strong><time title="Heure de La Réunion">${esc(stamp(user ? m.createdAt : (m.updatedAt ?? m.createdAt)))}</time>${user ? `<button aria-label="Relancer la demande" data-action="retry" data-mission="${id}">${icon("refresh", 15)}</button>` : ""}<button aria-label="Copier le message" data-action="copy" data-mission="${id}" data-who="${user ? "user" : "nora"}">${icon("copy", 15)}</button></header><div class="message-body">${esc(text)}${!user && busy(m) ? `<div class="message-status">${esc(status)} ${action("cancel", "Arrêter", "stop")}</div>` : ""}</div><footer class="message-meta"><span title="Fournisseur non communiqué">—</span><span title="Modèle effectif non communiqué">—</span><button data-action="response-details" data-mission="${id}" title="Temps écoulé, attente comprise">${elapsed === null ? "—" : elapsed + " s"}</button><button data-action="response-details" data-mission="${id}" title="Tokens non communiqués">— tok.</button></footer></article>`;
}
export function composer() {
  return `<footer class="footer"><form id="composer" class="compose-stack"><div class="compose-options"><button type="button" data-go="S121">${icon("cpu", 16)} <span class="engine-model-label">${esc(state.engine?.profile?.model ?? "Modèle")}</span> ${icon("down", 12)}</button><button type="button" data-go="S109">${icon("file", 16)} Prompts</button><button type="button" data-go="S116" aria-label="Réglages de la conversation">${icon("sliders", 18)}</button></div>${state.attachments.length ? `<div class="attached-files">${state.attachments.map((f) => `<button type="button" data-action="remove-file" data-file="${f.id}">${icon("attach", 14)}${esc(f.name)} ${icon("close", 12)}</button>`).join("")}</div>` : ""}<div class="composer"><button type="button" class="iconbutton" data-go="S115" aria-label="Ajouter du contenu">${icon("plus", 20)}</button><textarea id="prompt" rows="1" aria-label="Ta demande à Nora" placeholder="Écrire à Nora…" maxlength="40000" ${state.pending ? "disabled" : ""}>${esc(state.draft)}</textarea><button type="button" class="iconbutton mic" data-action="voice" aria-label="Parler à Nora">${icon("mic", 21)}</button><button type="submit" class="iconbutton send" aria-label="Envoyer" ${state.pending ? "disabled" : ""}>${icon(state.pending ? "clock" : "send", 20)}</button></div></form></footer>`;
}
export function frame(
  meta: Screen,
  body: string,
  options: {
    chat?: boolean;
    title?: string;
    footer?: string;
    private?: boolean;
    noNav?: boolean;
  } = {},
) {
  const chat = options.chat === true;
  const title = options.title ?? meta.title;
  const locked = options.private !== false && !state.authenticated;
  const active =
    meta.domain === "Projets"
      ? "Projets"
      : ["S037", "S038", "S039", "S040", "S041", "S042"].includes(meta.id)
        ? "Activité"
        : "QG";
  const side = `<aside class="runtime-sidebar" aria-label="Menu latéral">${[
    ["S003", "QG", "home"],
    ["S007", "Projets", "folder"],
    ["S013", "Demandes", "check"],
    ["S019", "Conversations", "book"],
    ["S031", "Agents", "team"],
    ["S043", "Skills", "puzzle"],
    ["S109", "Prompts", "file"],
    ["S049", "Routines", "calendar"],
    ["S052", "Workflows", "link"],
    ["S067", "Fichiers", "folder"],
    ["S073", "Mémoire", "book"],
    ["S055", "Modèles", "cpu"],
    ["S061", "Connexions", "link"],
    ["S079", "Réglages", "sliders"],
  ]
    .map(
      ([id, label, ico]) =>
        `<a href="${href(id!)}" class="${id === meta.id ? "selected" : ""}">${icon(ico, 18)}${label}</a>`,
    )
    .join("")}</aside>`;
  return `<div class="runtime-shell">${side}<main class="app actual ${chat ? "conversation" : ""}" data-screen="${meta.id}">${brand()}<header class="topbar">${["S003", "S097"].includes(meta.id) ? `<button class="iconbutton" data-go="S004" aria-label="Recherche">${icon("search", 20)}</button>` : `<button class="iconbutton" data-action="back" aria-label="Retour">${icon("back", 20)}</button>`}<div class="title"><h1>${esc(title)}</h1>${chat ? '<div class="context">Projet · Espace de test</div>' : ""}</div>${chat ? `<button class="iconbutton" data-action="new-chat" aria-label="Nouvelle conversation">${icon("newchat", 20)}</button>` : ""}<button class="iconbutton" data-go="${chat ? "S128" : "S006"}" aria-label="Menu">${icon("menu", 20)}</button></header><section class="content" tabindex="-1">${locked ? access() : body}</section>${!locked && chat ? composer() : (options.footer ?? "")}${
    chat || options.noNav
      ? ""
      : `<nav class="navbar" aria-label="Navigation principale">${[
          ["QG", "home", "S003"],
          ["Projets", "folder", "S007"],
          ["Activité", "activity", "S037"],
        ]
          .map(
            ([label, ico, id]) =>
              `<a class="${label === active ? "active" : ""}" href="${href(id!)}">${icon(ico, 22)}<span>${label}</span></a>`,
          )
          .join("")}</nav>`
  }<div class="safearea"></div></main></div>`;
}
export function input(
  name: string,
  label: string,
  value = "",
  type = "text",
  required = false,
) {
  return `<label class="field"><span>${esc(label)}</span>${type === "textarea" ? `<textarea name="${name}" maxlength="16000" ${required ? "required" : ""}>${esc(value)}</textarea>` : `<input name="${name}" type="${type}" value="${esc(value)}" maxlength="120" ${required ? "required" : ""}>`}</label>`;
}
