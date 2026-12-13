import { pageRefresh } from "./page-toolbar.js";
import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { route, href } from "./router.js";
import { frame, input, empty, link, stamp } from "./components.js";
import { esc, notify } from "./ui.js";
import { icon } from "./design-kit.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import type { Screen } from "./catalog.js";
interface Memory {
  id: string;
  title: string;
  content?: string;
  excerpt?: string;
  kind: string;
  scope: string;
  tags: string[];
  version: number;
  context?: { namespace: string; id: string } | null;
  source?: { namespace: string; reference?: string } | null;
  confidence?: number | null;
  createdAt: string;
  updatedAt: string;
}
interface Page {
  items: Memory[];
  nextCursor: string | null;
}
interface Draft {
  title: string;
  content: string;
  kind: string;
  tags: string;
  scope: string;
  namespace: string;
  contextId: string;
}
const scopes = { personal: "Personnel", company: "Société", project: "Projet" };
const kinds = {
  preference: "Préférence",
  fact: "Fait",
  person: "Personne",
  company: "Société",
  decision: "Décision",
  constraint: "Contrainte",
  commitment: "Engagement",
  other: "Autre",
};
let items: Memory[] = [],
  next: string | null = null,
  query = "",
  scope = "",
  kind = "",
  error = "",
  loading = false,
  generation = 0;
let dialog: {
  mode: "detail" | "edit" | "create" | "forget";
  item: Memory | null;
  draft: Draft;
  busy: boolean;
  error: string;
  locked: boolean;
  latest: Memory | null;
  revisions: Memory[];
  before: number | null;
  history: boolean;
} | null = null;
let pending: { operationId: string; body: Record<string, unknown> } | null =
  null;
let unverified = false,
  activeWrite = false;
const markerKey = () =>
  "nora-memory-unverified:" + (state.account?.account?.id ?? "anonymous");
