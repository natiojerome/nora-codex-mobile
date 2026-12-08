import { applyHtml } from "./dom.js";
import { esc } from "./ui.js";
import { icon } from "./design-kit.js";
export function profileReturnControl() {
  return location.pathname === "/agents" &&
    new URLSearchParams(location.search).get("agent") === "principal"
    ? '<button class="iconbutton" data-action="close-panel" aria-label="Revenir au profil">' +
        icon("back", 20) +
        "</button>"
    : "";
}
export function overlayKind() {
  return document.querySelector<HTMLDialogElement>("#settings")?.dataset
    .overlay;
}
export function closeOverlay() {
  document.dispatchEvent(new Event("nora-overlay-change"));
  const dialog = document.querySelector<HTMLDialogElement>("#settings");
  if (dialog) {
    dialog.close();
    dialog.replaceChildren();
    delete dialog.dataset.overlay;
    dialog.className = "";
  }
}
export function showOverlay(
  kind: string,
  title: string,
  content: string,
  options: {
    header?: string;
    leading?: string;
    tools?: string;
    toolbar?: string;
    footer?: string;
  } = {},
) {
  const dialog = document.querySelector<HTMLDialogElement>("#settings")!;
  if (dialog.dataset.overlay !== kind || !dialog.open)
    document.dispatchEvent(new Event("nora-overlay-change"));
  const template = document.createElement("template");
  template.innerHTML = content;
  const form = template.content.querySelector<HTMLFormElement>("form[id]");
  const submit = form?.querySelector<HTMLButtonElement>(
    'button.primary:not([type="button"])',
  );
  let footer = options.footer ?? "";
  if (submit && form) {
    submit.setAttribute("form", form.id);
    footer = submit.outerHTML;
    submit.remove();
  }
  const html = `${options.header ?? `<header class="panel-head">${options.leading ?? (kind === "agent-primary" ? "" : profileReturnControl())}<h2>${esc(title)}</h2>${options.tools ?? ""}<button type="button" class="iconbutton" data-action="close-panel" aria-label="Fermer">${icon("close", 20)}</button></header>`}${options.toolbar ? `<div class="overlay-toolbar">${options.toolbar}</div>` : ""}<div class="overlay-body">${template.innerHTML}</div>${footer ? `<footer class="overlay-actions">${footer}</footer>` : ""}`;
  if (dialog.dataset.overlay === kind && dialog.open) applyHtml(dialog, html);
  else {
    dialog.className = "work-overlay";
    dialog.dataset.overlay = kind;
    dialog.innerHTML = html;
  }
  dialog.setAttribute("aria-label", title);
  if (!dialog.open) dialog.showModal();
}
