import { esc } from "./ui.js";
import { state } from "./state.js";
import { route } from "./router.js";
import type { Mission } from "./api.js";

const size = 100;
let view = "",
  anchor: string | undefined;
export function chooseHistoryWindow(id: string | undefined) {
  anchor = id;
}
export function historyWindow(items: Mission[]) {
  const r = route();
  const key = [state.account?.account?.id, state.session, r.mission].join(":");
  if (view !== key) {
    view = key;
    anchor = r.mission;
  }
  const index = anchor ? items.findIndex((m) => m.id === anchor) : -1;
  const last = Math.max(0, items.length - size);
  const start = index < 0 ? last : Math.min(index, last);
  const go = (from: number, label: string) =>
    `<button class="button soft" data-action="history-window" data-start="${esc(items[from]?.id ?? "")}">${label}</button>`;
  return {
    entries: items.slice(start, start + size),
    older: start ? go(Math.max(0, start - size), "Demandes précédentes") : "",
    newer:
      start < last
        ? `<div class="history-next">${go(Math.min(last, start + size), "Demandes suivantes")}${go(items.length, "Aller à la fin")}</div>`
        : "",
  };
}
