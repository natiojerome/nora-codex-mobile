import { icon } from "./design-kit.js";
export function appHeader() {
  return `<header class="app-header"><a class="masthead" href="#/S003" aria-label="Nora · Accueil"><img src="/assets/logo.png" alt="Nora"></a><span class="header-signal" aria-hidden="true"></span><button class="iconbutton menu-trigger" data-action="menu-open" aria-label="Menu" aria-haspopup="dialog" aria-controls="navigation-menu" aria-expanded="false">${icon("menu", 21)}</button></header>`;
}
