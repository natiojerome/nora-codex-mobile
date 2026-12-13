import { assistantName } from "./assistant.js";
import { notificationUnread, notificationOwner } from "./notification-state.js";
import { state } from "./state.js";
import { backDestination } from "./back-navigation.js";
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
    actions?: string;
  } = {},
) {
  const count =
    notificationOwner === state.account?.account?.id ? notificationUnread : 0;
  const back = backDestination();
  const backControl = back
    ? `<button class="page-back" data-action="navigate-back" data-fallback="${esc(back.url)}" aria-label="${esc(back.label)}">${icon("back", 18)}<span>Retour</span></button>`
    : "";
  const extra = options.extra
    ? options.extra.replace(
        '<div class="conversation-controls">',
        `<div class="conversation-controls">${backControl}`,
      )
    : back
      ? `<div class="page-return">${backControl}</div>`
      : "";
  return `<div class="app-head"><header class="app-header"><a class="masthead" href="${href("S003")}" aria-label="${esc(assistantName())} · Accueil">${avatar("nora", "brand-avatar")}<span title="${esc(assistantName())}">${esc(assistantName())}</span></a><div class="topbar"><div class="title"><h1 ${options.extra ? `tabindex="0"` : ""} title="${esc(options.title ?? assistantName())}">${esc(options.title ?? assistantName())}</h1><div class="context">${esc(options.subtitle ?? "Ton assistante personnelle")}</div></div></div>${options.actions ?? ""}${state.authenticated ? '<a class="iconbutton notification-trigger" href="/notifications" aria-label="Notifications">' + icon("bell", 20) + (count ? '<span class="notification-count">' + (count > 99 ? "99+" : count) + "</span>" : "") + "</a>" : ""}<button class="iconbutton menu-trigger" data-action="menu-open" aria-label="Menu" aria-haspopup="dialog" aria-controls="navigation-menu" aria-expanded="false">${icon("menu", 20)}</button></header>${extra}${options.tools ? `<div class="page-tools">${options.tools}</div>` : ""}</div>`;
}
