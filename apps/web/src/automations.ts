import { assistantName } from "./assistant.js";
import { webhooksContent } from "./webhooks.js";
import {
  hooksMode,
  rulesMode,
  eventTabs,
  eventRulesContent,
} from "./event-rules.js";
import { request } from "./api.js";
import { state } from "./state.js";
import { href } from "./router.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc, notify, statuses } from "./ui.js";
import { frame, access } from "./components.js";
import type { Screen } from "./catalog.js";
import { icon } from "./design-kit.js";
import { openTeamModel } from "./team-model.js";
import type { Selection } from "./conversations.js";
interface Schedule {
  frequency: string;
  timezone: string;
  time?: string;
  minute?: number;
  weekday?: number;
  dayOfMonth?: number;
}
interface Draft {
  name: string;
  prompt: string;
  sessionId: string;
  schedule: Schedule | null;
  action:
    | { kind: "script"; scriptId: "workspace-summary" }
    | { kind: "agent"; engine: Selection };
  active: boolean;
  archived: boolean;
  notify: boolean;
}
interface Task extends Draft {
  id: string;
  version: number;
  workspace: string;
  nextAt: string;
  upcoming?: string[];
  unread: number;
}
interface Run {
  id: string;
  scheduledAt: string;
  status: string;
  reason: string | null;
  missionId: string | null;
  result: string | null;
  errorCode: string | null;
  seenAt: string | null;
}
interface Editor {
  id: string;
  version: number;
  draft: Draft;
  owner: string;
  location: string;
  busy: boolean;
  error: string;
  picking: boolean;
  confirmArchive: boolean;
  needsRead: boolean;
}
let tasks: Task[] | null = null,
  loading = false,
  error = "",
  owner = "",
  generation = 0,
  editor: Editor | null = null,
  history: {
    id: string;
    owner: string;
    location: string;
    task: Task;
    runs: Run[];
    next?: string | null;
    error: string;
    busy: boolean;
    runKey: string;
    confirming?: boolean;
  } | null = null;
let dialogEpoch = 0;
let sessions: {
  id: string;
  title: string;
  project?: { name: string } | null;
}[] = [];
const account = () => state.account?.account?.id ?? "";
const labels: Record<string, string> = {
  event: "Événements uniquement",
  half_hourly: "Toutes les 30 min",
  hourly: "Chaque heure",
  daily: "Chaque jour",
  weekdays: "Lun–ven",
  weekly: "Chaque semaine",
  monthly: "Chaque mois",
};
const canonical = (v: unknown): string =>
  JSON.stringify(v, (_key, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(
          Object.entries(x).sort(([a], [b]) => a.localeCompare(b)),
        )
      : x,
  );
const reasonLabels: Record<string, string> = {
  OVERLAP: "Occurrence précédente encore active.",
  MISSED_TOO_OLD: "Retard supérieur à 24 h.",
  DEFINITION_CHANGED: "Réglages modifiés avant le départ.",
  NOT_FOUND: "Fil indisponible ou dossier modifié.",
  INVALID: "Définition invalide.",
  UNSUPPORTED: "Action non prise en charge.",
};
const clone = <T>(v: T): T => structuredClone(v);
const when = (date: string, zone?: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: zone ?? state.engine?.profile?.timezone ?? "UTC",
  }).format(new Date(date));
