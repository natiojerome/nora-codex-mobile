import { icon } from "./design-kit.js";
import { esc } from "./ui.js";

/** Page-level refresh; frame places it in the common header action slot. */
export function pageRefresh(
  action: string,
  label = "Actualiser",
  busy = false,
) {
  return `<button type="button" class="iconbutton page-refresh" data-page-refresh data-action="${esc(action)}" aria-label="${esc(label)}" title="${esc(label)}" aria-busy="${busy}" ${busy ? "disabled" : ""}>${icon("refresh", 18)}</button>`;
}
