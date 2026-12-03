import {
  setupProgress,
  setupContent,
  setupDraft,
  saveSetupDraft,
  clearSetupDraft,
} from "./setup-flow.js";
import { assistantFields } from "./assistant-settings.js";
import { assistantName } from "./assistant.js";
import { setDefaultName } from "./store.js";
import { appHeader } from "./chrome.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import {
  catalogControls,
  modelRows,
  filterModels,
  updateModelList,
  type Model,
  openModels,
} from "./models.js";
import { request } from "./api.js";
import { state } from "./state.js";
import { icon } from "./design-kit.js";
import { esc } from "./ui.js";
import { go } from "./router.js";
import { frame } from "./components.js";
import type { Screen } from "./catalog.js";
import {
  preferences,
  savePreferences,
  pendingProfileChanges,
  hydrateStore,
} from "./store.js";
type Provider = "chatgpt" | "openai-api" | "openrouter";
export interface EngineState {
  required: boolean;
  ready: boolean;
  available: boolean;
  version: string | null;
  profile: {
    provider: Provider;
    model: string;
    effort: string | null;
    name: string;
    timezone: string;
  } | null;
  providers: {
    id: Provider;
    name: string;
    configured: boolean;
    connected: boolean;
    email?: string;
    plan?: string;
  }[];
  login: { status: string; url?: string; code?: string } | null;
}
let selected: Provider | undefined;
let stage: "providers" | "auth" | "model" | "prefs" = "providers";
let models: Model[] = [],
  model = "",
  effort = "",
  busy = false,
  error = "",
  polling = false;
let restoredOwner = "",
  modelGeneration = 0;
const providerName = (p?: string) =>
  p === "chatgpt"
    ? "ChatGPT"
    : p === "openai-api"
      ? "OpenAI API"
      : p === "openrouter"
        ? "OpenRouter"
        : "Non choisi";
export async function loadEngine() {
  if (!state.authenticated || !state.account?.accountRequired) return;
  const owner = state.account?.account?.id;
  const snapshot = state.engine;
  try {
    const value = await request<EngineState>("/engine");
    if (!state.authenticated || owner !== state.account?.account?.id) return;
    if (state.engine !== snapshot && state.engine?.profile) return;
    state.engine = value;
    setDefaultName(
      state.engine.profile?.name ??
        state.account?.account?.email.split("@")[0] ??
        "Toi",
    );
    if (!value.ready && restoredOwner !== owner) {
      restoredOwner = owner ?? "";
      const draft = setupDraft();
      if (
        ["chatgpt", "openai-api", "openrouter"].includes(draft.provider ?? "")
      ) {
        selected = draft.provider as Provider;
        stage =
          draft.stage &&
          ["providers", "auth", "model", "prefs"].includes(draft.stage)
            ? draft.stage
            : "providers";
        if (
          ["model", "prefs"].includes(stage) &&
          value.providers.find((p) => p.id === selected)?.connected
        ) {
          const next = stage;
          await getModels();
          if (!state.authenticated || owner !== state.account?.account?.id)
            return;
          stage = next;
          saveSetupDraft({ stage });
        } else if (stage !== "providers") stage = "auth";
      }
    }
    if (!selected && state.engine.login?.status === "pending") {
      selected = "chatgpt";
      stage = "auth";
    }
  } catch {
    if (
      !state.authenticated ||
      owner !== state.account?.account?.id ||
      state.engine?.profile
    )
      return;
    state.engine = {
      required: true,
      ready: false,
      available: false,
      version: null,
      profile: null,
      providers: [],
      login: null,
    };
  }
}
let providerAuth: Provider | null = null,
  returnScope: "conversation" | "default" | null = null;
