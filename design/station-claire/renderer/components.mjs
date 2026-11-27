export const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const paths = {
  newchat: "m4 14 8-8 4 4-8 8-5 1ZM11 7l4 4M19 2v6M16 5h6",
  cpu: "M6 6h12v12H6ZM9 9h6v6H9ZM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4",
  puzzle:
    "M3 9V4h6a3 3 0 1 1 6 0h6v5a3 3 0 1 0 0 6v6h-6a3 3 0 1 0-6 0H3v-6a3 3 0 1 0 0-6Z",
  tool: "m14 6 4 4 4-4a7 7 0 0 1-9 9L5 23l-4-4 8-8a7 7 0 0 1 9-9Z",
  copy: "M8 8h13v13H8ZM16 4V2H2v14h2",
  sliders: "M3 6h6M13 6h8M3 12h10M17 12h4M3 18h2M9 18h12M9 3v6M13 9v6M5 15v6",
  battery: "M2 6h18v12H2ZM22 10v4M5 9h9v6H5Z",
  more: "M12 4v1M12 11v1M12 18v1",

  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM6 11v1a6 6 0 0 0 12 0v-1M12 18v4M8 22h8",
  mute: "M9 5a3 3 0 0 1 6 1v6M6 11v1a6 6 0 0 0 10.2 4.3M12 18v4M8 22h8M3 3l18 18",
  folder: "M3 6h7l2 3h9v11H3Z",
  file: "M6 3h8l4 4v14H6ZM14 3v5h4M9 12h6M9 16h6",
  home: "m3 11 9-8 9 8M5 10v11h5v-7h4v7h5V10",
  activity: "M2 13h5l3-8 4 15 3-7h5",
  menu: "M5 6h14M5 12h14M5 18h14",
  back: "m14 5-7 7 7 7M7 12h14",
  search: "M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm6 14 5 5",
  chevron: "m9 5 7 7-7 7",
  down: "m5 9 7 7 7-7",
  check: "m5 12 4 4L20 5",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 3v7l5 3",
  settings:
    "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM8 3l-2 2 1 3-4 1v5l4 1-1 3 2 2 3-1 1 3h3l1-3 3 1 2-2-1-3 2-1v-4l-3-1 1-3-2-2-3 1-1-2h-4Z",
  team: "M8 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM2 21v-4a6 6 0 0 1 12 0v4M17 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 4 5v2",
  plus: "M12 4v16M4 12h16",
  pen: "m5 15 11-11 4 4L9 19l-5 1ZM14 6l4 4",
  attach: "m9 13 7-7a4 4 0 0 1 6 6L11 23a6 6 0 0 1-8-8L14 4",
  send: "m3 3 19 9-19 9 4-9ZM7 12h15",
  stop: "M6 6h12v12H6Z",
  pause: "M7 5v14M17 5v14",
  play: "m8 4 12 8-12 8Z",
  close: "m5 5 14 14M19 5 5 19",
  bell: "M5 16h14l-2-4V8a5 5 0 0 0-10 0v4Zm5 4h4",
  lock: "M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3",
  link: "m9 15 6-6M8 17l-2 2a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0M14 7l2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0",
  spark: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3",
  calendar: "M4 6h16v15H4ZM4 10h16M8 3v6M16 3v6",
  globe:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM2 12h20M12 2c-5 5-5 15 0 20M12 2c5 5 5 15 0 20",
  book: "M3 4c4-1 7 0 9 2 2-2 5-3 9-2v16c-4-1-7 0-9 2-2-2-5-3-9-2ZM12 6v16",
  layers: "m12 3 10 5-10 5L2 8ZM2 12l10 5 10-5M2 16l10 5 10-5",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  upload: "M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5",
  refresh: "M20 8a9 9 0 1 0 1 8M20 3v6h-6",
  shield: "m12 2 9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6Zm-5 10 3 3 7-7",
  warning: "m12 3 10 18H2ZM12 9v5M12 17v1",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 10v7M12 7v1",
  trash: "M4 6h16M8 6V3h8v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
  server: "M3 3h18v7H3ZM3 14h18v7H3ZM7 6h1M7 17h1",
  code: "m8 5-6 7 6 7M16 5l6 7-6 7",
  terminal: "m4 5 7 7-7 7M12 19h8",
  eye: "M2 12s4-8 10-8 10 8 10 8-4 8-10 8S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
  headphones: "M4 13V11a8 8 0 0 1 16 0v2M4 12H2v8h5v-8ZM20 12h2v8h-5v-8",
  phone: "M6 3h12v18H6ZM10 18h4",
  image: "M3 3h18v18H3Zm3 14 4-5 4 4 3-3 4 6M8 7h1",
  help: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9a3 3 0 0 1 6 0c0 2-3 2-3 5M12 17v1",
  wifi: "M2 8a15 15 0 0 1 20 0M6 12a9 9 0 0 1 12 0M10 16a3 3 0 0 1 4 0M12 20v1",
  budget: "M3 4h18v16H3ZM3 8h18M14 12h7v5h-7Z",
};
export function icon(name = "file", size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] ?? paths.file}"/></svg>`;
}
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
export const brand = () =>
  '<div class="masthead"><svg class="masthead-frame" viewBox="0 0 360 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 34 18 16H88L110 39H250L272 16H342L360 34" fill="none" stroke="#b3b9e3" stroke-width="0.7"/></svg><i></i><img src="/assets/logo.png" alt="Nora"><i></i></div>';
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
