import { request } from "./api.js";
import { state } from "./state.js";
import { href } from "./router.js";
import { esc, notify, statuses } from "./ui.js";
import { icon } from "./design-kit.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
export interface RuleDraft {
  name: string;
  source: { kind: "conversation" | "task" | "webhook"; id: string };
  status: "succeeded" | "failed" | "cancelled";
  targetTaskId: string;
  cooldownSeconds: number;
  active: boolean;
  archived: boolean;
}
interface Rule extends RuleDraft {
  id: string;
  version: number;
  armedAt: string;
  lastTriggeredAt: string | null;
}
interface Delivery {
  event: {
    id: string;
    type: string;
    time: string;
    data: {
      missionId: string;
      sessionId: string;
      rootId: string;
      taskPath: string[];
    };
  };
  ruleVersion: number;
  status: string;
  reason: string | null;
  runId: string | null;
  runStatus: string | null;
  createdAt: string;
}
interface TaskChoice {
  id: string;
  name: string;
  active: boolean;
  archived: boolean;
}
interface ThreadChoice {
  id: string;
  title: string;
}
let mode: "tasks" | "rules" | "hooks" = "tasks",
  rules: Rule[] | null = null,
  tasks: TaskChoice[] = [],
  threads: ThreadChoice[] = [],
  hooks: { id: string; name: string; archived: boolean }[] = [],
  owner = "",
  loading = false,
  error = "",
  generation = 0,
  dialogEpoch = 0;
let dialog: {
  id: string;
  version: number;
  owner: string;
  location: string;
  mode: "edit" | "history";
  draft: RuleDraft;
  deliveries: Delivery[];
  busy: boolean;
  error: string;
  needsRead: boolean;
  confirming: boolean;
} | null = null;
const account = () => state.account?.account?.id ?? "";
const loc = () => location.pathname + location.search;
const clone = <T>(v: T) => structuredClone(v);
const canonical = (v: unknown) =>
  JSON.stringify(v, (_k, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(
          Object.entries(x).sort(([a], [b]) => a.localeCompare(b)),
        )
      : x,
  );
const defOf = (r: Rule): RuleDraft =>
  clone({
    name: r.name,
    source: r.source,
    status: r.status,
    targetTaskId: r.targetTaskId,
    cooldownSeconds: r.cooldownSeconds,
    active: r.active,
    archived: r.archived,
  });
const date = (v: string | null) =>
  v
    ? new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: state.engine?.profile?.timezone ?? "UTC",
      }).format(new Date(v))
    : "Jamais";
const reason: Record<string, string> = {
  EXPIRED: "Événement trop ancien.",
  CYCLE: "Cette tâche est déjà dans la chaîne.",
  DEPTH_LIMIT: "Profondeur maximale atteinte.",
  ROOT_BUDGET: "Limite d’actions de la chaîne atteinte.",
  COOLDOWN: "Délai minimum non écoulé.",
  TARGET_DISABLED: "Tâche cible en pause ou archivée.",
  OVERLAP: "Tâche cible déjà en cours.",
  SOURCE_CHANGED: "Webhook suspendu ou modifié.",
  ROOT_TARGET_ALREADY_RUN: "Déjà déclenchée dans cette chaîne.",
};
const sourceLabel = (d: RuleDraft) =>
  d.source.kind === "task"
    ? (tasks.find((t) => t.id === d.source.id)?.name ?? "Tâche indisponible")
    : d.source.kind === "webhook"
      ? (hooks.find((t) => t.id === d.source.id)?.name ??
        "Webhook indisponible")
      : (threads.find((t) => t.id === d.source.id)?.title ??
        "Conversation indisponible");
const targetLabel = (d: RuleDraft) =>
  tasks.find((t) => t.id === d.targetTaskId)?.name ?? "Tâche indisponible";