export function connectProvider(
  id: string,
  scope?: "conversation" | "default",
) {
  if (!["chatgpt", "openai-api", "openrouter"].includes(id)) return;
  providerAuth = id as Provider;
  selected = providerAuth;
  returnScope = scope ?? null;
  error = "";
}
export function closeProviderOverlay() {
  providerAuth = null;
  returnScope = null;
  error = "";
}
export function renderProviderOverlay() {
  if (!providerAuth) {
    if (overlayKind() === "provider-auth") closeOverlay();
    return;
  }
  const p = state.engine?.providers.find((v) => v.id === providerAuth),
    login = state.engine?.login;
  let content = "";
  if (providerAuth === "chatgpt")
    content =
      login?.status === "pending"
        ? `<p>Autorise Codex avec ton compte ChatGPT.</p><div class="account-code"><small>Code OpenAI</small><strong>${esc(login.code)}</strong></div><a class="button primary" href="${esc(login.url)}" target="_blank" rel="noopener noreferrer">Ouvrir OpenAI</a><p role="status">En attente de ton autorisation…</p>${button("engine-cancel", "Annuler")}`
        : `<p>${p?.connected ? `${esc(p.email ?? "Compte ChatGPT connecté")} · ${esc(p.plan ?? "Abonnement")}` : "Utilise ton abonnement ChatGPT. Aucun mot de passe n’est demandé dans Nora."}</p>${button("engine-login", p?.connected ? "Reconnecter ChatGPT" : "Connecter ChatGPT", true)}`;
  else
    content = `<p>${providerAuth === "openai-api" ? "Clé API OpenAI · facturation indépendante de ChatGPT." : "Clé OpenRouter · tarifs variables selon le modèle."}</p><form id="engine-key-form" class="engine-form"><label class="field"><span>Clé API</span><input name="key" type="password" autocomplete="off" maxlength="8192" ${p?.configured ? "" : "required"} placeholder="${p?.configured ? "Laisser vide pour garder la clé" : "Coller la clé API"}"></label><small>Conservée uniquement sur le serveur.</small><button class="button primary" ${busy ? "disabled" : ""}>${busy ? "Vérification…" : "Enregistrer la connexion"}</button></form>`;
  showOverlay(
    "provider-auth",
    providerName(providerAuth),
    (error ? `<p class="account-error" role="alert">${esc(error)}</p>` : "") +
      content,
  );
}
function manager() {
  const e = state.engine,
    p = e?.profile;
  return `<p class="section-caption">Modèle des nouvelles conversations</p><section class="default-model-card"><div><strong>${esc(p?.model ?? "À choisir")}</strong><small>${providerName(p?.provider)}${p?.effort ? " · " + esc(p.effort) : ""}</small></div><button class="button soft" data-action="model-open-default">Modifier</button></section><p class="account-hint">Chaque conversation garde son propre modèle. Modifier ce défaut ne change pas les conversations existantes.</p><h2 class="section-title">Connexions fournisseurs</h2><div class="provider-connections">${e?.providers.map((p) => `<div class="provider-connection"><span><strong>${esc(providerName(p.id))}</strong><small>${p.id === "chatgpt" ? "Abonnement ChatGPT" : "Clé API"} · ${p.connected ? "connecté" : "à connecter"}</small></span><button class="button soft" data-action="engine-connect" data-provider="${p.id}">${p.connected ? "Gérer" : "Connecter"}</button></div>`).join("") ?? ""}</div>`;
}
function button(action: string, label: string, primary = false) {
  return `<button class="button ${primary ? "primary" : "soft"}" data-action="${action}" ${busy ? "disabled" : ""}>${label}</button>`;
}
function body(summary = false) {
  const e = state.engine;
  if (!e)
    return `<h2>Préparation de ton espace.</h2><p role="status">Connexion au moteur Codex…</p>`;
  if (!e.available)
    return `<h2>Préparer le moteur.</h2><p>Codex n’est pas joignable pour le moment. Ton compte MCP reste connecté.</p>${button("engine-refresh", "Réessayer", true)}`;
  if (summary && e.ready && e.profile) {
    const p = e.profile;
    return `<span class="badge">Configuration enregistrée</span><h2>Tout est prêt.</h2><div class="engine-summary"><p><strong>Compte</strong><span>${esc(state.account?.account?.email ?? "Connecté")}</span></p><p><strong>Fournisseur</strong><span>${providerName(p.provider)}</span></p><p><strong>Modèle</strong><span>${esc(p.model)}</span></p><p><strong>Effort</strong><span>${esc(p.effort ?? "Par défaut")}</span></p><p><strong>Ton profil</strong><span>${esc(preferences().name)} · ${esc(p.timezone)}</span></p></div><p class="account-hint">Connexion reconnue et modèle choisi. Aucun appel de génération pendant la configuration.</p><button class="button primary" data-go="S003">Commencer avec ${esc(assistantName())} ${icon("chevron", 18)}</button>${button("engine-providers", "Modifier la configuration")}`;
  }
  if (stage === "providers") {
    return `<span class="badge">Moteur · Codex ${esc(e.version ?? "")}</span><h2>Choisis ton fournisseur.</h2><p>Choisis le service qui exécutera tes demandes.</p><div class="engine-provider-list">${(
      ["chatgpt", "openai-api", "openrouter"] as Provider[]
    )
      .map((id) => {
        const p = e.providers.find((v) => v.id === id),
          active = e.profile?.provider === id;
        return `<button class="engine-provider" data-action="engine-provider" data-provider="${id}" ${busy ? "disabled" : ""}><span class="rowicon">${icon(id === "openai-api" ? "lock" : "link", 22)}</span><span><strong>${providerName(id)}</strong><small>${id === "chatgpt" ? "Connexion avec ton compte ChatGPT" : id === "openai-api" ? "Clé API · facturation OpenAI distincte" : "Clé API · modèles de plusieurs fournisseurs"}</small><em>${active ? "Fournisseur actuel" : p?.connected ? "Connecté" : p?.configured ? "Accès déjà configuré" : "À connecter"}</em></span>${icon("chevron", 16)}</button>`;
      })
      .join(
        "",
      )}</div>${e.profile ? `<p class="account-hint">Modèle actuel : ${esc(e.profile.model)}</p>` : ""}`;
  }
  const provider = e.providers.find((p) => p.id === selected);
  if (stage === "auth" && selected) {
    if (selected === "chatgpt") {
      const login = e.login;
      return `<span class="badge">ChatGPT · connexion officielle</span><h2>Connecter ChatGPT.</h2><p>Autorise Codex auprès d’OpenAI. Ton mot de passe ChatGPT n’est jamais demandé par Nora.</p>${login?.status === "pending" ? `<div class="account-code"><small>Code à saisir chez OpenAI</small><strong>${esc(login.code ?? "")}</strong></div><a class="button primary" href="${esc(login.url ?? "")}" target="_blank" rel="noopener noreferrer">Autoriser sur OpenAI ${icon("chevron", 18)}</a><p class="account-hint" role="status">En attente de l’autorisation… Reviens ici après validation, Nora reprend automatiquement.</p>${button("engine-cancel", "Annuler la connexion")}` : `${provider?.connected ? `<p>${esc(provider.email ?? "Compte connecté")} · ${esc(provider.plan ?? "Abonnement reconnu")}</p>${button("engine-models", "Choisir le modèle", true)}` : button("engine-login", "Connecter mon compte ChatGPT", true)}${login?.status === "failed" ? '<p class="account-error">La connexion a échoué ou a expiré. Réessaie.</p>' : ""}`}${button("engine-providers", "Changer de fournisseur")}`;
    }
    return `<span class="badge">${providerName(selected)}</span><h2>Connecter ton fournisseur.</h2><p>${selected === "openai-api" ? "L’accès API OpenAI est facturé séparément de ton abonnement ChatGPT." : "La clé permet à Codex d’utiliser les modèles de ton compte OpenRouter."}</p><form id="engine-key-form" class="engine-form"><label class="field"><span>Clé API</span><input name="key" type="password" autocomplete="off" maxlength="8192" ${provider?.configured ? "" : "required"} placeholder="${provider?.configured ? "Laisser vide pour utiliser la clé enregistrée" : "Coller ta clé API"}" ${busy ? "disabled" : ""}></label><p class="account-hint">Stockage privé côté serveur. La clé ne sera pas réaffichée.</p><button class="button primary" type="submit" ${busy ? "disabled" : ""}>${busy ? "Vérification…" : "Vérifier la connexion"}</button></form>${selected === "openai-api" ? '<p class="account-hint">Cette clé API est indépendante de ta connexion ChatGPT.</p>' : ""}${button("engine-providers", "Changer de fournisseur")}`;
  }
  if (stage === "model" && selected) {
    const current = models.find((m) => m.id === model);
    return `<span class="badge">${providerName(selected)}</span><h2>Choisis ton modèle.</h2><p class="account-hint">Modèle par défaut des nouveaux fils. Chaque conversation pourra avoir le sien.</p><form id="engine-model-form" class="engine-form"><input type="hidden" name="model" value="${esc(model)}">${catalogControls()}<p id="model-count">${models.length} modèles</p><div id="model-results" class="model-results">${modelRows(filterModels(models, "", "all", false, "name"), selected, model, "engine-pick")}</div><label class="field"><span>Effort de raisonnement</span><select name="effort" ${busy ? "disabled" : ""}>${current?.efforts.length ? current.efforts.map((v) => `<option value="${esc(v)}" ${v === effort ? "selected" : ""}>${esc(v)}</option>`).join("") : '<option value="">Géré par le fournisseur</option>'}</select></label><p class="account-hint">${selected === "openrouter" ? "Catalogue OpenRouter. Les capacités et prix sont communiqués par le fournisseur ; l’exécution de chaque modèle n’a pas été testée." : "Liste et efforts renvoyés par le Codex installé pour cette connexion."}</p><button class="button primary" type="submit" ${busy || !models.length ? "disabled" : ""}>Continuer</button></form>${button("engine-providers", "Changer de fournisseur")}`;
  }
  const draft = setupDraft(),
    pref = preferences();
  const name = draft.name ?? pref.name;
  const timezone =
    draft.timezone ??
    e.profile?.timezone ??
    Intl.DateTimeFormat().resolvedOptions().timeZone;
  return `<span class="badge">Derniers réglages</span><h2>Tes préférences.</h2><form id="engine-preferences-form" class="engine-form"><label class="field"><span>Comment t’appeler ?</span><input name="name" maxlength="70" required value="${esc(name)}" ${busy ? "disabled" : ""}></label>${assistantFields(draft.assistantName ?? pref.assistantName, draft.assistantAvatar ?? pref.assistantAvatar)}<label class="field"><span>Fuseau horaire</span><input name="timezone" list="engine-timezones" maxlength="100" required value="${esc(timezone)}" ${busy ? "disabled" : ""}><datalist id="engine-timezones"><option value="Indian/Reunion"><option value="Europe/Paris"><option value="UTC"></datalist></label><p class="setup-model-summary">${providerName(selected)} · ${esc(model)}</p><p class="account-hint">Les demandes sont exécutées en lecture seule.</p><button class="button primary" type="submit" ${busy ? "disabled" : ""}>${busy ? "Enregistrement…" : "Valider et terminer"}</button></form>${button("engine-models", "Revoir le modèle")}`;
}
export function enginePage(meta?: Screen, summary = false) {
  const e = state.engine;
  if (meta && e?.ready)
    return frame(meta, manager(), {
      title: "Fournisseurs et modèles",
      noNav: true,
    });
  const html = `${body(summary)}${busy ? '<p role="status" class="setup-loading"><span class="spinner"></span> Vérification en cours…</p>' : ""}${error ? `<p class="account-error" role="alert">${esc(error)}</p>` : ""}${!e?.available ? '<p class="hint">Ton compte reste connecté. Réessaie quand le moteur est disponible.</p>' : ""}`;
  if (meta)
    return frame(meta, html, { title: "Fournisseurs et modèles", noNav: true });
  const layout = setupContent(html);
  const phase = e?.ready || stage === "prefs" ? 4 : stage === "model" ? 3 : 2;
  return `<main class="app actual onboarding engine-setup" data-screen="S002">${appHeader({ title: summary ? "Configuration terminée" : "Configuration", subtitle: "Ton espace personnel", tools: setupProgress(phase) })}<section class="content"><div class="onboarding-wrap"><div class="onboarding-copy">${layout.body}</div></div></section>${layout.footer}</main>`;
}

