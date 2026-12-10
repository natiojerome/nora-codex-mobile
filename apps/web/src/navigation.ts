import { fileExplorerControl } from "./workspace-file-controls.js";
import { navigationGroups, navigationHref } from "./navigation-groups.js";
import { assistantLabel } from "./assistant.js";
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
  const active =
    current === "S160"
      ? "S159"
      : current === "S158"
        ? "S157"
        : ["S021", "S122", "S116", "S128"].includes(current)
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
  const groups = navigationGroups;
  dialog().innerHTML = `<header class="navigation-head"><div><h2 id="navigation-title">Explorer</h2></div><button class="iconbutton" data-action="menu-close" aria-label="Fermer le menu" autofocus>${icon("close", 20)}</button></header><div class="navigation-body"><nav class="menu-groups" aria-label="Menu principal">${groups
    .map(
      (group) =>
        `<section class="menu-${group.kind}">${group.label ? `<h3>${esc(group.label)}</h3>` : ""}<div class="navigation-grid">${group.ids
          .map((id) => navigation.find((entry) => entry[0] === id))
          .filter((entry): entry is (typeof navigation)[number] => !!entry)
          .map(
            ([id, label, ico]) =>
              `<a href="${navigationHref(id)}" ${id === active ? 'aria-current="page"' : ""}>${icon(ico, 20)}<span>${esc(id === "S055" ? "Fournisseurs" : id === "S061" ? "MCP" : assistantLabel(label))}</span>${icon("chevron", 14)}</a>`,
          )
          .join(
            "",
          )}${group.kind === "primary" && state.authenticated ? fileExplorerControl() : ""}</div></section>`,
    )
    .join(
      "",
    )}</nav></div><footer class="navigation-account"><span class="account-name"><b class="user-avatar">${esc(preferences().name.slice(0, 1).toUpperCase())}</b>${esc(preferences().name)}</span><a href="${href("S079")}">${icon("settings", 19)}Réglages</a><button class="iconbutton" data-action="${state.authenticated ? "logout" : "connection"}" aria-label="${state.authenticated ? "Déconnexion" : "Se connecter"}">${icon("lock", 17)}</button></footer>`;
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
