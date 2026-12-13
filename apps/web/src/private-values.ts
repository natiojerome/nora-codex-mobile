import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { route, href } from "./router.js";
import { frame, empty } from "./components.js";
import { pageRefresh } from "./page-toolbar.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc, notify } from "./ui.js";
import { icon } from "./design-kit.js";
import type { Screen } from "./catalog.js";
const privateOverlay: typeof showOverlay = (...args) => {
  if (overlayKind() === "private-values") closeOverlay();
  showOverlay(...args);
};
interface Field {
  id: string;
  label: string;
  type: "text" | "secret";
  required: boolean;
}
interface Form {
  id: string;
  title: string;
  fields: Field[];
  purpose: "note" | "mcp-bearer";
  sessionId: string | null;
  projectId: string | null;
  status: string;
  expiresAt: string;
}
interface Entry {
  deleting?: boolean;
  id: string;
  label: string;
  version: number;
  temporary?: boolean;
  expiresAt?: string;
  context: {
    scope: "account" | "project" | "conversation";
    projectId: string | null;
    sessionId: string | null;
    purpose: string;
    fields: Field[];
  };
}
let data: { configured: boolean; forms: Form[]; entries: Entry[] } = {
    configured: false,
    forms: [],
    entries: [],
  },
  owner: string | undefined,
  loading = false,
  error = "",
  generation = 0,
  selected: Form | null = null,
  search = "",
  scopeFilter = "";
let pendingRead: string | null = null;
let pendingDeletion: { id: string; version: number } | null = null;
let privacyTimer: number | undefined;
const scopeName = (s: string) =>
  ({ account: "Compte", project: "Projet", conversation: "Conversation" })[s] ??
  s;
const fields = (list: Field[], values: Record<string, string> = {}) =>
  list
    .map(
      (f) =>
        `<label class="field"><span>${esc(f.label)}</span><input name="value_${esc(f.id)}" type="${f.type === "secret" ? "password" : "text"}" autocomplete="off" ${f.required ? "required" : ""} value="${esc(values[f.id] ?? "")}"></label>`,
    )
    .join("");
function guard() {
  if (owner !== state.account?.account?.id) {
    resetPrivateValues();
    owner = state.account?.account?.id;
  }
}
export function resetPrivateValues() {
  if (privacyTimer) clearTimeout(privacyTimer);
  generation++;
  data = { configured: false, forms: [], entries: [] };
  selected = null;
  owner = undefined;
  loading = false;
  error = "";
  pendingRead = null;
  pendingDeletion = null;
  if (overlayKind() === "private-values") closeOverlay();
}
async function load(render: () => void) {
  guard();
  const ticket = ++generation,
    key = owner;
  loading = true;
  error = "";
  render();
  try {
    const p = await request<typeof data>("/private");
    if (ticket !== generation || key !== state.account?.account?.id) return;
    data = p;
  } catch (e) {
    if (ticket === generation) error = problem(e);
  } finally {
    if (ticket === generation) {
      loading = false;
      render();
    }
  }
}
const problem = (e: unknown) =>
  e instanceof ApiError
    ? ({
        REAUTH_REQUIRED: "Confirme ton mot de passe pour accéder aux valeurs.",
        AUTH_FAILED: "Mot de passe incorrect ou connexion indisponible.",
        CONNECTION_REQUIRED:
          "Active l’accès au coffre pour conserver ces données.",
        EXPIRED: "Cette demande a expiré.",
        CONFLICT: "L’état a changé. Actualise avant de réessayer.",
        DENIED: "Cet accès n’est pas autorisé.",
      }[e.code ?? ""] ?? "Opération privée indisponible. Réessaie.")
    : "Opération privée indisponible. Réessaie.";