async function getModels() {
  if (!selected) return;
  const owner = state.account?.account?.id,
    provider = selected,
    ticket = ++modelGeneration;
  const list = await request<Model[]>("/engine/models?provider=" + provider);
  if (
    ticket !== modelGeneration ||
    owner !== state.account?.account?.id ||
    !state.authenticated
  )
    return;
  models = list;
  const draft = setupDraft(),
    current = state.engine?.profile;
  const preferred =
    draft.provider === provider
      ? draft.model
      : current?.provider === provider
        ? current.model
        : undefined;
  const m =
    models.find((v) => v.id === preferred) ||
    models.find((v) => v.isDefault) ||
    models[0];
  model = m?.id ?? "";
  const preferredEffort =
    draft.provider === provider ? draft.effort : current?.effort;
  effort =
    preferredEffort && m?.efforts.includes(preferredEffort)
      ? preferredEffort
      : (m?.defaultEffort ?? m?.efforts[0] ?? "");
  stage = "model";
  if (!state.engine?.ready) saveSetupDraft({ provider, model, effort, stage });
}
export function changeEngineModel(id: string, render: () => void) {
  const m = models.find((v) => v.id === id);
  if (!m) return;
  model = m.id;
  effort = m.defaultEffort ?? m.efforts[0] ?? "";
  if (!state.engine?.ready)
    saveSetupDraft({ provider: selected, model, effort, stage });
  render();
  filterEngineCatalog();
}
export async function engineAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (busy) return;
  if (action === "engine-connect") {
    connectProvider(target.dataset.provider ?? "");
    render();
    return;
  }
  if (action === "engine-more") {
    filterEngineCatalog(true);
    return;
  }
  if (action === "engine-pick") {
    changeEngineModel(target.dataset.model ?? "", render);
    return;
  }
  error = "";
  if (action === "engine-providers") {
    stage = "providers";
    if (!state.engine?.ready) saveSetupDraft({ stage });
    go(state.engine?.ready ? "S055" : "S002");
    render();
    return;
  }
  busy = true;
  render();
  try {
    if (action === "engine-refresh") await loadEngine();
    if (action === "engine-provider") {
      const p = target.dataset.provider;
      if (!["chatgpt", "openai-api", "openrouter"].includes(p ?? "")) return;
      selected = p as Provider;
      saveSetupDraft({ provider: selected, stage: "auth" });
      if (state.engine?.providers.find((v) => v.id === selected)?.connected)
        await getModels();
      else stage = "auth";
    }
    if (action === "engine-login") {
      await request("/engine/login", "POST", {});
      await loadEngine();
    }
    if (action === "engine-cancel") {
      await request("/engine/cancel", "POST", {});
      await loadEngine();
    }
    if (action === "engine-models") await getModels();
  } catch (e) {
    error = e instanceof Error ? e.message : "Configuration indisponible.";
  } finally {
    busy = false;
    render();
  }
}
export async function submitEngine(
  form: HTMLFormElement,
  render: () => void,
  refresh: () => Promise<void>,
) {
  if (busy || !selected) return;
  const data = new FormData(form);
  let key: string | undefined;
  if (form.id === "engine-key-form") {
    key = String(data.get("key") ?? "");
    data.delete("key");
    const input = form.querySelector<HTMLInputElement>('[name="key"]');
    if (input) input.value = "";
  }
  busy = true;
  error = "";
  render();
  try {
    if (providerAuth && form.id === "engine-key-form") {
      const id = providerAuth,
        scope = returnScope;
      await request("/engine/key", "POST", {
        provider: id,
        ...(key ? { key } : {}),
      });
      key = undefined;
      await loadEngine();
      closeProviderOverlay();
      closeOverlay();
      if (scope) await openModels(scope, id);
      return;
    }
    if (form.id === "engine-key-form") {
      await request("/engine/key", "POST", {
        provider: selected,
        ...(key ? { key } : {}),
      });
      key = undefined;
      await loadEngine();
      await getModels();
    } else if (form.id === "engine-model-form") {
      model = String(data.get("model") ?? "");
      effort = String(data.get("effort") ?? "");
      stage = "prefs";
      saveSetupDraft({ provider: selected, model, effort, stage });
    } else if (form.id === "engine-preferences-form") {
      const owner = state.account?.account?.id;
      if (state.account?.profilePreferences && pendingProfileChanges().length) {
        await hydrateStore(true);
        if (owner !== state.account?.account?.id) return;
        if (pendingProfileChanges().length)
          throw Error(
            "La synchronisation du profil n’est pas confirmée. Réessaie avant de terminer.",
          );
      }
      await savePreferences({
        ...preferences(),
        name: String(data.get("name") ?? "").trim(),
        assistantName: String(data.get("assistantName") ?? "").trim(),
        assistantAvatar: String(
          data.get("assistantAvatar") ?? "nora",
        ) as ReturnType<typeof preferences>["assistantAvatar"],
      });
      if (!state.authenticated || owner !== state.account?.account?.id) return;
      const value = await request<EngineState>("/engine/save", "POST", {
        provider: selected,
        model,
        effort: effort || null,
        name: String(data.get("name") ?? ""),
        timezone: String(data.get("timezone") ?? ""),
      });
      if (!state.authenticated || owner !== state.account?.account?.id) return;
      state.engine = value;
      if (!value.ready)
        throw Error(
          "La connexion au fournisseur doit être rétablie avant de terminer.",
        );
      clearSetupDraft();
      await refresh();
      go("S002");
    }
  } catch (e) {
    error =
      e instanceof Error
        ? e.message
        : "La configuration n’a pas pu être enregistrée.";
  } finally {
    key = undefined;
    busy = false;
    render();
  }
}
export async function pollEngine(render: () => void) {
  if (
    polling ||
    busy ||
    !state.authenticated ||
    document.hidden ||
    state.engine?.login?.status !== "pending"
  )
    return;
  polling = true;
  try {
    await loadEngine();
    if (
      (state.engine as EngineState | null)?.login?.status === "connected" &&
      selected === "chatgpt"
    ) {
      if (providerAuth) {
        const scope = returnScope;
        closeProviderOverlay();
        closeOverlay();
        if (scope) await openModels(scope, "chatgpt");
      } else await getModels();
    }
    render();
  } catch (e) {
    error = e instanceof Error ? e.message : "Connexion interrompue.";
  } finally {
    polling = false;
  }
}
export function resetEngine() {
  modelGeneration++;
  restoredOwner = "";
  selected = undefined;
  stage = "providers";
  models = [];
  model = "";
  effort = "";
  error = "";
}

export async function prepareEngineRoute(id: string) {
  if (!state.engine?.ready) return;
  if (id === "S055" || id === "S060") stage = "providers";
  if (id === "S121" && state.engine.profile) {
    selected = state.engine.profile.provider;
    try {
      await getModels();
    } catch (e) {
      stage = "auth";
      error = e instanceof Error ? e.message : "Connexion requise.";
    }
  }
}

export function filterEngineCatalog(expand = false) {
  if (document.querySelector("#engine-model-form")) {
    const host = document.querySelector<HTMLElement>("#model-results");
    if (host && !expand) host.dataset.limit = "60";
    updateModelList(
      models,
      selected ?? "",
      model,
      "engine-pick",
      document,
      expand,
    );
  }
}
