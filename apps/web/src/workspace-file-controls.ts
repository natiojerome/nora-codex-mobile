import { fileExplorerAction } from "./catalog.js";
import { icon } from "./design-kit.js";
export function fileExplorerControl(compact = false) {
  const { label, action, icon: ico } = fileExplorerAction;
  return `<button type="button" class="${compact ? "iconbutton" : "workspace-files-trigger"}" data-action="${action}" aria-label="${label}" title="${label}">${icon(ico, compact ? 20 : 18)}${compact ? "" : `<span>${label}</span>`}</button>`;
}
