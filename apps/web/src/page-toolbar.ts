import { state } from "./state.js";
import { icon } from "./design-kit.js";
import { esc } from "./ui.js";

/** Page-level refresh; frame places it in the common header action slot. */
export function pageRefresh(
  action: string,
  label = "Actualiser",
  busy = false,
) {
  busy ||= !!currentRefresh()?.busy && refresh?.action === action;
  return `<button type="button" class="iconbutton page-refresh" data-page-refresh data-action="${esc(action)}" aria-label="${esc(label)}" title="${esc(label)}" aria-busy="${busy}" ${busy ? "disabled" : ""}>${icon("refresh", 18)}</button>`;
}

type Refresh = {
  owner: string | undefined;
  url: string;
  action: string;
  busy: boolean;
  error: string;
};
let refresh: Refresh | undefined;
function currentRefresh() {
  if (
    !state.authenticated ||
    refresh?.owner !== state.account?.account?.id ||
    refresh?.url !== location.href
  )
    refresh = undefined;
  return refresh;
}

export function pageRefreshFeedback() {
  const message = currentRefresh()?.error;
  return message
    ? `<p class="account-error page-refresh-error" role="alert">${esc(message)}</p>`
    : "";
}
export async function refreshPage(
  action: string,
  read: () => Promise<unknown>,
  render: () => void,
) {
  if (!state.authenticated || currentRefresh()?.busy) return;
  const task: Refresh = {
    owner: state.account?.account?.id,
    url: location.href,
    action,
    busy: true,
    error: "",
  };
  refresh = task;
  render();
  try {
    await read();
  } catch (e) {
    task.error =
      e instanceof Error ? e.message : "Actualisation indisponible. Réessaie.";
  } finally {
    task.busy = false;
    if (refresh === task && currentRefresh() === task) render();
  }
}
