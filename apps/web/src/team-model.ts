import { request } from "./api.js";
import { state } from "./state.js";
import { selection, type Selection } from "./conversations.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc } from "./ui.js";
import {
  catalogControls,
  modelRows,
  updateModelList,
  type Model,
} from "./models.js";
export type Routing =
  { mode: "inherit" } | { mode: "free" } | { mode: "fixed"; engine: Selection };
let dialog: {
  fixedOnly: boolean;
  owner: string;
  location: string;
  provider: Selection["provider"];
  models: Model[];
  initialModel: string | null;
  initialEffort: string | null;
  selected: Model | undefined;
  effort: string | null;
  busy: boolean;
  error: string;
  done: (value: Routing | null) => void;
} | null = null;
let catalogueEpoch = 0;
export function closeTeamModel() {
  const d = dialog;
  dialog = null;
  if (overlayKind() === "team-model") closeOverlay();
  d?.done(null);
}
export function renderTeamModel() {
  const d = dialog;
  if (!d) return;
  if (
    d.owner !== state.account?.account?.id ||
    d.location !== location.pathname + location.search
  ) {
    closeTeamModel();
    return;
  }
  showOverlay(
    "team-model",
    d.fixedOnly ? "Modèle de la tâche" : "Modèle du spécialiste",
    `${d.fixedOnly ? "" : `<div class="model-filters"><button class="button soft" data-action="team-model-inherit">Hériter du fil</button><button class="button soft" data-action="team-model-free">Gratuit strict</button></div><p class="hint">Gratuit strict : choix OpenRouter avec tarif nul, outils et contexte suffisant. Aucun repli payant.</p>`}<label class="field"><span>Fournisseur</span><select id="team-model-provider">${state.engine?.providers.map((p) => `<option value="${p.id}" ${p.id === d.provider ? "selected" : ""}>${esc(p.name)}${p.connected ? "" : " · non connecté"}</option>`).join("")}</select></label>${d.error ? `<p role="alert">${esc(d.error)}</p>` : ""}${d.busy ? '<p role="status">Chargement des modèles…</p>' : catalogControls() + `<p id="model-count">${d.models.length} modèles</p><div id="model-results" class="model-results">${modelRows(d.models, d.provider, d.selected?.id ?? "", "team-model-pick")}</div>`}${d.selected ? `<label class="field"><span>Raisonnement</span><select id="team-model-effort">${d.selected.efforts.length ? d.selected.efforts.map((v) => `<option value="${esc(v)}" ${v === d.effort ? "selected" : ""}>${esc(v)}</option>`).join("") : '<option value="">Automatique</option>'}</select></label>` : ""}`,
    {
      footer: `<button class="button soft" data-action="team-model-back">${d.fixedOnly ? "Retour à la tâche" : "Retour au profil"}</button><button class="button primary" data-action="team-model-confirm" ${d.busy || !d.selected || d.selected.tools === false ? "disabled" : ""}>Choisir</button>`,
    },
  );
}
async function load() {
  const d = dialog;
  if (!d) return;
  const provider = d.provider,
    ticket = ++catalogueEpoch;
  d.busy = true;
  d.error = "";
  renderTeamModel();
  try {
    const models = await request<Model[]>(
      "/engine/models?provider=" + provider,
    );
    if (dialog === d && d.provider === provider && ticket === catalogueEpoch) {
      d.models = models;
      d.selected =
        models.find((m) => m.id === (d.selected?.id ?? d.initialModel)) ??
        models.find((m) => m.isDefault) ??
        models[0];
      d.effort =
        d.selected?.id === d.initialModel
          ? d.initialEffort
          : (d.selected?.defaultEffort ?? null);
      d.initialModel = null;
    }
  } catch (e) {
    if (dialog === d && d.provider === provider && ticket === catalogueEpoch) {
      d.error = e instanceof Error ? e.message : "Catalogue indisponible.";
      d.models = [];
      d.selected = undefined;
    }
  } finally {
    if (dialog === d && d.provider === provider && ticket === catalogueEpoch) {
      d.busy = false;
      renderTeamModel();
    }
  }
}
export async function openTeamModel(
  current: Routing,
  done: (value: Routing | null) => void,
  fixedOnly = false,
) {
  const initial =
    current.mode === "fixed"
      ? current.engine
      : (selection() ?? state.engine?.profile);
  dialog = {
    fixedOnly,
    owner: state.account?.account?.id ?? "",
    location: location.pathname + location.search,
    provider: initial?.provider ?? "chatgpt",
    models: [],
    initialModel: initial?.model ?? null,
    initialEffort: initial?.effort ?? null,
    selected: undefined,
    effort: initial?.effort ?? null,
    busy: false,
    error: "",
    done,
  };
  await load();
}
export function filterTeamModels() {
  const d = dialog;
  if (d && !d.busy)
    updateModelList(
      d.models,
      d.provider,
      d.selected?.id ?? "",
      "team-model-pick",
      document.querySelector<HTMLDialogElement>("#settings")!,
    );
}
export async function teamModelChange(target: HTMLElement) {
  if (target.id === "team-model-provider" && dialog) {
    dialog.provider = (target as HTMLSelectElement)
      .value as Selection["provider"];
    dialog.selected = undefined;
    dialog.initialModel = null;
    await load();
  } else if (target.id === "team-model-effort" && dialog)
    dialog.effort = (target as HTMLSelectElement).value || null;
  else filterTeamModels();
}
export function teamModelAction(action: string, target: HTMLElement) {
  const d = dialog;
  if (!d) return;
  if (action === "team-model-back") {
    closeTeamModel();
    return;
  }
  if (action === "team-model-more") {
    updateModelList(
      d.models,
      d.provider,
      d.selected?.id ?? "",
      "team-model-pick",
      document.querySelector<HTMLDialogElement>("#settings")!,
      true,
    );
    return;
  }
  if (action === "team-model-pick") {
    d.selected = d.models.find((m) => m.id === target.dataset.model);
    d.effort = d.selected?.defaultEffort ?? null;
    renderTeamModel();
    return;
  }
  let value: Routing | undefined;
  if (!d.fixedOnly && action === "team-model-inherit")
    value = { mode: "inherit" };
  if (!d.fixedOnly && action === "team-model-free") value = { mode: "free" };
  if (
    action === "team-model-confirm" &&
    d.selected &&
    d.selected.tools !== false
  )
    value = {
      mode: "fixed",
      engine: { provider: d.provider, model: d.selected.id, effort: d.effort },
    };
  if (value) {
    dialog = null;
    closeOverlay();
    d.done(value);
  }
}
