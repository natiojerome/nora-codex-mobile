import { diagnosticPanel } from "./overview.js";
import { librarySettingsMarkup } from "./library.js";
import { frame, input } from "./components.js";
import { accountProfileSection } from "./connections.js";
import { preferences, pendingProfileChanges } from "./store.js";
import { providerSettings } from "./engine-setup.js";
import { notificationSettingsMarkup } from "./notifications.js";
import { executionSummary } from "./execution.js";
import { state } from "./state.js";
import { route, href } from "./router.js";
import { icon } from "./design-kit.js";
import { esc } from "./ui.js";
import type { Screen } from "./catalog.js";
type Tab = "general" | "notifications" | "system";
let draft:
  | {
      owner: string | undefined;
      name: string;
      scale: string;
      reduceMotion: boolean;
    }
  | undefined;
export function clearSettingsDraft() {
  draft = undefined;
}
let navigateSettings: (() => void) | undefined;
export function initSettingsNavigation(navigate: () => void) {
  navigateSettings = navigate;
}
export function selectSettingsTab(value: string) {
  if (!["general", "notifications", "system"].includes(value)) return;
  if (value === (route().settingsTab ?? "general")) return;
  if (!navigateSettings) return;
  captureSettingsDraft();
  history.replaceState(
    history.state,
    "",
    href("S079", { settingsTab: value, session: route().session }),
  );
  navigateSettings();
  document.querySelector(".actual > .content")?.scrollTo(0, 0);
}
export function captureSettingsDraft() {
  if (route().id !== "S079") {
    clearSettingsDraft();
    return;
  }
  const form = document.querySelector<HTMLFormElement>("#preferences-form");
  if (form) {
    const data = new FormData(form);
    draft = {
      owner: state.account?.account?.id,
      name: String(data.get("name") ?? ""),
      scale: String(data.get("scale") ?? "normal"),
      reduceMotion: data.has("reduceMotion"),
    };
  }
}
export function settingsPage(meta: Screen) {
  const tab: Tab =
    route().settingsTab ?? (route().id === "S085" ? "system" : "general");
  const tabs: [Tab, string][] = [
    ["general", "Général"],
    ["notifications", "Notifications"],
    ["system", "Système"],
  ];
  const tools = `<div id="settings-toolbar"><div class="segment settings-tabs" role="tablist" aria-label="Réglages">${tabs.map(([id, label]) => `<a href="${esc(href("S079", { settingsTab: id, session: route().session }))}" data-native-navigation role="tab" id="settings-tab-${id}" aria-controls="settings-panel" aria-selected="${tab === id}" tabindex="${tab === id ? 0 : -1}" class="${tab === id ? "selected" : ""}" data-tab="${id}">${label}</a>`).join("")}</div></div>`;
  const p =
    draft && draft.owner === state.account?.account?.id ? draft : preferences();
  let content = "";
  if (tab === "general")
    content = `${accountProfileSection()}${librarySettingsMarkup()}${pendingProfileChanges().length ? `<button class="button soft" data-action="profile-pending">Modifications en attente (${pendingProfileChanges().length})</button>` : ""}<form id="preferences-form" class="settings-card"><div class="settings-fields">${input("name", "Prénom", p.name, "text", true)}<label class="field"><span>Taille du texte</span><select name="scale"><option value="normal" ${p.scale === "normal" ? "selected" : ""}>Normale</option><option value="large" ${p.scale === "large" ? "selected" : ""}>Grande</option></select></label></div><label class="checkrow"><input name="reduceMotion" type="checkbox" ${p.reduceMotion ? "checked" : ""}>Réduire les animations</label><div class="settings-actions"><button class="button primary">Enregistrer</button></div></form><div class="settings-session"><button type="button" class="button text danger" data-action="logout">${icon("lock", 18)}Déconnexion</button></div>`;
  if (tab === "notifications")
    content = `<section id="settings-notification-panel" class="settings-card">${notificationSettingsMarkup()}</section>`;
  if (tab === "system") {
    const e = state.engine;
    content =
      diagnosticPanel() +
      `<section class="settings-card"><h2>Par défaut pour les nouvelles conversations</h2><div class="settings-option"><span><strong>Modèle</strong><small>${esc(e?.profile?.model ?? "À choisir")}</small></span><button class="button soft" data-action="model-open-default" ${!e?.available ? "disabled" : ""} aria-label="Modifier le modèle par défaut">Modifier</button></div><div class="settings-option"><span><strong>Exécution</strong><small>${esc(executionSummary())}</small></span><button class="button soft" data-action="execution-global" aria-label="Modifier le mode par défaut">Modifier</button></div></section><section class="settings-card"><h2>Fournisseurs</h2>${providerSettings()}</section><details class="settings-card settings-diagnostic"><summary>Diagnostic technique</summary><dl><div><dt>Codex</dt><dd>${esc(e?.version ?? "Non communiqué")}</dd></div><div><dt>État</dt><dd>${e?.available ? "Joignable" : "Indisponible"}</dd></div><div><dt>Configuration</dt><dd>${e?.ready ? "Prête" : "À terminer"}</dd></div></dl></details>`;
  }
  return frame(
    meta,
    tools +
      `<div class="settings-layout" id="settings-panel" role="tabpanel" aria-labelledby="settings-tab-${tab}">${content}</div>`,
    { title: "Réglages", subtitle: "", noNav: true },
  );
}
let focusRequested: string | undefined;
export function syncSettingsFocus() {
  const selected = document.querySelector<HTMLAnchorElement>(
    `.settings-tabs [data-tab="${focusRequested}"][aria-selected=true]`,
  );
  if (focusRequested && selected) {
    selected.focus();
    focusRequested = undefined;
  }
}
// Links remain usable if this enhancement or the application dispatcher fails.
document.addEventListener("click", (event) => {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  const link =
    event.target instanceof Element
      ? event.target.closest<HTMLAnchorElement>(".settings-tabs a[data-tab]")
      : null;
  if (!link || link.target || link.hasAttribute("download")) return;
  try {
    selectSettingsTab(link.dataset.tab ?? "");
    const selected = document.getElementById(link.id);
    if (selected?.getAttribute("aria-selected") === "true")
      event.preventDefault();
  } catch {
    // Let the browser follow the href; never leave an inert control after an error.
  }
});
document.addEventListener("keydown", (event) => {
  const target = event.target;
  if (
    !(target instanceof HTMLElement) ||
    !target.matches(".settings-tabs [role=tab]") ||
    !["ArrowLeft", "ArrowRight", "Home", "End", " "].includes(event.key)
  )
    return;
  if (event.key === " ") {
    event.preventDefault();
    target.click();
    return;
  }
  const tabs = [
      ...document.querySelectorAll<HTMLAnchorElement>(
        ".settings-tabs [role=tab]",
      ),
    ],
    index = tabs.indexOf(target as HTMLAnchorElement);
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? tabs.length - 1
        : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) %
          tabs.length;
  event.preventDefault();
  focusRequested = tabs[next]!.dataset.tab!;
  selectSettingsTab(focusRequested);
});
