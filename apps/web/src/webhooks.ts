import { request } from "./api.js";
import { state } from "./state.js";
import { esc, notify } from "./ui.js";
import { icon } from "./design-kit.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { eventTabs } from "./event-rules.js";
interface Draft {
  name: string;
  protocol: "standard" | "github";
  eventType: string;
  active: boolean;
  archived: boolean;
}
interface Source extends Draft {
  id: string;
  version: number;
  keyVersion: number;
}
interface Receipt {
  id: string;
  externalId: string;
  eventType: string;
  resourceId: string | null;
  eventId: string | null;
  status: string;
  reason: string | null;
  createdAt: string;
}
let sources: Source[] | null = null,
  owner = "",
  generation = 0,
  epoch = 0,
  loading = false,
  error = "";
let dialog: {
  id: string;
  version: number;
  keyVersion: number;
  owner: string;
  location: string;
  draft: Draft;
  mode: "edit" | "history" | "key";
  receipts: Receipt[];
  busy: boolean;
  error: string;
  needsRead: boolean;
  confirming: boolean;
  operation: string;
  keyExpected: number;
  secret: string;
} | null = null;
const account = () => state.account?.account?.id ?? "";
const loc = () => location.pathname + location.search;
const definition = (s: Source): Draft => ({
  name: s.name,
  protocol: s.protocol,
  eventType: s.eventType,
  active: s.active,
  archived: s.archived,
});
const canonical = (v: unknown) =>
  JSON.stringify(v, (_k, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(
          Object.entries(x).sort(([a], [b]) => a.localeCompare(b)),
        )
      : x,
  );
export function closeWebhooks() {
  epoch++;
  dialog = null;
  if (overlayKind() === "webhook") closeOverlay();
}
export function resetWebhooks() {
  generation++;
  owner = "";
  sources = null;
  loading = false;
  error = "";
  closeWebhooks();
}
export async function prepareWebhooks(render: () => void, force = false) {
  if (!state.authenticated) return;
  if (owner !== account()) {
    resetWebhooks();
    owner = account();
  }
  if (loading || (sources && !force)) return;
  loading = true;
  error = "";
  const own = account(),
    ticket = ++generation;
  try {
    const values = await request<Source[]>("/webhooks");
    if (ticket === generation && own === account()) sources = values;
  } catch (e) {
    if (ticket === generation)
      error = e instanceof Error ? e.message : "Webhooks indisponibles.";
  } finally {
    if (ticket === generation) {
      loading = false;
      render();
    }
  }
}
export function webhooksContent() {
  if (owner !== account())
    return eventTabs() + '<p role="status">Chargement…</p>';
  return (
    eventTabs() +
    (error ? `<p role="alert">${esc(error)}</p>` : "") +
    (error && !sources
      ? ""
      : loading && !sources
        ? '<p role="status">Chargement…</p>'
        : sources?.length
          ? sources
              .map(
                (s) =>
                  `<button class="route-row automation-row" data-action="webhook-open" data-id="${s.id}"><span class="rowicon">${icon("link", 20)}</span><span class="automation-summary"><strong>${esc(s.name)}</strong><small>${s.archived ? "Archivé" : s.active ? "Actif" : "En pause"} · ${s.protocol === "github" ? "GitHub" : "Standard"} · ${esc(s.eventType)}</small></span>${icon("chevron", 16)}</button>`,
              )
              .join("")
          : '<section class="empty-state"><h2>Aucun webhook</h2><p>Un service externe prévient Nora, une règle déclenche une tâche.</p></section>') +
    `<button class="creation-fab" data-action="webhook-new" aria-label="Ajouter un webhook">${icon("plus", 24)}</button>`
  );
}
function capture() {
  const d = dialog,
    f = document.querySelector<HTMLFormElement>("#webhook-form");
  if (!d || !f || d.busy || d.mode !== "edit") return;
  const v = new FormData(f);
  d.draft = {
    name: String(v.get("name") ?? ""),
    protocol: String(
      v.get("protocol") ?? d.draft.protocol,
    ) as Draft["protocol"],
    eventType: String(v.get("eventType") ?? ""),
    active: v.has("active"),
    archived: d.draft.archived,
  };
}
export function webhookInput(target: HTMLElement) {
  if (target.closest("#webhook-form")) capture();
}
export function renderWebhooks() {
  const d = dialog;
  if (!d) return;
  if (d.owner !== account() || d.location !== loc()) {
    closeWebhooks();
    return;
  }
  const s = d.draft;
  if (d.confirming) {
    showOverlay(
      "webhook",
      "Archiver ce webhook ?",
      `<p>${esc(s.name)} ne recevra plus d’événements. L’historique est conservé.</p>${d.error ? `<p role="alert">${esc(d.error)}</p>` : ""}`,
      {
        footer: `<button class="button soft" data-action="webhook-confirm-cancel" ${d.busy ? "disabled" : ""}>Annuler</button><button class="button primary" data-action="webhook-confirm-archive" ${d.busy ? "disabled" : ""}>Archiver</button>`,
      },
    );
    return;
  }
  const alert = d.error ? `<p role="alert">${esc(d.error)}</p>` : "";
  if (d.mode === "edit") {
    showOverlay(
      "webhook",
      d.version ? "Modifier le webhook" : "Nouveau webhook",
      `${alert}<form id="webhook-form" ${d.busy ? 'inert aria-busy="true"' : ""}><label class="field"><span>Nom</span><input name="name" value="${esc(s.name)}" maxlength="120" required></label><label class="field"><span>Protocole</span><select name="protocol" ${d.version ? "disabled" : ""}><option value="standard" ${s.protocol === "standard" ? "selected" : ""}>Standard Webhooks</option><option value="github" ${s.protocol === "github" ? "selected" : ""}>GitHub</option></select></label><label class="field"><span>Événement exact</span><input name="eventType" value="${esc(s.eventType)}" placeholder="issues.opened" maxlength="100" required></label><label class="checkrow"><input type="checkbox" name="active" ${s.active ? "checked" : ""} ${!d.keyVersion ? "disabled" : ""}>Actif</label><p class="hint">Crée le webhook, génère sa clé puis active-le. Le protocole est fixe ; le contenu reçu ne devient pas un prompt.</p></form>`,
      {
        footer: `${d.needsRead ? '<button class="button soft" data-action="webhook-reread">Relire</button>' : ""}<button class="button primary" data-action="webhook-save" ${d.busy || d.needsRead ? "disabled" : ""}>${d.busy ? "Enregistrement…" : "Enregistrer"}</button>`,
      },
    );
  } else if (d.mode === "key") {
    showOverlay(
      "webhook",
      "Clé de signature",
      `${alert}${d.secret ? `<label class="field"><span>À conserver dans le service émetteur</span><input type="password" id="webhook-secret" value="${esc(d.secret)}" readonly autocomplete="off"></label><p class="hint">Copie-la avant de fermer. Le webhook est en pause : configure le service puis réactive-le.</p>` : "<p>Générer une clé remplace immédiatement la précédente et met le webhook en pause. Les occurrences en attente sont invalidées.</p>"}`,
      {
        footer: d.secret
          ? '<button class="button soft" data-action="webhook-copy-key">Copier la clé</button><button class="button primary" data-action="webhook-key-done">Fermer</button>'
          : `<button class="button soft" data-action="webhook-key-cancel" ${d.busy ? "disabled" : ""}>Annuler</button><button class="button primary" data-action="webhook-generate" ${d.busy ? "disabled" : ""}>${d.busy ? "Génération…" : d.operation ? "Réessayer la même opération" : "Générer la clé"}</button>`,
      },
    );
  } else {
    const url = location.origin + "/hooks/" + d.id;
    showOverlay(
      "webhook",
      s.name,
      `${alert}<div class="chiprow"><span class="chip">${s.archived ? "Archivé" : s.active ? "Actif" : "En pause"}</span><span class="chip">${s.protocol === "github" ? "GitHub" : "Standard Webhooks"}</span></div><p>${esc(s.eventType)}</p><label class="field"><span>URL de réception · POST JSON</span><input readonly value="${esc(url)}"></label><div class="automation-actions"><button class="button soft" data-action="webhook-copy-url">Copier l’URL</button><button class="button soft" data-action="webhook-edit">Modifier</button><button class="button soft" data-action="webhook-key" ${s.archived ? "disabled" : ""}>${d.keyVersion ? "Remplacer la clé" : "Générer la clé"}</button><button class="button soft" data-action="webhook-toggle" ${!d.keyVersion || s.archived || d.busy ? "disabled" : ""}>${s.active ? "Suspendre" : "Activer"}</button><button class="button soft" data-action="webhook-archive" ${d.busy ? "disabled" : ""}>${s.archived ? "Restaurer" : "Archiver"}</button></div><p class="hint">${s.protocol === "github" ? "Dans GitHub : Content type application/json, URL et secret ci-dessus, puis choisir l’événement." : "En-têtes webhook-id, webhook-timestamp et webhook-signature v1. JSON : type et resourceId optionnel."} Associe ensuite cette source à une règle dans l’onglet Règles. Aucun corps de message conservé.</p><h3>Réceptions · 50 dernières</h3>${d.receipts.length ? d.receipts.map((r) => `<section class="card webhook-receipt"><strong>${r.status === "received" ? "Reçue" : "Ignorée"}</strong><small> · ${esc(new Date(r.createdAt).toLocaleString("fr-FR"))}</small><p class="hint">${esc(r.eventType)}${r.resourceId ? " · " + esc(r.resourceId) : ""}${r.reason ? " · Type non retenu" : ""}</p><small>${esc(r.externalId)}</small></section>`).join("") : '<p class="hint">Aucune réception authentifiée. Reçue signifie enregistrée ; le résultat de la tâche est dans la règle.</p>'}`,
      {
        footer:
          '<button class="button soft" data-action="webhook-history-refresh">Actualiser</button>',
      },
    );
  }
}
async function load(id: string) {
  const own = account(),
    location = loc(),
    ticket = ++epoch;
  const value = await request<{ source: Source; receipts: Receipt[] }>(
    "/webhooks/" + id,
  );
  if (ticket !== epoch || own !== account() || location !== loc()) return;
  dialog = {
    id,
    version: value.source.version,
    keyVersion: value.source.keyVersion,
    owner: own,
    location,
    draft: definition(value.source),
    mode: "history",
    receipts: value.receipts,
    busy: false,
    error: "",
    needsRead: false,
    confirming: false,
    operation: "",
    keyExpected: 0,
    secret: "",
  };
  renderWebhooks();
}
async function save(value: Draft, render: () => void) {
  const d = dialog;
  if (!d || d.busy) return;
  value = { ...value, name: value.name.trim() };
  d.busy = true;
  d.error = "";
  renderWebhooks();
  try {
    await request("/webhooks/" + d.id, "PUT", {
      expectedVersion: d.version,
      definition: value,
    }).catch(async (e) => {
      const current = await request<{ source: Source }>(
        "/webhooks/" + d.id,
      ).catch(() => null);
      if (current && canonical(definition(current.source)) === canonical(value))
        return;
      throw e;
    });
    if (dialog === d && d.owner === account()) {
      closeWebhooks();
      notify("Webhook enregistré.");
      await prepareWebhooks(render, true);
    }
  } catch (e) {
    if (dialog === d) {
      d.error = e instanceof Error ? e.message : "Opération à vérifier.";
      d.needsRead = d.version > 0;
    }
  } finally {
    if (dialog === d) {
      d.busy = false;
      renderWebhooks();
    }
  }
}
export async function webhookAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "webhook-new") {
    epoch++;
    dialog = {
      id: crypto.randomUUID(),
      version: 0,
      keyVersion: 0,
      owner: account(),
      location: loc(),
      draft: {
        name: "",
        protocol: "standard",
        eventType: "",
        active: false,
        archived: false,
      },
      mode: "edit",
      receipts: [],
      busy: false,
      error: "",
      needsRead: false,
      confirming: false,
      operation: "",
      keyExpected: 0,
      secret: "",
    };
    renderWebhooks();
    return;
  }
  if (action === "webhook-open") {
    await load(target.dataset.id!);
    return;
  }
  if (action === "webhook-refresh") {
    await prepareWebhooks(render, true);
    return;
  }
  const d = dialog;
  if (!d || d.busy || d.owner !== account()) return;
  if (action === "webhook-save") {
    capture();
    if (
      !d.needsRead &&
      document.querySelector<HTMLFormElement>("#webhook-form")?.reportValidity()
    )
      await save(structuredClone(d.draft), render);
    return;
  }
  if (action === "webhook-edit") {
    d.mode = "edit";
    renderWebhooks();
    return;
  }
  if (action === "webhook-reread") {
    const value = await request<{ source: Source }>("/webhooks/" + d.id);
    if (dialog === d) {
      d.version = value.source.version;
      d.keyVersion = value.source.keyVersion;
      d.needsRead = false;
      d.error = "Version relue. Ton édition est conservée ; vérifie-la.";
      renderWebhooks();
    }
    return;
  }
  if (action === "webhook-history-refresh") {
    await load(d.id);
    return;
  }
  if (action === "webhook-toggle") {
    await save({ ...d.draft, active: !d.draft.active }, render);
    return;
  }
  if (action === "webhook-archive") {
    if (d.draft.archived)
      await save({ ...d.draft, archived: false, active: false }, render);
    else {
      d.confirming = true;
      renderWebhooks();
    }
    return;
  }
  if (action === "webhook-confirm-cancel") {
    d.confirming = false;
    renderWebhooks();
    return;
  }
  if (action === "webhook-confirm-archive") {
    await save({ ...d.draft, active: false, archived: true }, render);
    return;
  }
  if (action === "webhook-key") {
    d.mode = "key";
    d.error = "";
    renderWebhooks();
    return;
  }
  if (action === "webhook-key-cancel" || action === "webhook-key-done") {
    const id = d.id;
    closeWebhooks();
    await prepareWebhooks(render, true);
    await load(id);
    return;
  }
  if (action === "webhook-generate") {
    d.operation ||= crypto.randomUUID();
    d.keyExpected ||= d.version;
    d.busy = true;
    d.error = "";
    renderWebhooks();
    try {
      const value = await request<{ source: Source; secret: string }>(
        "/webhooks/" + d.id + "/key",
        "POST",
        { expectedVersion: d.keyExpected, operationId: d.operation },
      );
      if (dialog === d && d.owner === account()) {
        d.version = value.source.version;
        d.keyVersion = value.source.keyVersion;
        d.draft = definition(value.source);
        d.secret = value.secret;
      }
    } catch (e) {
      if (dialog === d)
        d.error =
          e instanceof Error
            ? e.message
            : "Réponse inconnue. Réessaie la même opération.";
    } finally {
      if (dialog === d) {
        d.busy = false;
        renderWebhooks();
      }
    }
    return;
  }
  if (action === "webhook-copy-key" || action === "webhook-copy-url") {
    await navigator.clipboard.writeText(
      action === "webhook-copy-key"
        ? d.secret
        : location.origin + "/hooks/" + d.id,
    );
    notify("Copié.");
  }
}
