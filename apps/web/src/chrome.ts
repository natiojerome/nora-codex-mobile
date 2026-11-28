import { href } from "./router.js";
import { icon } from "./design-kit.js";
import { avatar } from "./avatars.js";
import { esc } from "./ui.js";
export function appHeader(
  options: {
    title?: string;
    subtitle?: string;
    tools?: string;
    extra?: string;
  } = {},
) {
  return `<div class="app-head"><header class="app-header"><a class="masthead" href="${href("S003")}" aria-label="Nora · Accueil">${avatar("nora", "brand-avatar")}<span>Nora</span></a><div class="topbar"><div class="title"><h1 title="${esc(options.title ?? "Nora")}">${esc(options.title ?? "Nora")}</h1><div class="context">${esc(options.subtitle ?? "Ton assistante personnelle")}</div></div></div><button class="iconbutton menu-trigger" data-action="menu-open" aria-label="Menu" aria-haspopup="dialog" aria-controls="navigation-menu" aria-expanded="false">${icon("menu", 20)}</button></header>${options.extra ?? ""}${options.tools ? `<div class="page-tools">${options.tools}</div>` : ""}</div>`;
}