export const rulesMode = () => mode === "rules";
export const hooksMode = () => mode === "hooks";
export function selectWebhookTab() {
  mode = "hooks";
  closeEventRules();
}
export function eventTabs() {
  return `<div id="automation-toolbar" class="page-toolbar"><div class="segment" aria-label="Automatisations"><button data-action="rule-tab-tasks" aria-pressed="${mode === "tasks"}" class="${mode === "tasks" ? "active" : ""}">Tâches</button><button data-action="rule-tab-rules" aria-pressed="${mode === "rules"}" class="${mode === "rules" ? "active" : ""}">Règles</button><button data-action="rule-tab-hooks" aria-pressed="${mode === "hooks"}" class="${mode === "hooks" ? "active" : ""}">Webhooks</button></div><button class="iconbutton" data-action="${mode === "rules" ? "rule-refresh" : mode === "hooks" ? "webhook-refresh" : "automation-refresh"}" aria-label="Actualiser les automatisations">${icon("refresh", 18)}</button></div>`;
}
export function closeEventRules() {
  dialogEpoch++;
  dialog = null;
  if (overlayKind() === "event-rule") closeOverlay();
}
export function resetEventRules() {
  generation++;
  owner = "";
  rules = null;
  tasks = [];
  threads = [];
  hooks = [];
  loading = false;
  mode = "tasks";
  error = "";
  closeEventRules();
}
export async function prepareEventRules(render: () => void, force = false) {
  if (!state.authenticated) return;
  if (owner !== account()) {
    const selected = mode;
    resetEventRules();
    owner = account();
    mode = selected;
  }
  if (loading || (rules && !force)) return;
  loading = true;
  error = "";
  const own = account(),
    ticket = ++generation;
  try {
    const [list, choices, sessions, sources] = await Promise.all([
      request<Rule[]>("/event-rules"),
      request<TaskChoice[]>("/automations"),
      request<{ items: ThreadChoice[] }>("/sessions?limit=100"),
      request<{ id: string; name: string; archived: boolean }[]>("/webhooks"),
    ]);
    if (own === account() && ticket === generation) {
      rules = list;
      tasks = choices;
      threads = sessions.items;
      hooks = sources;
    }
  } catch (e) {
    if (ticket === generation)
      error = e instanceof Error ? e.message : "Règles indisponibles.";
  } finally {
    if (ticket === generation) {
      loading = false;
      render();
    }
  }
}
export function eventRulesContent() {
  if (owner !== account())
    return eventTabs() + '<p role="status">Chargement…</p>';
  return (
    eventTabs() +
    (error ? `<p role="alert">${esc(error)}</p>` : "") +
    (error && !rules
      ? ""
      : loading && !rules
        ? '<p role="status">Chargement…</p>'
        : rules?.length
          ? rules
              .map(
                (r) =>
                  `<button class="route-row automation-row" data-action="rule-open" data-id="${r.id}"><span class="rowicon">${icon("activity", 20)}</span><span class="automation-summary"><strong>${esc(r.name)}</strong><small>${r.archived ? "Archivée" : r.active ? "Active" : "En pause"} · ${esc(sourceLabel(r))} → ${esc(targetLabel(r))}</small></span>${icon("chevron", 16)}</button>`,
              )
              .join("")
          : '<section class="empty-state"><h2>Aucune règle</h2><p>Un événement déclenche une tâche.</p></section>') +
    `<button class="creation-fab" data-action="rule-new" aria-label="Ajouter une règle">${icon("plus", 24)}</button>`
  );
}
function capture() {
  const d = dialog,
    f = document.querySelector<HTMLFormElement>("#event-rule-form");
  if (!d || !f || d.busy || d.mode !== "edit") return;
  const data = new FormData(f);
  d.draft = {
    name: String(data.get("name") ?? ""),
    source: {
      kind: String(data.get("sourceKind")) as RuleDraft["source"]["kind"],
      id: String(data.get("sourceId") ?? ""),
    },
    status:
      String(data.get("sourceKind")) === "webhook"
        ? "succeeded"
        : (String(data.get("status")) as RuleDraft["status"]),
    targetTaskId: String(data.get("targetTaskId") ?? ""),
    cooldownSeconds: Number(data.get("cooldownSeconds")),
    active: data.has("active"),
    archived: d.draft.archived,
  };
}
export function eventRuleInput(target: HTMLElement, change = false) {
  if (!target.closest("#event-rule-form")) return;
  capture();
  if (change && (target as HTMLSelectElement).name === "sourceKind" && dialog) {
    dialog.draft.source.id = "";
    if (dialog.draft.source.kind === "webhook")
      dialog.draft.status = "succeeded";
    renderEventRules();
  }
}
function choices(items: { id: string; name: string }[], selected: string) {
  return (
    '<option value="">Choisir</option>' +
    (!items.some((x) => x.id === selected) && selected
      ? `<option value="${esc(selected)}" selected>Indisponible</option>`
      : "") +
    items
      .map(
        (x) =>
          `<option value="${x.id}" ${x.id === selected ? "selected" : ""}>${esc(x.name)}</option>`,
      )
      .join("")
  );
}
export function renderEventRules() {
  const d = dialog;
  if (!d) return;
  if (d.owner !== account() || d.location !== loc()) {
    closeEventRules();
    return;
  }
  if (d.confirming) {
    showOverlay(
      "event-rule",
      "Archiver cette règle ?",
      `<p>${esc(d.draft.name)} sera arrêtée. Son historique reste disponible.</p>${d.error ? `<p role="alert">${esc(d.error)}</p>` : ""}`,
      {
        footer: `<button class="button soft" data-action="rule-confirm-cancel" ${d.busy ? "disabled" : ""}>Annuler</button><button class="button primary" data-action="rule-confirm-archive" ${d.busy ? "disabled" : ""}>Archiver</button>`,
      },
    );
    return;
  }
  const r = d.draft;
  if (d.mode === "edit") {
    const sources =
      r.source.kind === "task"
        ? tasks
            .filter((t) => !t.archived)
            .map((t) => ({ id: t.id, name: t.name }))
        : r.source.kind === "webhook"
          ? hooks
              .filter((t) => !t.archived)
              .map((t) => ({ id: t.id, name: t.name }))
          : threads.map((t) => ({ id: t.id, name: t.title }));
    showOverlay(
      "event-rule",
      d.version ? "Modifier la règle" : "Nouvelle règle",
      `<form id="event-rule-form" ${d.busy ? 'inert aria-busy="true"' : ""}>${d.error ? `<p role="alert">${esc(d.error)}</p>` : ""}<label class="field"><span>Nom</span><input name="name" value="${esc(r.name)}" maxlength="120" required></label><label class="field"><span>Source</span><select name="sourceKind"><option value="task" ${r.source.kind === "task" ? "selected" : ""}>Une tâche</option><option value="conversation" ${r.source.kind === "conversation" ? "selected" : ""}>Une conversation</option><option value="webhook" ${r.source.kind === "webhook" ? "selected" : ""}>Un webhook</option></select></label><label class="field"><span>${r.source.kind === "task" ? "Tâche source" : r.source.kind === "webhook" ? "Webhook source" : "Conversation source"}</span><select name="sourceId" required>${choices(sources, r.source.id)}</select></label><label class="field"><span>${r.source.kind === "webhook" ? "Événement" : "Quand la mission est"}</span><select name="status" ${r.source.kind === "webhook" ? "disabled" : ""}>${[
        ["succeeded", r.source.kind === "webhook" ? "Reçue" : "Terminée"],
        ["failed", "En échec"],
        ["cancelled", "Annulée"],
      ]
        .map(
          ([v, n]) =>
            `<option value="${v}" ${r.status === v ? "selected" : ""}>${n}</option>`,
        )
        .join(
          "",
        )}</select></label><label class="field"><span>Tâche à déclencher</span><select name="targetTaskId" required>${choices(
        tasks
          .filter((t) => !t.archived)
          .map((t) => ({
            id: t.id,
            name: t.name + (t.active ? "" : " · en pause"),
          })),
        r.targetTaskId,
      )}</select></label><label class="field"><span>Délai minimum · secondes</span><input name="cooldownSeconds" type="number" min="60" max="86400" value="${r.cooldownSeconds}" required></label><label class="checkrow"><input name="active" type="checkbox" ${r.active ? "checked" : ""}>Active</label><p class="hint">La cible doit être active. Son modèle et ses permissions restent inchangés. Aucun événement passé rejoué.</p></form>`,
      {
        footer: `${d.needsRead ? '<button class="button soft" data-action="rule-reread">Relire</button>' : ""}<button class="button primary" data-action="rule-save" ${d.busy || d.needsRead ? "disabled" : ""}>${d.busy ? "Enregistrement…" : "Enregistrer"}</button>`,
      },
    );
  } else {
    showOverlay(
      "event-rule",
      r.name,
      `${d.error ? `<p role="alert">${esc(d.error)}</p>` : ""}<div class="chiprow"><span class="chip">${r.archived ? "Archivée" : r.active ? "Active" : "En pause"}</span><span class="chip">${esc(r.source.kind === "webhook" ? "Reçue" : (statuses[r.status] ?? r.status))}</span></div><p>${esc(sourceLabel(r))} → ${esc(targetLabel(r))}</p><p class="hint">Délai minimum : ${r.cooldownSeconds} s · chaînes limitées et sans cycles.</p><div class="automation-actions"><button class="button soft" data-action="rule-edit" ${d.busy ? "disabled" : ""}>Modifier</button><button class="button soft" data-action="rule-toggle" ${d.busy || r.archived ? "disabled" : ""}>${r.active ? "Suspendre" : "Réactiver"}</button><button class="button soft" data-action="rule-archive" ${d.busy ? "disabled" : ""}>${r.archived ? "Restaurer" : "Archiver"}</button></div><button class="route-row" data-action="rule-target">Ouvrir la tâche cible ${icon("chevron", 16)}</button><h3>Historique · 50 dernières</h3>${d.deliveries.length ? d.deliveries.map((e) => `<section class="card"><strong>${e.status === "enqueued" ? "Déclenchée" : "Ignorée"}</strong><small> · ${esc(date(e.createdAt))}</small><p class="hint">${esc(e.reason ? (reason[e.reason] ?? e.reason) : (statuses[e.runStatus ?? ""] ?? e.runStatus ?? "En attente"))}</p>${e.event.data.sessionId && e.event.data.missionId ? '<a href="' + href("S021", { session: e.event.data.sessionId, mission: e.event.data.missionId }) + '">Voir la mission source</a>' : "<small>Source webhook</small>"}</section>`).join("") : '<p class="hint">Aucun événement correspondant depuis l’activation.</p>'}`,
      {
        footer:
          '<button class="button soft" data-action="rule-history-refresh">Actualiser</button>',
      },
    );
  }
}
async function load(id: string) {
  const own = account(),
    location = loc(),
    ticket = ++dialogEpoch;
  const r = await request<{ rule: Rule; deliveries: Delivery[] }>(
    "/event-rules/" + id,
  );
  if (ticket !== dialogEpoch || own !== account() || location !== loc()) return;
  dialog = {
    id,
    version: r.rule.version,
    owner: own,
    location,
    mode: "history",
    draft: defOf(r.rule),
    deliveries: r.deliveries,
    busy: false,
    error: "",
    needsRead: false,
    confirming: false,
  };
  renderEventRules();
}
async function write(value: RuleDraft, render: () => void) {
  value = { ...value, name: value.name.trim() };
  const d = dialog;
  if (!d || d.busy) return;
  d.busy = true;
  d.error = "";
  renderEventRules();
  try {
    await request<Rule>("/event-rules/" + d.id, "PUT", {
      expectedVersion: d.version,
      definition: value,
    }).catch(async (e) => {
      const r = await request<{ rule: Rule }>("/event-rules/" + d.id).catch(
        () => null,
      );
      if (r && canonical(defOf(r.rule)) === canonical(value)) return r.rule;
      throw e;
    });
    if (dialog === d && d.owner === account()) {
      closeEventRules();
      notify("Règle enregistrée.");
      await prepareEventRules(render, true);
    }
  } catch (e) {
    if (dialog === d) {
      d.error = e instanceof Error ? e.message : "Opération à vérifier.";
      d.needsRead = d.version > 0;
    }
  } finally {
    if (dialog === d) {
      d.busy = false;
      renderEventRules();
    }
  }
}
export async function eventRuleAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "rule-tab-tasks") {
    mode = "tasks";
    closeEventRules();
    render();
    return;
  }
  if (action === "rule-tab-rules") {
    mode = "rules";
    render();
    await prepareEventRules(render);
    return;
  }
  if (action === "rule-refresh") {
    await prepareEventRules(render, true);
    return;
  }
  if (action === "rule-new") {
    dialogEpoch++;
    dialog = {
      id: crypto.randomUUID(),
      version: 0,
      owner: account(),
      location: loc(),
      mode: "edit",
      draft: {
        name: "",
        source: { kind: "task", id: "" },
        status: "succeeded",
        targetTaskId: "",
        cooldownSeconds: 60,
        active: false,
        archived: false,
      },
      deliveries: [],
      busy: false,
      error: "",
      needsRead: false,
      confirming: false,
    };
    renderEventRules();
    return;
  }
  if (action === "rule-open") {
    try {
      await load(target.dataset.id!);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Historique indisponible.");
    }
    return;
  }
  const d = dialog;
  if (!d || d.busy) return;
  if (action === "rule-target") {
    const id = d.draft.targetTaskId;
    closeEventRules();
    document.dispatchEvent(
      new CustomEvent("nora-open-automation", { detail: { id } }),
    );
    return;
  }
  if (action === "rule-history-refresh") {
    await load(d.id);
    return;
  }
  if (action === "rule-edit") {
    d.mode = "edit";
    renderEventRules();
    return;
  }
  if (action === "rule-confirm-cancel") {
    d.confirming = false;
    renderEventRules();
    return;
  }
  if (action === "rule-reread") {
    try {
      const r = await request<{ rule: Rule }>("/event-rules/" + d.id);
      if (dialog === d) {
        d.version = r.rule.version;
        d.needsRead = false;
        d.error = "Version relue. Ton édition est conservée ; vérifie-la.";
        renderEventRules();
      }
    } catch (e) {
      d.error = e instanceof Error ? e.message : "Lecture indisponible.";
      renderEventRules();
    }
    return;
  }
  if (action === "rule-save") {
    capture();
    if (
      d.needsRead ||
      !document
        .querySelector<HTMLFormElement>("#event-rule-form")
        ?.reportValidity()
    )
      return;
    await write(clone(d.draft), render);
    return;
  }
  if (action === "rule-toggle") {
    await write({ ...clone(d.draft), active: !d.draft.active }, render);
    return;
  }
  if (action === "rule-archive") {
    if (d.draft.archived)
      await write(
        { ...clone(d.draft), archived: false, active: false },
        render,
      );
    else {
      d.confirming = true;
      renderEventRules();
    }
    return;
  }
  if (action === "rule-confirm-archive")
    await write({ ...clone(d.draft), active: false, archived: true }, render);
}
