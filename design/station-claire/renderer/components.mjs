export const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
import {icon} from "./icons.mjs";
export {icon} from "./icons.mjs";
export const badge = (text, tone = "") =>
  `<span class="badge ${tone}">${esc(text)}</span>`;
export const button = (
  text,
  { type = "primary", ico = "", disabled = false } = {},
) =>
  `<button class="button ${type}" ${disabled ? "disabled" : ""}>${ico ? icon(ico, 20) : ""}${esc(text)}</button>`;
export const callout = (text, tone = "", ico = "info") =>
  `<div class="callout ${tone}">${icon(ico, 20)}<span>${esc(text)}</span></div>`;
export const backup = () =>
  `<div class="backup-label">${icon("pen", 15)} Saisie manuelle · secours</div>`;
export const scene = () =>
  `<div class="scene"><img src="/assets/drone.png" alt="Le drone de Nora"></div>`;
export const portrait = (small = false) =>
  `<div class="portrait ${small ? "small" : ""}"><img src="/assets/drone.png" alt="Le drone de Nora"></div>`;
export const card = (html, tone = "") =>
  `<section class="card ${tone}">${html}</section>`;
export const segment = (items, selected = 0) =>
  `<div class="segment">${items.map((s, i) => `<button class="${i === selected ? "selected" : ""}" aria-pressed="${i === selected}">${esc(s)}</button>`).join("")}</div>`;
export function row(
  title,
  sub = "",
  {
    ico = "file",
    status = "",
    tone = "",
    chev = true,
    end = "",
    avatar = "",
  } = {},
) {
  if (ico === "cpu" && !/Modèle|Fournisseur|modèle/i.test(title + " " + sub))
    ico = "layers";
  if (/\bSkills?\b/i.test(title)) ico = "puzzle";
  else if (/Modèle|Fournisseur/i.test(title)) ico = "cpu";
  else if (/^Prompts?\b/i.test(title)) ico = "file";
  else if (/^Outils?\b/i.test(title)) ico = "tool";
  return `<div class="row">${avatar ? `<span class="avatarmini">${esc(avatar)}</span>` : ico ? `<span class="rowicon">${icon(ico, 21)}</span>` : ""}<div class="rowmain"><strong>${esc(title)}</strong>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}</div>${status ? badge(status, tone) : ""}${end}${chev ? `<span class="chev">${icon("chevron", 16)}</span>` : ""}</div>`;
}
export const toggle = (label, on = true, { sub = "", disabled = false } = {}) =>
  row(label, sub, {
    ico: "",
    chev: false,
    end: `<label class="switch" aria-label="${esc(label)}"><input type="checkbox" ${on ? "checked" : ""} ${disabled ? "disabled" : ""}><span class="track"></span></label>`,
  });
export function field(
  label,
  value = "",
  {
    type = "text",
    help = "",
    optional = false,
    focus = false,
    error = false,
    disabled = false,
  } = {},
) {
  let input =
    type === "textarea"
      ? `<textarea ${disabled ? "disabled" : ""}>${esc(value)}</textarea>`
      : type === "select"
        ? `<select ${disabled ? "disabled" : ""}><option>${esc(value)}</option><option>Autre option</option></select>`
        : `<input type="${type === "time" ? "text" : type}" ${type === "time" ? 'inputmode="numeric" pattern="[0-9]{2}:[0-9]{2}"' : ""} value="${esc(value)}" placeholder="${esc(help ? "" : value)}" ${disabled ? "disabled" : ""} class="${focus ? "focused" : ""}">`;
  return `<label class="field ${error ? "error" : ""}"><span>${esc(label)}${optional ? ' <span class="muted">(facultatif)</span>' : ""}</span>${input}${help ? `<small>${esc(help)}</small>` : ""}</label>`;
}
export const checkbox = (label, checked = false, radio = false) =>
  `<label class="checkrow"><input type="${radio ? "radio" : "checkbox"}" ${checked ? "checked" : ""}>${esc(label)}</label>`;
export const heading = (text, sub = "") =>
  `<h2>${esc(text)}</h2>${sub ? `<p class="lead">${esc(sub)}</p>` : ""}`;
export const doc = (
  filename = "comparatif.md",
  title = "Comparatif des approches",
  text = "La piste B laisse plus de place aux documents et garde les actions à portée de main.",
) =>
  `<article class="doc"><div class="filename">${icon("file", 18)}${esc(filename)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p><ul><li>Une vue principale sur téléphone.</li><li>La voix en premier, l’écrit en secours.</li></ul></article>`;
export const bubble = (text, who = "Nora", options = {}) => {
  const user = who === "Toi" || who === "Jérôme";
  const name = user ? "Jérôme" : who;
  const time = user ? "17:32" : "17:33";
  return `<article class="bubble ${user ? "user" : "nora"}">${user ? "" : '<img class="message-avatar" src="/assets/drone.png" alt="">'}<header class="message-head"><strong>${esc(name)}</strong><time>27 nov. ${time}</time>${user ? `<button aria-label="Relancer la demande">${icon("refresh", 15)}</button>` : ""}<button aria-label="Copier le message">${icon("copy", 15)}</button></header><div class="message-body">${esc(text)}</div><footer class="message-meta"><span title="Fournisseur">${esc(options.provider ?? "OpenAI")}</span><span title="Modèle effectif">${esc(options.model ?? "GPT-5")}</span><span title="Durée de réponse">${user ? "—" : (options.duration ?? "12 s")}</span><span title="Tokens communiqués">${user ? "28 tok." : (options.tokens ?? "1 240 tok.")}</span></footer></article>`;
};
export const timeline = (steps) =>
  `<div class="timeline">${steps.map((s) => `<div class="step ${s[2] ? "active" : ""}"><strong>${esc(s[0])}</strong><div class="sub">${esc(s[1])}</div></div>`).join("")}</div>`;
