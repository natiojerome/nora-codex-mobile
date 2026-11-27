import { request } from "./api.js";
import { state } from "./state.js";
import {
  selection,
  selectForConversation,
  type Selection,
} from "./conversations.js";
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
let provider: Selection["provider"] = "chatgpt",
  models: Model[] = [],
  selected: Model | undefined,
  loading = false,
  generation = 0;
const cache = new Map<string, { at: number; models: Model[] }>();
const price = (n: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 4 }).format(n);
export function modelFacts(m: Model, p: string) {
  return `<span>${p === "chatgpt" ? "Abonnement" : m.pricing ? ((m.isFree ?? (m.pricing.input === 0 && m.pricing.output === 0)) ? "Gratuit" : `${price(m.pricing.input)} / ${price(m.pricing.output)} $`) : "Prix non communiqué"}</span><span>${m.tools === true ? "Outils" : m.tools === false ? "Sans outils" : "Outils non précisés"}</span>${m.contextWindow ? `<span>${new Intl.NumberFormat("fr-FR").format(m.contextWindow)} tokens</span>` : ""}`;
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
  return `<div class="model-controls"><label class="model-search">${icon("search", 18)}<input id="model-search" type="search" placeholder="Rechercher un modèle" aria-label="Rechercher un modèle"></label><div class="model-filters"><select id="model-cost" aria-label="Filtrer par tarif"><option value="all">Tous les tarifs</option><option value="free">Gratuits</option><option value="priced">Payants au token</option></select><select id="model-sort" aria-label="Trier les modèles"><option value="name">Nom A → Z</option><option value="asc">Prix croissant</option><option value="desc">Prix décroissant</option><option value="context">Plus de contexte</option></select><label class="tools-filter"><input id="model-tools" type="checkbox"> Outils</label></div></div><p class="model-price-note">$/M tokens · entrée / sortie. Tri par somme, hors frais annexes. Prix inconnus en dernier.</p>`;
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
          ? `<button type="button" class="button soft model-more" data-action="${action === "engine-pick" ? "engine-more" : "model-more"}">Afficher ${Math.min(60, items.length - limit)} modèles de plus</button>`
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
  const chosen = selection();
  return `<div class="panel-head"><div><small>Cette conversation uniquement</small><h2>Choisir le modèle</h2></div><button class="iconbutton" data-action="close-panel" aria-label="Fermer">${icon("close", 20)}</button></div><div class="model-provider-tabs">${state.engine?.providers.map((p) => `<button class="${p.id === provider ? "selected" : ""}" data-action="model-provider" data-provider="${p.id}">${esc(p.name)}<small>${p.connected ? "Connecté" : p.configured ? "Configuré" : "À connecter"}</small></button>`).join("") ?? ""}</div><div id="model-catalog">${loading ? '<div class="catalog-loading" role="status"><span class="spinner"></span> Chargement du catalogue…</div>' : catalogControls() + `<p id="model-count">${models.length} modèles</p><div id="model-results" class="model-results">${modelRows(filterModels(models, "", "all", false, "name"), provider, selected?.id ?? chosen?.model ?? "")}</div>`}</div><form id="conversation-model-form"><div id="model-selection">${selectionBody()}</div><button class="button primary" ${loading || !selected ? "disabled" : ""}>Utiliser pour cette conversation</button></form>`;
}
function selectionBody() {
  return selected
    ? `<p class="model-current">${esc(names[provider])} · <strong>${esc(selected.name)}</strong></p><label class="field"><span>Effort de raisonnement</span><select name="effort">${selected.efforts.length ? selected.efforts.map((e) => `<option ${e === selected?.defaultEffort ? "selected" : ""}>${esc(e)}</option>`).join("") : '<option value="">Géré par le fournisseur</option>'}</select></label>`
    : "";
}
async function load() {
  const ticket = ++generation;
  loading = true;
  const d = document.querySelector<HTMLDialogElement>("#settings")!;
  d.classList.add("model-picker");
  d.innerHTML = shell();
  if (!d.open) d.showModal();
  try {
    const hit = cache.get(provider);
    const value =
      hit && hit.at > Date.now() - 60000
        ? hit.models
        : await request<Model[]>("/engine/models?provider=" + provider);
    if (ticket !== generation) return;
    models = value;
    cache.set(provider, { at: Date.now(), models });
    selected =
      models.find((m) => m.id === selection()?.model) ??
      models.find((m) => m.isDefault) ??
      models[0];
    loading = false;
    d.innerHTML = shell();
  } catch (error) {
    if (ticket !== generation) return;
    loading = false;
    d.innerHTML = shell();
    d.querySelector("#model-catalog")!.innerHTML =
      `<p role="alert">${esc((error as Error).message)}</p><button class="button soft" data-go="S055">Gérer les fournisseurs</button>`;
  }
}
export async function openModels() {
  provider =
    selection()?.provider ?? state.engine?.profile?.provider ?? "chatgpt";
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
    const p = target.dataset.provider;
    if (p && p in names) {
      provider = p as Selection["provider"];
      selected = undefined;
      await load();
    }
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
    const d = document.querySelector<HTMLDialogElement>("#settings")!;
    updateModelList(models, provider, selected?.id ?? "", "model-pick", d);
    d.querySelector("#model-selection")!.innerHTML = selectionBody();
    d.querySelector<HTMLButtonElement>(
      '[type="submit"],form button',
    )!.disabled = !selected;
    return;
  }
  render();
}
export function filterPicker() {
  const d = document.querySelector<HTMLDialogElement>("#settings");
  if (d?.open && d.classList.contains("model-picker")) {
    const host = d.querySelector<HTMLElement>("#model-results");
    if (host) host.dataset.limit = "60";
    updateModelList(models, provider, selected?.id ?? "", "model-pick", d);
  }
}
export function saveConversationModel(
  form: HTMLFormElement,
  render: () => void,
) {
  if (!selected) return;
  selectForConversation({
    provider,
    model: selected.id,
    effort: String(new FormData(form).get("effort") ?? "") || null,
  });
  document.querySelector<HTMLDialogElement>("#settings")?.close();
  notify("Modèle choisi pour les prochains messages de cette conversation.");
  render();
}
