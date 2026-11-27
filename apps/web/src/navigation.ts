import { navigation } from "./catalog.js";
import { icon } from "./design-kit.js";
import { state } from "./state.js";
import { preferences } from "./store.js";
import { href, route } from "./router.js";
import { esc } from "./ui.js";
const dialog = () =>
  document.querySelector<HTMLDialogElement>("#navigation-menu")!;
export function syncNavigation() {
  document
    .querySelector(".menu-trigger")
    ?.setAttribute("aria-expanded", String(dialog().open));
}
export function closeNavigation() {
  dialog().close();
  syncNavigation();
}
export function openNavigation() {
  const current = route().id;
  const active = ["S021", "S122", "S116", "S128"].includes(current)
    ? "S019"
    : ["S009", "S010", "S011", "S012"].includes(current)
      ? "S007"
      : ["S110", "S111", "S112", "S113"].includes(current)
        ? "S109"
        : current === "S121" || current === "S060"
          ? "S055"
          : ["S039", "S040"].includes(current)
            ? "S037"
            : current;
  const groups = [
    { label: "Mon espace", ids: ["S003", "S019", "S007", "S037"] },
    { label: "Personnaliser", ids: ["S109", "S055", "S061", "S079"] },
  ];
  dialog().innerHTML = `<header class="navigation-head"><img src="/assets/drone.png" alt=""><div><h2 id="navigation-title">Menu</h2><p title="${esc(preferences().name)}">${esc(preferences().name)}<span> · ${state.authenticated ? "Connecté" : "Non connecté"}</span></p></div><button class="iconbutton" data-action="menu-close" aria-label="Fermer le menu" autofocus>${icon("close", 20)}</button></header><div class="navigation-body"><button class="button primary navigation-new" data-action="new-chat">${icon("newchat", 18)}Nouvelle conversation</button><nav class="menu-groups" aria-label="Menu principal">${groups
    .map(
      (group) =>
        `<section><h3>${group.label}</h3><div class="navigation-grid">${navigation
          .filter(([id]) => group.ids.includes(id))
          .map(
            ([id, label, ico]) =>
              `<a href="${href(id)}" ${id === active ? 'aria-current="page"' : ""}>${icon(ico, 19)}<span>${esc(label)}</span></a>`,
          )
          .join("")}</div></section>`,
    )
    .join(
      "",
    )}</nav></div><footer class="navigation-account"><span><i class="connection-dot"></i>${state.authenticated ? "Espace privé" : "Connexion requise"}</span><button class="button text" data-action="${state.authenticated ? "logout" : "connection"}">${icon("lock", 16)}${state.authenticated ? "Déconnexion" : "Se connecter"}</button></footer>`;
  if (!dialog().open) dialog().showModal();
  syncNavigation();
}
export function initNavigation() {
  const menu = dialog();
  menu.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const controls = [
      ...menu.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),[tabindex="0"]',
      ),
    ];
    const first = controls[0],
      last = controls.at(-1);
    if (
      (event.shiftKey && document.activeElement === first) ||
      (!event.shiftKey && document.activeElement === last)
    ) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  });
  let pressedOutside = false;
  const outside = (event: MouseEvent) => {
    const rect = menu.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  };
  menu.addEventListener("pointerdown", (event) => {
    pressedOutside = event.target === menu && outside(event);
  });
  menu.addEventListener("click", (event) => {
    if (pressedOutside && event.target === menu && outside(event))
      closeNavigation();
    pressedOutside = false;
    if (
      (event.target as Element).closest(
        "a,[data-action]:not([data-action='menu-close'])",
      )
    )
      closeNavigation();
  });
  menu.addEventListener("close", () => {
    if (!menu.open) menu.replaceChildren();
    syncNavigation();
  });
}
