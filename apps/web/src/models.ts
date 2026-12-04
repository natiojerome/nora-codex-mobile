import { profileReturnControl } from "./overlays.js";
import { request } from "./api.js";
import { state } from "./state.js";
import { selection, saveSelection, type Selection } from "./conversations.js";
import { esc, notify } from "./ui.js";
import { icon } from "./design-kit.js";
import { applyHtml } from "./dom.js";
export interface Model {
  id: string;
  name: string;
  efforts: string[];
  defaultEffort: string | null;
  isDefault: boolean;
  source: string;
  isFree?: boolean;
  pricing?: { input: number; output: number } | null;
  tools?: boolean | null;
  contextWindow?: number | null;
}
const names = {
  chatgpt: "ChatGPT",
  "openai-api": "OpenAI API",
  openrouter: "OpenRouter",
};
type Scope = "conversation" | "default";
let scope: Scope = "conversation",
  effortValue = "",
  saving = false;
const currentSelection = () =>
  scope === "default" ? state.engine?.profile : selection();
let provider: Selection["provider"] = "chatgpt",
  models: Model[] = [],
  selected: Model | undefined,
  loading = false,
  generation = 0;
const cache = new Map<string, { at: number; models: Model[] }>();
const price = (n: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 4 }).format(n);
export function modelFacts(m: Model, p: string) {
  return `<span>${p === "chatgpt" ? "Abonnement" : m.pricing ? ((m.isFree ?? (m.pricing.input === 0 && m.pricing.output === 0)) ? "Gratuit" : `${price(m.pricing.input)} / ${price(m.pricing.output)} $/M`) : "Prix non communiqué"}</span>${m.tools === null || m.tools === undefined ? "" : `<span>${m.tools ? "Outils" : "Sans outils"}</span>`}${m.contextWindow ? `<span>${new Intl.NumberFormat("fr-FR").format(m.contextWindow)} tokens</span>` : ""}`;
}
export function filterModels(
  items: Model[],
  query: string,
  cost: string,
  tools: boolean,
  sort: string,
): Model[] {
  const filtered = items.filter(
    (m) =>
      (m.id + " " + m.name)
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase()) &&
      (!tools || m.tools === true) &&
      (cost !== "free" ||
        (m.isFree ?? (m.pricing?.input === 0 && m.pricing.output === 0))) &&
      (cost !== "priced" ||
        (!!m.pricing && (m.pricing.input > 0 || m.pricing.output > 0))),
  );
  return [...filtered].sort((a, b) => {
    if (sort === "context")
      return (
        (b.contextWindow ?? -1) - (a.contextWindow ?? -1) ||
        a.name.localeCompare(b.name)
      );
    if (sort === "asc" || sort === "desc") {
      if (!a.pricing) return b.pricing ? 1 : a.name.localeCompare(b.name);
      if (!b.pricing) return -1;
      const diff =
        a.pricing.input +
        a.pricing.output -
        (b.pricing.input + b.pricing.output);
      if (diff) return sort === "asc" ? diff : -diff;
    }
    return a.name.localeCompare(b.name);
  });
}
export function catalogControls() {
  return `<div class="model-controls"><label class="model-search">${icon("search", 16)}<input id="model-search" type="search" placeholder="Rechercher un modèle" aria-label="Rechercher un modèle"></label><div class="model-filters"><select id="model-cost" aria-label="Filtrer par tarif"><option value="all">Tous</option><option value="free">Gratuits</option><option value="priced">Payants</option></select><label class="tools-filter"><input id="model-tools" type="checkbox"> Outils</label><select id="model-sort" aria-label="Trier les modèles"><option value="name">Nom A → Z</option><option value="asc">Prix ↑</option><option value="desc">Prix ↓</option><option value="context">Contexte</option></select></div></div>`;
}
export function modelRows(
  items: Model[],
  p: string,
  current: string,
  action = "model-pick",
  limit = 60,
) {
  return items.length
    ? items
        .slice(0, limit)
        .map(
          (m) =>
            `<button type="button" class="model-card ${current === m.id ? "chosen" : ""}" data-action="${action}" data-model="${esc(m.id)}"><span class="model-card-heading"><strong>${esc(m.name)}</strong>${current === m.id ? `<span class="badge">Choisi</span>` : ""}</span><small>${esc(m.id)}</small><span class="model-facts">${modelFacts(m, p)}</span></button>`,
        )
        .join("") +
        (items.length > limit
          ? `<footer class="catalog-pager"><div class="catalog-pager-info"><span>${Math.min(limit, items.length)} sur ${items.length} modèles</span><progress max="${items.length}" value="${Math.min(limit, items.length)}" aria-label="Modèles affichés"></progress></div><button type="button" class="button soft model-more" data-action="${action.replace(/-pick$/, "-more")}">Voir les ${Math.min(60, items.length - limit)} suivants ${icon("chevron", 16)}</button></footer>`
          : "")
    : `<p class="empty-state">Aucun modèle ne correspond à ces filtres.</p>`;
}
export function updateModelList(
  items: Model[],
  p: string,
  current: string,
  action: string,
  scope: ParentNode = document,
  expand = false,
) {
  const host = scope.querySelector<HTMLElement>("#model-results");
  if (!host) return;
  const val = (id: string) =>
    scope.querySelector<HTMLInputElement | HTMLSelectElement>("#" + id)
      ?.value ?? "";
  const list = filterModels(
    items,
    val("model-search"),
    val("model-cost"),
    !!scope.querySelector<HTMLInputElement>("#model-tools")?.checked,
    val("model-sort"),
  );
  const limit =
    Math.max(60, Number(host.dataset.limit) || 60) + (expand ? 60 : 0);
  host.dataset.limit = String(limit);
  applyHtml(host, modelRows(list, p, current, action, limit));
  const count = scope.querySelector("#model-count");
  if (count)
    count.textContent = `${list.length > limit ? limit + " / " : ""}${list.length} modèle${list.length > 1 ? "s" : ""}`;
}
function shell() {
  const chosen = currentSelection(),
    connected = state.engine?.providers.find(
      (p) => p.id === provider,
    )?.connected;
  return `<div class="panel-head">${profileReturnControl()}<div><small>${scope === "default" ? "Défaut des nouvelles conversations" : "Cette conversation uniquement"}</small><h2>Choisir le modèle</h2></div><button class="iconbutton" data-action="close-panel" aria-label="Fermer">${icon("close", 20)}</button></div><label class="picker-provider"><span>Fournisseur</span><select id="model-provider" aria-label="Fournisseur">${state.engine?.providers.map((p) => `<option value="${p.id}" ${p.id === provider ? "selected" : ""}>${esc(p.name)} · ${p.connected ? "connecté" : "à connecter"}</option>`).join("") ?? ""}</select></label><div id="model-catalog">${loading ? '<div class="catalog-loading" role="status"><span class="spinner"></span> Chargement…</div>' : !connected ? `<div class="picker-connect"><p>${esc(names[provider])} n’est pas connecté.</p><button type="button" class="button primary" data-action="model-connect">Connecter ${esc(names[provider])}</button></div>` : catalogControls() + `<p id="model-count">${models.length} modèles</p><div id="model-results" class="model-results">${modelRows(filterModels(models, "", "all", false, "name"), provider, selected?.id ?? chosen?.model ?? "")}</div>`}</div><form id="conversation-model-form"><div id="model-selection">${selectionBody()}</div><button class="button primary" ${loading || saving || !selected || !connected ? "disabled" : ""}>${saving ? "Enregistrement…" : scope === "default" ? "Définir par défaut" : "Appliquer à cette conversation"}</button></form>`;
}
function selectionBody() {
  return selected
    ? `<label class="field"><span>Raisonnement</span><select name="effort">${selected.efforts.length ? selected.efforts.map((e) => `<option ${e === effortValue ? "selected" : ""}>${esc(e)}</option>`).join("") : '<option value="">Automatique</option>'}</select></label>`
    : "";
}
async function load() {
  const ticket = ++generation;
  const owner = state.account?.account?.id;
  const openedAt = location.pathname + location.search;
  const cacheKey = owner + ":" + provider;
  const current = () =>
    ticket === generation &&
    owner === state.account?.account?.id &&
    openedAt === location.pathname + location.search &&
    d.open &&
    d.dataset.overlay === "model";
  loading = true;
  const d = document.querySelector<HTMLDialogElement>("#settings")!;
  d.className = "model-picker";
  d.dataset.overlay = "model";
  d.setAttribute(
    "aria-label",
    scope === "default" ? "Modèle par défaut" : "Modèle de cette conversation",
  );
  applyHtml(d, shell());
  if (!d.open) d.showModal();
  try {
    if (!state.engine?.providers.find((p) => p.id === provider)?.connected) {
      loading = false;
      models = [];
      selected = undefined;
      applyHtml(d, shell());
      return;
    }
    const hit = cache.get(cacheKey);
    const value =
      hit && hit.at > Date.now() - 60000
        ? hit.models
        : await request<Model[]>("/engine/models?provider=" + provider);
    if (!current()) return;
    models = value;
    cache.set(cacheKey, { at: Date.now(), models });
    selected =
      models.find((m) => m.id === currentSelection()?.model) ??
      models.find((m) => m.isDefault) ??
      models[0];
    effortValue =
      selected?.id === currentSelection()?.model
        ? (currentSelection()?.effort ?? selected?.defaultEffort ?? "")
        : (selected?.defaultEffort ?? "");
    loading = false;
    applyHtml(d, shell());
  } catch (error) {
    if (!current()) return;
    loading = false;
    applyHtml(d, shell());
    d.querySelector("#model-catalog")!.innerHTML =
      `<p role="alert">${esc((error as Error).message)}</p><button class="button soft" data-go="S055">Gérer les fournisseurs</button>`;
  }
}
export async function openModels(
  target: Scope = "conversation",
  preferred?: Selection["provider"],
) {
  scope = target;
  provider =
    preferred ??
    currentSelection()?.provider ??
    state.engine?.profile?.provider ??
    "chatgpt";
  selected = undefined;
  await load();
}
export async function modelAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "model-open") {
    await openModels();
    return;
  }
  if (action === "model-provider") {
    const p =
      target instanceof HTMLSelectElement
        ? target.value
        : target.dataset.provider;
    if (p && p in names) {
      provider = p as Selection["provider"];
      selected = undefined;
      await load();
    }
    return;
  }
  if (action === "model-connect") {
    document.dispatchEvent(
      new CustomEvent("nora-connect-provider", { detail: { provider, scope } }),
    );
    return;
  }
  if (action === "model-more") {
    const d = document.querySelector<HTMLDialogElement>("#settings")!;
    updateModelList(
      models,
      provider,
      selected?.id ?? "",
      "model-pick",
      d,
      true,
    );
    return;
  }
  if (action === "model-pick") {
    selected = models.find((m) => m.id === target.dataset.model);
    effortValue = selected?.defaultEffort ?? "";
    const d = document.querySelector<HTMLDialogElement>("#settings")!;
    updateModelList(models, provider, selected?.id ?? "", "model-pick", d);
    d.querySelector("#model-selection")!.innerHTML = selectionBody();
    d.querySelector<HTMLButtonElement>("form button.primary")!.disabled =
      !selected;
    return;
  }
  render();
}
export function filterPicker() {
  const d = document.querySelector<HTMLDialogElement>("#settings");
  if (d?.open && d.classList.contains("model-picker")) {
    const host = d.querySelector<HTMLElement>("#model-results");
    if (host) {
      host.dataset.limit = "60";
      host.scrollTop = 0;
    }
    updateModelList(models, provider, selected?.id ?? "", "model-pick", d);
  }
}
export async function saveConversationModel(
  form: HTMLFormElement,
  render: () => void,
) {
  if (!selected || saving) return;
  const value = {
    provider,
    model: selected.id,
    effort: String(new FormData(form).get("effort") ?? "") || null,
  };
  saving = true;
  const button = form.querySelector<HTMLButtonElement>("button.primary");
  if (button) {
    button.disabled = true;
    button.textContent = "Enregistrement…";
  }
  try {
    if (scope === "default") {
      const profile = state.engine?.profile;
      if (!profile) throw Error("Termine la configuration initiale.");
      state.engine = await request("/engine/save", "POST", {
        ...value,
        name: profile.name,
        timezone: profile.timezone,
      });
    } else await saveSelection(value);
    document.querySelector<HTMLDialogElement>("#settings")?.close();
    notify(
      scope === "default"
        ? "Défaut enregistré pour les nouvelles conversations."
        : "Modèle enregistré pour cette conversation.",
    );
    render();
  } finally {
    saving = false;
    if (button?.isConnected) {
      button.disabled = false;
      button.textContent =
        scope === "default"
          ? "Définir par défaut"
          : "Appliquer à cette conversation";
    }
  }
}