const locationKey = () => location.pathname + location.search;
function draftOf(t: Task): Draft {
  const {
    name,
    prompt,
    sessionId,
    schedule,
    action,
    active,
    archived,
    notify,
  } = t;
  return clone({
    name,
    prompt,
    sessionId,
    schedule,
    action,
    active,
    archived,
    notify,
  });
}
export function closeAutomations() {
  dialogEpoch++;
  editor = null;
  history = null;
  if (overlayKind() === "automation") closeOverlay();
}
export function resetAutomations() {
  generation++;
  tasks = null;
  owner = "";
  loading = false;
  error = "";
  sessions = [];
  closeAutomations();
}
export async function prepareAutomations(render: () => void, force = false) {
  if (!state.authenticated) return;
  if (owner !== account()) {
    resetAutomations();
    owner = account();
  }
  if (loading || (tasks && !force)) return;
  loading = true;
  error = "";
  const token = ++generation,
    own = account();
  try {
    const [list, threads] = await Promise.all([
      request<Task[]>("/automations"),
      request<{ items: typeof sessions }>("/sessions"),
    ]);
    if (token === generation && own === account()) {
      tasks = list;
      sessions = threads.items;
    }
  } catch (e) {
    if (token === generation)
      error = e instanceof Error ? e.message : "Tâches indisponibles.";
  } finally {
    if (token === generation) {
      loading = false;
      render();
    }
  }
}
export function automationsPage(meta: Screen) {
  if (!state.authenticated) return access();
  if (hooksMode())
    return frame(meta, webhooksContent(), {
      title: "Tâches",
      subtitle: "Automatisations",
    });
  if (rulesMode())
    return frame(meta, eventRulesContent(), {
      title: "Tâches",
      subtitle: "Déclenchements et résultats",
    });
  return frame(
    meta,
    `${eventTabs()}${tasks ? `<p class="hint">${tasks.filter((t) => t.active && !t.archived).length} actives · ${tasks.filter((t) => t.archived).length} archivées · ${tasks.length}/50 au total${tasks.length >= 45 ? " · Limite proche, les archives comptent aussi." : ""}</p>` : ""}${error ? `<p role="alert">${esc(error)}</p>` : ""}${loading && !tasks ? '<p role="status">Chargement…</p>' : tasks?.length ? tasks.map((t) => `<button class="route-row automation-row" data-action="automation-open" data-id="${t.id}"><span class="rowicon">${icon(t.action.kind === "agent" ? "cpu" : "file", 20)}</span><span class="automation-summary"><strong>${esc(t.name)}</strong><small>${t.archived ? "Archivée" : t.active ? (t.nextAt ? esc(when(t.nextAt, t.schedule?.timezone)) : "Sur événement") : "En pause"} · ${esc(labels[t.schedule?.frequency ?? "event"] ?? "")}</small></span>${t.unread ? `<b class="chip">${t.unread}</b>` : icon("chevron", 16)}</button>`).join("") : '<section class="empty-state"><h2>Aucune tâche</h2><p>Planifie une demande ou une action sans modèle.</p></section>'}<button class="creation-fab" data-action="automation-new" aria-label="Ajouter une tâche">${icon("plus", 24)}</button>`,
    { title: "Tâches", subtitle: "Horaires et résultats" },
  );
}
function field(name: string, label: string, value: string, type = "text") {
  return `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" required></label>`;
}
function capture() {
  const e = editor,
    f = document.querySelector<HTMLFormElement>("#automation-form");
  if (!e || !f || e.busy || e.picking) return;
  const d = new FormData(f);
  e.draft.name = String(d.get("name") ?? "");
  e.draft.prompt = String(d.get("prompt") ?? "");
  e.draft.sessionId = String(d.get("sessionId") ?? "");
  const s: Schedule = {
    frequency: String(d.get("frequency")),
    timezone: String(d.get("timezone") ?? ""),
  };
  if (["daily", "weekdays", "weekly", "monthly"].includes(s.frequency))
    s.time = String(d.get("time") ?? e.draft.schedule?.time ?? "");
  if (s.frequency === "hourly")
    s.minute = Number(d.get("minute") ?? e.draft.schedule?.minute ?? 0);
  if (s.frequency === "weekly")
    s.weekday = Number(d.get("weekday") ?? e.draft.schedule?.weekday ?? 1);
  if (s.frequency === "monthly")
    s.dayOfMonth = Number(
      d.get("dayOfMonth") ?? e.draft.schedule?.dayOfMonth ?? 1,
    );
  e.draft.schedule = s.frequency === "event" ? null : s;
  e.draft.active = d.has("active");
  e.draft.notify = d.has("notify");
  const kind = String(d.get("kind"));
  if (kind === "script")
    e.draft.action = { kind: "script", scriptId: "workspace-summary" };
  // Switching to agent opens the explicit model picker; no hidden inherited model.
}
export function automationInput(target: HTMLElement) {
  if (!target.closest("#automation-form")) return;
  capture();
  if (["frequency", "kind"].includes((target as HTMLInputElement).name)) {
    if (
      (target as HTMLInputElement).name === "kind" &&
      (target as HTMLSelectElement).value === "agent"
    )
      void pickModel();
    else renderAutomations();
  }
}
async function pickModel() {
  const e = editor;
  if (!e) return;
  capture();
  e.picking = true;
  await openTeamModel(
    e.draft.action.kind === "agent"
      ? { mode: "fixed", engine: e.draft.action.engine }
      : { mode: "inherit" },
    (value) => {
      if (editor !== e || e.owner !== account()) return;
      e.picking = false;
      if (value?.mode === "fixed")
        e.draft.action = { kind: "agent", engine: value.engine };
      renderAutomations();
    },
    true,
  );
}
export function renderAutomations() {
  const e = editor,
    h = history;
  if (
    (e && (e.owner !== account() || e.location !== locationKey())) ||
    (h && (h.owner !== account() || h.location !== locationKey()))
  ) {
    closeAutomations();
    return;
  }
  if (e && !e.picking) {
    capture();
    const d = e.draft,
      s = d.schedule ?? { frequency: "event", timezone: "" };
    showOverlay(
      "automation",
      e.version ? "Modifier la tâche" : "Nouvelle tâche",
      `<form id="automation-form" ${e.busy ? 'inert aria-busy="true"' : ""}>${e.error ? `<p role="alert">${esc(e.error)}</p>` : ""}${field("name", "Nom", d.name)}<label class="field"><span>Conversation · dossier</span><select name="sessionId" required><option value="">Choisir un fil</option>${sessions.map((t) => `<option value="${t.id}" ${d.sessionId === t.id ? "selected" : ""}>${esc(t.title)}${t.project ? " · " + esc(t.project.name) : ""}</option>`).join("")}</select></label><label class="field"><span>Action</span><select name="kind"><option value="script" ${d.action.kind === "script" ? "selected" : ""}>Script · Résumé du dossier</option><option value="agent" ${d.action.kind === "agent" ? "selected" : ""}>Demande à ${esc(assistantName())}</option></select></label>${d.action.kind === "agent" ? `<button type="button" class="button soft" data-action="automation-model">${esc(d.action.engine.provider + " · " + d.action.engine.model)}${icon("chevron", 16)}</button>` : '<p class="hint">Sans LLM · compte les entrées du dossier, sans lire les fichiers.</p>'}<label class="field"><span>${d.action.kind === "agent" ? "Prompt" : "Objectif"}</span><textarea name="prompt" rows="3" maxlength="16000" required>${esc(d.prompt)}</textarea></label><label class="field"><span>Fréquence</span><select name="frequency">${Object.entries(
        labels,
      )
        .map(
          ([v, l]) =>
            `<option value="${v}" ${s.frequency === v ? "selected" : ""}>${l}</option>`,
        )
        .join(
          "",
        )}</select></label>${s.frequency === "event" ? "" : field("timezone", "Fuseau IANA", s.timezone)}${["daily", "weekdays", "weekly", "monthly"].includes(s.frequency) ? field("time", "Heure locale", s.time ?? "", "time") : ""}${s.frequency === "hourly" ? field("minute", "Minute de l’heure", String(s.minute ?? ""), "number") : ""}${s.frequency === "weekly" ? `<label class="field"><span>Jour</span><select name="weekday">${["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"].map((n, i) => `<option value="${i}" ${s.weekday === i ? "selected" : ""}>${n}</option>`).join("")}</select></label>` : ""}${s.frequency === "monthly" ? field("dayOfMonth", "Jour du mois · 1 à 28", String(s.dayOfMonth ?? ""), "number") : ""}<label class="checkrow"><input name="active" type="checkbox" ${d.active ? "checked" : ""}>Active</label><label class="checkrow"><input name="notify" type="checkbox" ${d.notify ? "checked" : ""}>Signaler les résultats non lus dans Nora</label><p class="hint">Lecture seule · pas de chevauchement · rattrapage limité à 24 h. Les changements s’appliquent aux prochains départs.</p></form>`,
      {
        footer: `${e.needsRead ? '<button class="button soft" data-action="automation-reread">Relire</button>' : ""}<button class="button primary" data-action="automation-save" ${e.busy || e.needsRead ? "disabled" : ""}>${e.busy ? "Enregistrement…" : "Enregistrer"}</button>`,
      },
    );
  } else if (h && !e) {
    if (h.confirming) {
      showOverlay(
        "automation",
        "Archiver cette tâche ?",
        (h.error ? '<p role="alert">' + esc(h.error) + "</p>" : "") +
          "<p>" +
          esc(h.task.name) +
          " sera arrêtée. Son historique reste disponible.</p>",
        {
          footer:
            '<button class="button soft" data-action="automation-history-refresh" ' +
            (h.busy ? "disabled" : "") +
            '>Annuler</button><button class="button primary" data-action="automation-confirm-archive" ' +
            (h.busy ? "disabled" : "") +
            ">Archiver</button>",
        },
      );
      return;
    }
    const t = h.task;
    showOverlay(
      "automation",
      t.name,
      `${h.error ? `<p role="alert">${esc(h.error)}</p>` : ""}<div class="chiprow"><span class="chip">${t.archived ? "Archivée" : t.active ? "Active" : "En pause"}</span><span class="chip">${t.action.kind === "script" ? "Sans LLM" : esc(assistantName())}</span></div><p>${esc(t.prompt)}</p><p class="hint">${esc(labels[t.schedule?.frequency ?? "event"] ?? "")} · ${esc(t.schedule?.timezone ?? "")}<br>Prochaine : ${t.active && !t.archived ? (t.nextAt ? esc(when(t.nextAt, t.schedule?.timezone)) : "Sur événement") : "—"}</p><a class="route-row" href="${href("S021", { session: t.sessionId })}">Ouvrir la conversation ${icon("chevron", 16)}</a><div class="automation-actions"><button class="button soft" data-action="automation-edit">Modifier</button><button class="button soft" data-action="automation-toggle" ${h.busy || t.archived ? "disabled" : ""}>${t.active ? "Mettre en pause" : "Reprendre"}</button><button class="button soft" data-action="automation-run" ${h.busy || t.archived ? "disabled" : ""}>Exécuter</button><button class="button soft" data-action="automation-archive" ${h.busy ? "disabled" : ""}>${t.archived ? "Désarchiver" : "Archiver"}</button></div>${t.upcoming?.length ? `<h3>Trois prochaines échéances</h3><ol>${t.upcoming.map((d) => `<li>${esc(when(d, t.schedule?.timezone))}</li>`).join("")}</ol>` : ""}<h3>Historique</h3><button class="button soft" data-action="automation-seen-all">Tout marquer comme lu</button>${h.runs.length ? h.runs.map((r) => `<section class="card"><strong>${esc(statuses[r.status] ?? ({ pending: "En attente", dispatched: "En file", skipped: "Ignorée", blocked: "Bloquée" } as Record<string, string>)[r.status] ?? r.status)}</strong><small> · ${esc(when(r.scheduledAt, t.schedule?.timezone))}</small>${r.reason || r.errorCode ? `<p class="hint">${esc(reasonLabels[r.reason ?? r.errorCode ?? ""] ?? r.reason ?? r.errorCode ?? "")}</p>` : ""}${r.missionId && ["queued", "running"].includes(r.status) ? `<button class="button soft" data-action="automation-cancel" data-id="${r.missionId}">Arrêter</button>` : ""}${r.result ? `<pre class="automation-result">${esc(r.result)}</pre>` : ""}${!r.seenAt && t.notify && r.result ? `<button class="button soft" data-action="automation-seen" data-id="${r.id}">Marquer comme lu</button>` : ""}</section>`).join("") : '<p class="hint">Aucune occurrence.</p>'}${h.next ? '<button class="button soft" data-action="automation-more">Occurrences précédentes</button>' : ""}`,
      {
        footer:
          '<button class="button soft" data-action="automation-history-refresh">Actualiser</button>',
      },
    );
  }
}
async function loadHistory(id: string) {
  const ticket = ++dialogEpoch;
  const own = account(),
    path = locationKey(),
    data = await request<{ task: Task; runs: Run[] }>("/automations/" + id);
  if (ticket !== dialogEpoch || own !== account() || path !== locationKey())
    return;
  editor = null;
  history = {
    id,
    owner: own,
    location: path,
    ...data,
    error: "",
    busy: false,
    runKey: crypto.randomUUID(),
  };
  renderAutomations();
}
export async function automationAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "automation-more" && history?.next) {
    const h = history,
      cursor = h.next;
    const page = await request<{ runs: Run[]; next: string | null }>(
      "/automations/" + h.id + "?before=" + cursor,
    );
    if (history === h && h.next === cursor) {
      h.runs.push(...page.runs);
      h.next = page.next;
      renderAutomations();
    }
    return;
  }
  if (action === "automation-confirm-archive") {
    await confirmAutomationArchive(render);
    return;
  }
  if (action === "automation-refresh") {
    await prepareAutomations(render, true);
    return;
  }
  if (action === "automation-new") {
    dialogEpoch++;
    history = null;
    editor = {
      id: crypto.randomUUID(),
      version: 0,
      owner: account(),
      location: locationKey(),
      draft: {
        name: "",
        prompt: "",
        sessionId: "",
        schedule: {
          frequency: "daily",
          timezone: state.engine?.profile?.timezone ?? "",
          time: "",
        },
        action: { kind: "script", scriptId: "workspace-summary" },
        active: false,
        archived: false,
        notify: true,
      },
      busy: false,
      error: "",
      picking: false,
      confirmArchive: false,
      needsRead: false,
    };
    renderAutomations();
    return;
  }
  if (action === "automation-open") {
    try {
      await loadHistory(target.dataset.id!);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Historique indisponible.");
    }
    return;
  }
  if (action === "automation-model") {
    await pickModel();
    return;
  }
  if (action === "automation-reread" && editor) {
    const e = editor;
    try {
      const r = await request<{ task: Task }>("/automations/" + e.id);
      if (editor === e) {
        e.version = r.task.version;
        e.needsRead = false;
        e.error =
          "Version relue. Ton édition est conservée ; vérifie-la avant d’enregistrer.";
        renderAutomations();
      }
    } catch (x) {
      e.error = x instanceof Error ? x.message : "Lecture indisponible.";
      renderAutomations();
    }
    return;
  }
  if (
    action === "automation-save" &&
    editor &&
    !editor.busy &&
    !editor.needsRead
  ) {
    const e = editor;
    capture();
    const form = document.querySelector<HTMLFormElement>("#automation-form");
    if (!form?.reportValidity()) return;
    e.busy = true;
    e.error = "";
    renderAutomations();
    try {
      await request<Task>("/automations/" + e.id, "PUT", {
        expectedVersion: e.version,
        definition: e.draft,
      }).catch(async (x) => {
        const actual = await request<{ task: Task }>(
          "/automations/" + e.id,
        ).catch(() => null);
        if (actual && canonical(draftOf(actual.task)) === canonical(e.draft))
          return actual.task;
        throw x;
      });
      if (editor === e && e.owner === account()) {
        closeAutomations();
        notify("Tâche enregistrée.");
        await prepareAutomations(render, true);
      }
    } catch (x) {
      if (editor === e) {
        e.error = x instanceof Error ? x.message : "Enregistrement à vérifier.";
        e.needsRead = e.version > 0;
      }
    } finally {
      if (editor === e) {
        e.busy = false;
        renderAutomations();
      }
    }
    return;
  }
  const h = history;
  if (!h || h.busy) return;
  if (action === "automation-edit") {
    editor = {
      id: h.id,
      version: h.task.version,
      draft: draftOf(h.task),
      owner: h.owner,
      location: h.location,
      busy: false,
      error: "",
      picking: false,
      confirmArchive: false,
      needsRead: false,
    };
    renderAutomations();
    return;
  }
  if (action === "automation-history-refresh") {
    await loadHistory(h.id);
    return;
  }
  if (
    ![
      "automation-run",
      "automation-toggle",
      "automation-archive",
      "automation-seen",
      "automation-seen-all",
      "automation-cancel",
    ].includes(action)
  )
    return;
  if (action === "automation-archive" && !h.task.archived) {
    h.confirming = true;
    renderAutomations();
    return;
  }
  await mutate(h, action, target, render);
}
async function mutate(
  h: NonNullable<typeof history>,
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  h.busy = true;
  h.error = "";
  renderAutomations();
  try {
    if (action === "automation-run")
      await request("/automations/" + h.id + "/run", "POST", {}, h.runKey);
    else if (action === "automation-cancel")
      await request("/missions/" + target.dataset.id + "/cancel", "POST", {});
    else if (action === "automation-seen-all")
      await request("/automations/" + h.id + "/seen", "POST", {});
    else if (action === "automation-seen")
      await request(
        "/automation-runs/" + target.dataset.id + "/seen",
        "POST",
        {},
      );
    else {
      const definition = draftOf(h.task);
      if (action === "automation-toggle")
        definition.active = !definition.active;
      else {
        definition.archived = !definition.archived;
        if (definition.archived) definition.active = false;
      }
      await request("/automations/" + h.id, "PUT", {
        expectedVersion: h.task.version,
        definition,
      }).catch(async (e) => {
        const r = await request<{ task: Task }>("/automations/" + h.id);
        if (canonical(draftOf(r.task)) === canonical(definition)) return r;
        throw e;
      });
    }
    if (history === h && h.owner === account()) {
      await loadHistory(h.id);
      await prepareAutomations(render, true);
    }
  } catch (e) {
    if (history === h) {
      h.error = e instanceof Error ? e.message : "Opération à vérifier.";
      h.busy = false;
      renderAutomations();
    }
  }
}
export async function confirmAutomationArchive(render: () => void) {
  if (history && !history.busy)
    await mutate(history, "automation-confirm-archive", document.body, render);
}