export const wave = () =>
  `<div class="wave" aria-hidden="true">${[9, 17, 25, 32, 21, 14, 7].map((h) => `<i style="height:${h}px"></i>`).join("")}</div>`;
export const keyboard = () =>
  `<div class="keyboard" aria-label="Clavier AZERTY de secours">${[
    "a z e r t y u i o p",
    "q s d f g h j k l m",
    "⇧ w x c v b n ⌫",
  ]
    .map(
      (r) =>
        `<div class="keyrow">${r
          .split(" ")
          .map((k) => `<span class="key">${k}</span>`)
          .join("")}</div>`,
    )
    .join(
      "",
    )}<div class="keyrow"><span class="key widekey">123</span><span class="key widekey">☺</span><span class="key space">espace</span><span class="key widekey">retour</span></div></div>`;
export const composer = (value = "") =>
  `<div class="compose-stack"><div class="compose-options"><button>${icon("cpu", 16)} Modèle : auto ${icon("down", 12)}</button><button>${icon("file", 16)} Prompts</button><button aria-label="Réglages de la conversation">${icon("sliders", 18)}</button></div><div class="composer"><button class="iconbutton" aria-label="Ajouter du contenu">${icon("plus", 20)}</button><input aria-label="Message à Nora" placeholder="Écrire à Nora…" value="${esc(value === "Écrire à Nora…" ? "" : value)}"><button class="iconbutton mic" aria-label="Parler à Nora">${icon("mic", 21)}</button><button class="iconbutton send" aria-label="Envoyer">${icon("send", 20)}</button></div></div>`;
export {brand} from "./identity.mjs";
import {brand} from "./identity.mjs";
export const instruments = () =>
  `<div class="instrument-rail" aria-label="Contexte et quotas, exemples"><button class="instrument"><span class="mini-gauge"></span><span><small>Contexte</small><b>42 %</b></span></button><button class="instrument">${icon("battery", 22)}<span><small>Quota</small><b>71 % <em>dispo</em></b></span></button><button class="instrument">${icon("clock", 20)}<span><small>Reset</small><b>18:40</b></span></button></div>`;
export const nav = (active = "QG") =>
  `<nav class="navbar">${[
    ["QG", "home"],
    ["Projets", "folder"],
    ["Activité", "activity"],
  ]
    .map(
      ([label, ico]) =>
        `<button class="${label === active ? "active" : ""}">${icon(ico, 23)}<span>${label}</span></button>`,
    )
    .join("")}</nav>`;
export const footer = (s) => {
  if (s.footer === "none") return "";
  if (s.footer === "voice")
    return `<footer class="footer"><div class="voicecontrols"><button class="voicecontrol"><span class="circle">${icon(s.muted ? "mute" : "mic", 22)}</span>${s.muted ? "Réactiver" : "Micro"}</button><button class="voicecontrol end"><span class="circle">${icon("stop", 22)}</span>Terminer</button><button class="voicecontrol"><span class="circle">${icon("pen", 22)}</span>Écrire</button></div></footer>`;
  if (s.footer === "text")
    return `<footer class="footer">${composer(s.composer)}</footer>`;
  const buttons = s.buttons ?? [
    [
      s.manual ? "Enregistrer" : (s.voiceLabel ?? "Parler à Nora"),
      "primary",
      s.manual ? "check" : "mic",
    ],
  ];
  return `<footer class="footer"><div class="actions">${buttons.map(([t, type, ico, disabled]) => button(t, { type, ico, disabled })).join("")}</div><button class="textbackup">${icon(s.manual ? "mic" : "pen", 16)} ${s.manual ? "Décrire à Nora" : (s.textAlt ?? "Écrire à Nora")}</button></footer>`;
};
export function shell(s) {
  const conversation = s.conversation;
  const context =
    s.context && s.context !== "Aperçu visuel"
      ? s.context.replace(/ · aperçu/g, "")
      : "";
  const title = conversation
    ? (s.conversationTitle ?? "Refonte accueil")
    : s.home
      ? "Le QG"
      : (s.header ?? s.title);
  return `<main class="app ${s.keyboard ? "keyboard-open" : ""} ${s.format === "tablet" ? "tablet" : ""} ${conversation ? "conversation" : ""}" data-screen="${s.id}">${brand()}<header class="topbar"><button class="iconbutton" aria-label="${s.home ? "Recherche" : "Retour"}">${icon(s.home ? "search" : "back", 20)}</button><div class="title"><h1>${esc(title)}</h1>${context ? `<div class="context">${conversation ? "Projet · " : ""}${esc(context)}</div>` : ""}</div>${conversation ? `<button class="iconbutton" aria-label="Nouvelle conversation">${icon("newchat", 18)}</button>` : ""}<button class="iconbutton" aria-label="${s.home ? "Menu" : "Plus d’options"}">${icon(s.home ? "menu" : "more", 20)}</button></header><section class="content" aria-label="${esc(s.title)}">${conversation ? instruments() : ""}${s.html}</section>${footer(s)}${s.keyboard ? keyboard() : s.noNav || conversation ? "" : nav(s.active ?? "QG")}<div class="safearea"></div></main>`;
}