export async function preparePrivateValues(id: string, render: () => void) {
  if (!["S159", "S160"].includes(id)) {
    generation++;
    if (overlayKind() === "private-values") closeOverlay();
    return;
  }
  if (!state.authenticated) {
    resetPrivateValues();
    return;
  }
  guard();
  if (id === "S160" && selected?.id !== route().privateRequest) {
    selected = null;
    if (overlayKind() === "private-values") closeOverlay();
  }
  await load(render);
  if (id === "S160" && route().privateRequest) {
    const key = owner,
      requestId = route().privateRequest;
    try {
      const f = await request<Form>("/private/requests/" + requestId);
      if (
        key !== state.account?.account?.id ||
        route().privateRequest !== requestId
      )
        return;
      selected = f;
      render();
      if (f.status === "pending") openForm(f);
    } catch (e) {
      error = problem(e);
      render();
    }
  }
}
function openForm(f: Form) {
  selected = f;
  privateOverlay(
    "private-values",
    f.title,
    `<form id="private-fill-form" data-id="${esc(f.id)}" autocomplete="off"><p class="private-assurance">${icon("shield", 16)} Ces réponses restent hors du chat.</p>${fields(f.fields)}${f.purpose === "mcp-bearer" ? '<input type="hidden" name="retain" value="on"><p class="private-hint">Clé conservée dans le coffre pour cette connexion.</p>' : '<label class="checkrow"><input type="checkbox" name="retain">Conserver pour réutiliser</label>'}<label class="field"><span>Disponible pour</span><select name="scope"><option value="account">Mon compte</option>${f.projectId ? '<option value="project">Ce projet</option>' : ""}${f.sessionId && f.purpose !== "mcp-bearer" ? '<option value="conversation" selected>Cette conversation</option>' : ""}</select></label><p class="hint" id="private-duration" data-expiry="${esc(f.expiresAt)}" aria-live="polite">${f.purpose === "mcp-bearer" ? "Coffre du compte jusqu’au retrait de la clé." : "En mémoire pour cette demande, au plus tard jusqu’au " + esc(new Date(f.expiresAt).toLocaleString("fr-FR")) + "."}</p><p class="private-form-error" role="alert"></p><button class="button primary">Transmettre en privé</button></form>`,
  );
}
function authentication(connect = false) {
  privateOverlay(
    "private-values",
    connect ? "Activer l’accès privé" : "Accès privé",
    `<form id="${connect ? "private-connect-form" : "private-reauth-form"}" autocomplete="off"><label class="field"><span>Mot de passe de ton compte Nora</span><input name="password" type="password" autocomplete="current-password" required></label><p class="private-hint">${connect ? "Connexion au coffre existant." : "Autorisation valable cinq minutes dans ce navigateur."}</p><p class="private-form-error" role="alert"></p><button class="button primary">Confirmer</button></form>`,
  );
}
export function privateValuesPage(meta: Screen) {
  guard();
  const entries = data.entries.filter(
    (e) =>
      (!scopeFilter || e.context.scope === scopeFilter) &&
      (!search || e.label.toLowerCase().includes(search.toLowerCase())),
  );
  return frame(
    meta,
    `${!data.configured && !loading ? '<div class="private-connect"><p>Le coffre protège les données conservées.</p><button class="button soft" data-action="private-connect">Activer l’accès privé</button></div>' : ""}${error ? `<p class="account-error" role="alert">${esc(error)}</p>` : ""}${selected && meta.id === "S160" ? `<section class="card private-request"><strong>${esc(selected.title)}</strong><p>${selected.status === "pending" ? "À remplir" : selected.status === "received" ? "Informations reçues" : "Demande expirée ou annulée"}</p>${selected.status === "pending" ? `<button class="button primary" data-action="private-fill" data-id="${esc(selected.id)}">Remplir en privé</button>` : ""}${selected.sessionId ? `<a class="button text" href="${href("S021", { session: selected.sessionId })}">Retour à la conversation</a>` : ""}</section>` : ""}<form id="private-filter-form" class="private-toolbar"><label class="field"><span class="sr-only">Rechercher</span><input name="search" type="search" placeholder="Rechercher…" value="${esc(search)}"></label><label class="field"><span class="sr-only">Portée</span><select name="scope"><option value="">Toutes les portées</option>${["account", "project", "conversation"].map((s) => `<option value="${s}" ${scopeFilter === s ? "selected" : ""}>${scopeName(s)}</option>`).join("")}</select></label><button class="iconbutton paper" aria-label="Filtrer">${icon("search", 18)}</button><button type="button" class="iconbutton paper" data-action="private-add" aria-label="Ajouter des données privées">${icon("plus", 18)}</button></form>${loading ? '<p role="status">Chargement…</p>' : ""}<div class="private-list">${entries.map((e) => `<article class="private-row"><span class="private-mark">${icon("shield", 20)}</span><div><strong>${esc(e.label)}</strong><small>${e.temporary ? "Ponctuel · expire automatiquement" : scopeName(e.context.scope)} · ${e.context.fields.length} champ${e.context.fields.length > 1 ? "s" : ""}</small></div><button class="button text" data-action="${e.deleting ? "private-delete" : "private-read"}" data-version="${e.version}" data-id="${esc(e.id)}">${e.deleting ? "Terminer la suppression" : "Accès privé"}</button></article>`).join("")}</div>${!entries.length && !loading && !error ? empty("Aucune donnée privée dans cette vue", "Les valeurs ne figurent jamais dans la conversation.") : ""}${
      data.forms.filter((f) => f.status === "pending").length
        ? `<div class="private-pending"><h3>À remplir</h3>${data.forms
            .filter((f) => f.status === "pending")
            .map(
              (f) =>
                `<a href="${href("S160", { private: f.id })}">${icon("shield", 16)} ${esc(f.title)}</a>`,
            )
            .join("")}</div>`
        : ""
    }${pageRefresh("private-refresh", "Actualiser les données privées", loading)}`,
    { title: "Données privées", subtitle: "" },
  );
}
async function readEntry(id: string) {
  const key = owner,
    ticket = generation;
  try {
    const p = await request<{ entry: Entry; values: Record<string, string> }>(
      "/private/entries/" + id + "/read",
      "POST",
      {},
    );
    if (
      key !== state.account?.account?.id ||
      ticket !== generation ||
      !["S159", "S160"].includes(route().id)
    )
      return;
    pendingRead = null;
    if (privacyTimer) clearTimeout(privacyTimer);
    privacyTimer = window.setTimeout(() => {
      if (
        overlayKind() === "private-values" &&
        document.querySelector<HTMLFormElement>("#private-edit-form")?.dataset
          .id === id
      )
        closeOverlay();
    }, 5 * 60000);
    privateOverlay(
      "private-values",
      p.entry.label,
      `<form id="private-edit-form" data-operation-id="${crypto.randomUUID()}" data-id="${esc(id)}" data-version="${p.entry.version}" autocomplete="off">${p.entry.context.fields.map((f) => `<div class="private-value-field">${fields([f], p.values)}<div><button class="button text" type="button" data-action="private-toggle">Afficher</button><button class="button text" type="button" data-action="private-copy">Copier</button></div></div>`).join("")}<p class="private-hint">Le presse-papiers de ton appareil peut conserver une copie.</p><p class="private-form-error" role="alert"></p><button class="button primary">Enregistrer</button><button type="button" class="button text danger" data-action="private-delete" data-id="${esc(id)}" data-version="${p.entry.version}" data-temporary="${!!p.entry.temporary}">Supprimer</button></form>`,
    );
  } catch (e) {
    if (e instanceof ApiError && e.code === "REAUTH_REQUIRED") {
      pendingRead = id;
      authentication();
    } else throw e;
  }
}
export async function privateValuesAction(
  name: string,
  target: HTMLElement,
  render: () => void,
) {
  guard();
  if (!["S159", "S160"].includes(route().id)) return;
  if (name === "private-refresh") {
    await load(render);
    return;
  }
  if (name === "private-connect") {
    authentication(true);
    return;
  }
  if (name === "private-fill") {
    const f = await request<Form>("/private/requests/" + target.dataset.id);
    openForm(f);
    return;
  }
  if (name === "private-add") {
    privateOverlay(
      "private-values",
      "Nouveau formulaire privé",
      `<form id="private-new-form"><label class="field"><span>Nom</span><input name="title" required></label><label class="field"><span>Champs, un nom par ligne</span><textarea name="fields" placeholder="Identifiant&#10;Mot de passe" rows="3" required></textarea></label><p class="private-hint">Les valeurs seront demandées dans le formulaire suivant.</p><p class="private-form-error" role="alert"></p><button class="button primary">Continuer</button></form>`,
    );
    return;
  }
  if (name === "private-read" && target.dataset.id) {
    await readEntry(target.dataset.id);
    return;
  }
  if (name === "private-toggle") {
    const input = target
      .closest(".private-value-field")
      ?.querySelector("input");
    if (input) {
      input.type = input.type === "password" ? "text" : "password";
      target.textContent = input.type === "password" ? "Afficher" : "Masquer";
    }
    return;
  }
  if (name === "private-copy") {
    const input = target
      .closest(".private-value-field")
      ?.querySelector("input");
    if (input) {
      await navigator.clipboard.writeText(input.value);
      notify("Valeur copiée.");
    }
    return;
  }
  if (name === "private-delete" && target.dataset.id) {
    privateOverlay(
      "private-values",
      "Supprimer ces données ?",
      `<form id="private-delete-form" data-id="${esc(target.dataset.id)}" data-version="${esc(target.dataset.version)}"><p>${target.dataset.temporary === "true" ? "Ces données ponctuelles seront supprimées." : "Les valeurs seront supprimées du coffre."}</p><p class="private-form-error" role="alert"></p><button class="button primary danger">Supprimer</button></form>`,
    );
  }
}
export async function privateValuesSubmit(
  form: HTMLFormElement,
  render: () => void,
) {
  if (form.dataset.busy) return;
  form.dataset.busy = "true";
  const values = new FormData(form),
    key = owner;
  const fail = (e: unknown) => {
    if (key === state.account?.account?.id && form.isConnected) {
      const n = form.querySelector(".private-form-error");
      if (n) n.textContent = problem(e);
    }
  };
  try {
    if (form.id === "private-filter-form") {
      search = String(values.get("search") ?? "");
      scopeFilter = String(values.get("scope") ?? "");
      render();
      return;
    }
    if (form.id === "private-new-form") {
      const names = String(values.get("fields") ?? "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const id = crypto.randomUUID();
      const f = await request<Form>("/private/requests", "POST", {
        id,
        title: String(values.get("title")),
        fields: names.map((label, i) => ({
          id: "field_" + i,
          label,
          type: "secret",
          required: true,
        })),
        sessionId: route().session ?? null,
        projectId: route().project ?? null,
      });
      if (key !== state.account?.account?.id) return;
      openForm(f);
      return;
    }
    if (form.id === "private-connect-form") {
      await request("/private/connect", "POST", {
        password: String(values.get("password")),
      });
      if (key !== state.account?.account?.id) return;
      form.reset();
      closeOverlay();
      await load(render);
      return;
    }
    if (form.id === "private-reauth-form") {
      await request("/private/reauth", "POST", {
        password: String(values.get("password")),
      });
      if (key !== state.account?.account?.id) return;
      form.reset();
      if (pendingDeletion) {
        const p = pendingDeletion;
        await request("/private/entries/" + p.id + "/delete", "POST", {
          version: p.version,
        });
        pendingDeletion = null;
        closeOverlay();
        await load(render);
      } else if (pendingRead) await readEntry(pendingRead);
      return;
    }
    if (form.id === "private-fill-form" && selected) {
      const f = selected;
      await request("/private/requests/" + form.dataset.id, "POST", {
        values: Object.fromEntries(
          f.fields.map((field) => [
            field.id,
            String(values.get("value_" + field.id) ?? ""),
          ]),
        ),
        retain: values.get("retain") === "on",
        scope: String(values.get("scope")),
      });
      if (key !== state.account?.account?.id) return;
      form.reset();
      closeOverlay();
      selected = { ...f, status: "received" };
      notify("Informations reçues en privé.");
      await load(render);
      return;
    }
    if (form.id === "private-edit-form") {
      form.dataset.operationId ??= crypto.randomUUID();
      await request("/private/entries/" + form.dataset.id + "/update", "POST", {
        version: Number(form.dataset.version),
        operationId: form.dataset.operationId,
        values: Object.fromEntries(
          [...values].map(([k, v]) => [k.replace(/^value_/, ""), String(v)]),
        ),
      });
      if (key !== state.account?.account?.id) return;
      form.reset();
      closeOverlay();
      notify("Données privées enregistrées.");
      await load(render);
      return;
    }
    if (form.id === "private-delete-form") {
      await request("/private/entries/" + form.dataset.id + "/delete", "POST", {
        version: Number(form.dataset.version),
      });
      if (key !== state.account?.account?.id) return;
      closeOverlay();
      await load(render);
    }
  } catch (e) {
    if (
      form.id === "private-delete-form" &&
      e instanceof ApiError &&
      e.code === "REAUTH_REQUIRED"
    ) {
      pendingRead = null;
      pendingDeletion = {
        id: form.dataset.id!,
        version: Number(form.dataset.version),
      };
      authentication();
    } else fail(e);
  } finally {
    delete form.dataset.busy;
  }
}

document
  .querySelector<HTMLDialogElement>("#settings")
  ?.addEventListener("close", () => {
    const d = document.querySelector<HTMLDialogElement>("#settings");
    if (d?.dataset.overlay === "private-values" && !d.open) {
      d.replaceChildren();
      delete d.dataset.overlay;
    }
  });