function clearPending() {
  pending = null;
  unverified = false;
  sessionStorage.removeItem(markerKey());
}
const blank = (): Draft => ({
  title: "",
  content: "",
  kind: "fact",
  tags: "",
  scope: "personal",
  namespace: "",
  contextId: "",
});
const draftOf = (m: Memory): Draft => ({
  title: m.title,
  content: m.content ?? "",
  kind: m.kind,
  tags: m.tags.join(", "),
  scope: m.scope,
  namespace: m.context?.namespace ?? "",
  contextId: m.context?.id ?? "",
});
const label = (names: Record<string, string>, key: string) => names[key] ?? key;
function select(
  name: string,
  title: string,
  names: Record<string, string>,
  value: string,
) {
  return `<label class="field"><span>${title}</span><select name="${name}">${Object.entries(
    names,
  )
    .map(
      ([id, title]) =>
        `<option value="${id}" ${id === value ? "selected" : ""}>${esc(title)}</option>`,
    )
    .join("")}</select></label>`;
}
function button(action: string, title: string, primary = false) {
  return `<button type="button" class="button ${primary ? "primary" : "soft"}" data-action="memory-${action}" ${dialog?.busy || activeWrite ? "disabled" : ""}>${title}</button>`;
}
function newDialog(mode: "detail" | "create", item: Memory | null = null) {
  return {
    mode,
    item,
    draft: item ? draftOf(item) : blank(),
    busy: false,
    error: "",
    locked: false,
    latest: null,
    revisions: [] as Memory[],
    before: null as number | null,
    history: false,
  };
}
export function resetMemory() {
  items = [];
  next = null;
  dialog = null;
  pending = null;
  unverified = false;
  query = scope = kind = error = "";
  generation++;
  if (overlayKind() === "memory") closeOverlay();
}
export function closeMemory() {
  dialog = null;
  if (overlayKind() === "memory") closeOverlay();
}
function url(cursor?: string | null) {
  const params = new URLSearchParams({ limit: "20" });
  if (query) params.set("query", query);
  if (scope) params.set("scope", scope);
  if (kind) params.set("kind", kind);
  if (cursor) params.set("cursor", cursor);
  return "/memories?" + params;
}
async function load(render: () => void, more = false) {
  const ticket = ++generation;
  loading = true;
  error = "";
  render();
  try {
    const page = await request<Page>(url(more ? next : null));
    if (ticket !== generation) return;
    items = more
      ? [...new Map([...items, ...page.items].map((m) => [m.id, m])).values()]
      : page.items;
    next = page.nextCursor;
  } catch (e) {
    if (ticket === generation) error = (e as Error).message;
  } finally {
    if (ticket === generation) {
      loading = false;
      render();
    }
  }
}
export async function prepareMemory(id: string, render: () => void) {
  if (route().id !== id) return;
  if (id !== "S153") {
    generation++;
    closeMemory();
    return;
  }
  if (!state.authenticated) {
    resetMemory();
    return;
  }
  unverified = !!sessionStorage.getItem(markerKey());
  closeMemory();
  await load(render);
}
export function memoryPage(meta: Screen) {
  return frame(
    meta,
    `<form id="memory-search-form" class="memory-toolbar"><label class="field"><span class="sr-only">Rechercher un souvenir</span><input type="search" name="query" placeholder="Rechercher un souvenir…" value="${esc(query)}" maxlength="200"></label><button class="iconbutton paper" aria-label="Rechercher" ${loading ? "disabled" : ""}>${icon("search", 18)}</button><div class="memory-filters">${select("scope", "Portée", { "": "Toutes les portées", ...scopes }, scope)}${select("kind", "Type", { "": "Tous les types", ...kinds }, kind)}</div></form>${error ? `<p role="alert" class="account-error">${esc(error)}</p>${link("S061", "MCP", "plug")}` : ""}${loading ? '<p role="status">Recherche en cours…</p>' : ""}${unverified && !pending ? `<section class="card"><p>Une création a pu aboutir avant le rechargement. Recherche le souvenir avant d’en créer un autre.</p>${button("verified-search", "Recherche vérifiée")}</section>` : ""}${pending ? `<section class="card"><p>Une création reste à vérifier. Aucun nouveau souvenir ne sera créé avant sa résolution.</p>${button("pending", "Vérifier la création", true)}</section>` : ""}${items.length ? `<div class="memory-grid">${items.map((m) => `<button class="card memory-card" aria-label="Ouvrir le souvenir : ${esc(m.title)}" data-action="memory-open" data-id="${esc(m.id)}"><span class="memory-labels"><span>${esc(label(scopes, m.scope))}</span><span>${esc(label(kinds, m.kind))}</span></span><strong>${esc(m.title)}</strong><p>${esc(m.excerpt ?? "")}</p><small>${esc(stamp(m.updatedAt))} · v${m.version}</small></button>`).join("")}</div>` : !loading && !error ? empty("Aucun souvenir dans cette vue", "Modifie la recherche ou ajoute un fait utile à conserver.") : ""}${next ? `<button class="button soft" data-action="memory-more" ${loading ? "disabled" : ""}>Charger la suite</button>` : ""}${pageRefresh("memory-refresh", "Actualiser les souvenirs", loading)}`,
    {
      title: "Mémoire",
      subtitle: "Souvenirs partagés · compte MCP",
      creationDisabled: loading || !!pending || unverified || activeWrite,
    },
  );
}
function metadata(m: Memory) {
  return `<dl class="memory-metadata"><div><dt>Portée</dt><dd>${esc(label(scopes, m.scope))}</dd></div><div><dt>Type</dt><dd>${esc(label(kinds, m.kind))}</dd></div>${m.context ? `<div><dt>Contexte</dt><dd>${esc(m.context.namespace)} · ${["conversation", "session"].includes(m.context.namespace) && /^[a-f0-9-]{36}$/i.test(m.context.id) ? `<a href="${href("S021", { session: m.context.id })}">Fil source</a>` : esc(m.context.id)}</dd></div>` : ""}<div><dt>Source</dt><dd>${m.source ? `${esc(m.source.namespace)}${m.source.reference ? ` · ${esc(m.source.reference)}` : ""}` : "Non renseignée"}</dd></div>${m.confidence != null ? `<div><dt>Confiance déclarée</dt><dd>${Math.round(m.confidence * 100)} %</dd></div>` : ""}<div><dt>Version</dt><dd>${m.version}</dd></div><div><dt>Création</dt><dd>${esc(stamp(m.createdAt))}</dd></div><div><dt>Modification</dt><dd>${esc(stamp(m.updatedAt))}</dd></div></dl>${m.tags.length ? `<p class="memory-labels">${m.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</p>` : ""}`;
}
export function renderMemoryDialog() {
  if (!dialog || route().id !== "S153") return;
  const d = dialog,
    m = d.item;
  let body = "";
  if (d.mode === "detail" && m)
    body = `<h2>${esc(m.title)}</h2><p class="preserve-lines memory-content">${esc(m.content)}</p>${metadata(m)}<div class="actions">${button("edit", "Modifier", true)}${button("history", "Historique")}${button("forget", "Oublier")}</div>${d.history ? `<section class="memory-history"><h3>Révisions</h3>${d.revisions.map((r) => `<details><summary>Version ${r.version} · ${esc(stamp(r.updatedAt))}</summary><h4>${esc(r.title)}</h4><p class="preserve-lines">${esc(r.content)}</p>${metadata(r)}</details>`).join("")}${d.before ? button("history-more", "Révisions précédentes") : ""}</section>` : ""}`;
  if (d.mode === "forget" && m)
    body = `<h2>${esc(m.title)}</h2><p>Oublier ce souvenir et toutes ses révisions dans la base active ? Les anciennes sauvegardes suivent leur durée de conservation.</p><p class="hint">Version ${m.version} · ${esc(label(scopes, m.scope))}</p>${d.locked ? button("reread-detail", "Relire avant de continuer") : button("confirm-forget", "Confirmer l’oubli", true)}${button("back", "Annuler")}`;
  if (d.mode === "create" || d.mode === "edit") {
    const v = d.draft;
    body = `${d.locked ? `<section class="memory-conflict"><p>Relis la version actuelle avant de poursuivre. Ta saisie est conservée.</p>${d.latest ? `<h3>Version actuelle · ${d.latest.version}</h3><p class="preserve-lines">${esc(d.latest.content)}</p>${button("use-latest", "Continuer avec la version relue")}` : button("reread", "Relire la version actuelle")}</section>` : ""}<form id="memory-editor-form">${input("title", "Titre", v.title, "text", true).replace('maxlength="120"', 'maxlength="200"')}${input("content", "Contenu", v.content, "textarea", true).replace('maxlength="16000"', 'maxlength="64000"')}${select("kind", "Type", kinds, v.kind)}${input("tags", "Tags séparés par des virgules", v.tags).replace('maxlength="120"', 'maxlength="6000"')}${d.mode === "create" ? `${select("scope", "Portée", scopes, v.scope)}${v.scope !== "personal" ? `<p class="hint">Identifiant stable, partagé avec tes autres harness.</p>${input("namespace", "Namespace du contexte", v.namespace, "text", true)}${input("contextId", "Identifiant du contexte", v.contextId, "text", true)}` : ""}` : `<p class="hint">Portée, source, contexte et confiance conservés.</p>`}<button class="button primary" ${d.busy || d.locked || !!pending || activeWrite ? "disabled" : ""}>${d.busy ? "Enregistrement…" : "Enregistrer"}</button></form>${pending ? `<p>Création à vérifier : ${esc(String(pending.body.title))}</p>${button("retry", "Vérifier la même création", true)}${button("abandon", "Rechercher avant une autre création")}` : ""}`;
  }
  showOverlay(
    "memory",
    d.mode === "create"
      ? "Nouveau souvenir"
      : d.mode === "edit"
        ? "Modifier le souvenir"
        : d.mode === "forget"
          ? "Oublier un souvenir"
          : "Souvenir",
    `${d.error ? `<p role="alert" class="account-error">${esc(d.error)}</p>` : ""}${d.busy ? '<p role="status">Connexion à la mémoire…</p>' : ""}${body}`,
  );
}
export function memoryInput(
  el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
) {
  if (dialog && el.closest("#memory-editor-form") && el.name in dialog.draft)
    dialog.draft[el.name as keyof Draft] = el.value;
}
async function saveCreate(d: NonNullable<typeof dialog>) {
  if (!pending) return;
  const m = await request<Memory>("/memories", "POST", {
    ...pending.body,
    operationId: pending.operationId,
  });
  clearPending();
  if (dialog === d) {
    d.item = m;
    d.mode = "detail";
    d.draft = draftOf(m);
    d.error = "";
  }
  notify("Souvenir enregistré.");
}
export async function memoryAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (dialog?.busy || activeWrite) return;
  if (action === "memory-close") {
    closeMemory();
    render();
    return;
  }
  if (action === "memory-new") {
    if (!pending && !unverified) dialog = newDialog("create");
    render();
    return;
  }
  if (action === "memory-verified-search") {
    clearPending();
    render();
    return;
  }
  if (action === "memory-pending") {
    dialog = newDialog("create");
    render();
    return;
  }
  if (action === "memory-refresh" || action === "memory-more") {
    if (!loading) await load(render, action.endsWith("more"));
    return;
  }
  if (action === "memory-open") {
    dialog = newDialog("detail");
    const d = dialog;
    d.busy = true;
    render();
    try {
      const m = await request<Memory>("/memories/" + target.dataset.id);
      if (dialog === d) {
        d.item = m;
        d.draft = draftOf(m);
      }
    } catch (e) {
      if (dialog === d) d.error = (e as Error).message;
    } finally {
      d.busy = false;
      render();
    }
    return;
  }
  const d = dialog;
  if (!d) return;
  d.error = "";
  if (action === "memory-edit") {
    d.mode = "edit";
    d.draft = draftOf(d.item!);
    render();
    return;
  }
  if (action === "memory-forget") {
    d.mode = "forget";
    d.locked = false;
    render();
    return;
  }
  if (action === "memory-back") {
    d.mode = "detail";
    render();
    return;
  }
  if (action === "memory-use-latest" && d.latest) {
    d.item = d.latest;
    d.latest = null;
    d.locked = false;
    render();
    return;
  }
  if (action === "memory-abandon") {
    clearPending();
    closeMemory();
    await load(render);
    notify("Recherche le souvenir avant de créer à nouveau.");
    return;
  }
  d.busy = true;
  activeWrite = ["memory-retry", "memory-confirm-forget"].includes(action);
  render();
  try {
    if (action === "memory-retry") {
      await saveCreate(d);
      await load(render);
    }
    if (action === "memory-reread" || action === "memory-reread-detail") {
      const m = await request<Memory>("/memories/" + d.item!.id);
      if (action.endsWith("detail")) {
        d.item = m;
        d.mode = "detail";
        d.locked = false;
      } else d.latest = m;
    }
    if (action === "memory-history" || action === "memory-history-more") {
      const p = await request<Page>(
        "/memories/" +
          d.item!.id +
          "/revisions?limit=10" +
          (action.endsWith("more") && d.before
            ? "&beforeVersion=" + d.before
            : ""),
      );
      d.revisions = action.endsWith("more")
        ? [...d.revisions, ...p.items]
        : p.items;
      // The service returns a decimal version in nextCursor for revision pages.
      d.before =
        p.nextCursor && /^[1-9][0-9]*$/.test(p.nextCursor)
          ? Number(p.nextCursor)
          : null;
      d.history = true;
    }
    if (action === "memory-confirm-forget" && !d.locked) {
      await request("/memories/" + d.item!.id + "/forget", "POST", {
        expectedVersion: d.item!.version,
        confirm: true,
      });
      if (dialog === d) {
        dialog = null;
        closeOverlay();
      }
      notify("Souvenir oublié.");
      await load(render);
    }
  } catch (e) {
    d.error = (e as Error).message;
    if (
      action === "memory-confirm-forget" &&
      ((e instanceof ApiError &&
        ["DATA_CONFLICT", "DATA_OUTCOME_UNKNOWN"].includes(e.code ?? "")) ||
        !(e instanceof ApiError))
    )
      d.locked = true;
    if (
      action === "memory-retry" &&
      e instanceof ApiError &&
      [400, 410, 413].includes(e.status)
    )
      clearPending();
  } finally {
    d.busy = false;
    activeWrite = false;
    render();
  }
}
export async function submitMemory(form: HTMLFormElement, render: () => void) {
  if (form.id === "memory-search-form") {
    const f = new FormData(form);
    query = String(f.get("query") ?? "");
    scope = String(f.get("scope") ?? "");
    kind = String(f.get("kind") ?? "");
    await load(render);
    return;
  }
  const d = dialog;
  if (!d || d.busy || d.locked || pending || activeWrite) return;
  const v = d.draft;
  activeWrite = true;
  d.busy = true;
  d.error = "";
  render();
  try {
    const body = {
      title: v.title,
      content: v.content,
      kind: v.kind,
      tags: v.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    };
    if (d.mode === "create") {
      pending = {
        operationId: crypto.randomUUID(),
        body: {
          ...body,
          scope: v.scope,
          ...(v.scope !== "personal"
            ? { context: { namespace: v.namespace, id: v.contextId } }
            : {}),
        },
      };
      sessionStorage.setItem(markerKey(), pending.operationId);
      unverified = true;
      await saveCreate(d);
    } else {
      const m = await request<Memory>("/memories/" + d.item!.id, "PATCH", {
        ...body,
        expectedVersion: d.item!.version,
      });
      d.item = m;
      d.mode = "detail";
      notify("Souvenir modifié.");
    }
    await load(render);
  } catch (e) {
    d.error = (e as Error).message;
    if (
      d.mode === "edit" &&
      (!(e instanceof ApiError) ||
        ["DATA_CONFLICT", "DATA_OUTCOME_UNKNOWN"].includes(e.code ?? ""))
    )
      d.locked = true;
    if (e instanceof ApiError && [400, 410, 413].includes(e.status))
      clearPending();
  } finally {
    d.busy = false;
    activeWrite = false;
    render();
  }
}
