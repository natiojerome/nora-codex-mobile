import { pageRefresh } from "./page-toolbar.js";
import { agentCard } from "./agent-profile-view.js";
import { assistantAvatar, assistantName } from "./assistant.js";
import { characters } from "./avatars.js";
import { icon } from "./design-kit.js";
import { openTeamModel } from "./team-model.js";
import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { route } from "./router.js";
import { esc, notify } from "./ui.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { teamEditorHtml } from "./team-editor.js";
import {
  blankGuide,
  memberDraft,
  payload,
  selected,
  exportAgent,
  type TeamMember,
  type TeamSettings,
  type Editor,
  type Tab,
  type Operation,
} from "./team-profile.js";
export type { TeamMember } from "./team-profile.js";
let settings: TeamSettings | null = null,
  owner = "",
  loading = false,
  error = "",
  generation = 0,
  search = "",
  availability = "all";
let editor: Editor | null = null;
const pending = new Set<string>();
const profile = () => state.account?.account?.id ?? "";
const pendingKey = () => "nora-team-pending:" + profile();
function savedPending(): Operation | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(pendingKey()) ?? "null");
    if (
      !p ||
      typeof p.id !== "string" ||
      !/^[a-f0-9-]{36}$/i.test(p.id) ||
      !/^[a-z][a-z0-9-]{0,40}$/.test(p.operation?.agentId ?? "") ||
      !["create", "update", "delete", "restore"].includes(p.operation?.type) ||
      !Number.isSafeInteger(p.operation.expectedVersion) ||
      p.operation.expectedVersion < 0
    )
      return null;
    const value = p.operation.value;
    if (
      ["create", "update"].includes(p.operation.type) &&
      (!value ||
        typeof value.personality !== "string" ||
        typeof value.enabled !== "boolean" ||
        (value.executionPolicy !== undefined &&
          !["inherit", "read-only", "workspace-write", "yolo"].includes(
            value.executionPolicy,
          )) ||
        !Array.isArray(value.skills) ||
        value.skills.some((s: unknown) => typeof s !== "string"))
    )
      return null;
    if (value?.definition) {
      const d = value.definition;
      if (
        typeof d.name !== "string" ||
        typeof d.role !== "string" ||
        !characters.some(([id]) => id === d.avatar) ||
        !d.guide ||
        Object.keys(blankGuide()).some((k) => typeof d.guide[k] !== "string")
      )
        return null;
    }
    return p;
  } catch {
    return null;
  }
}
function savePending(op: Operation | null) {
  try {
    if (op) sessionStorage.setItem(pendingKey(), JSON.stringify(op));
    else sessionStorage.removeItem(pendingKey());
  } catch {}
}
export function closeDevTeam() {
  editor = null;
  if (overlayKind() === "dev-team") closeOverlay();
}
export function resetDevTeam() {
  generation++;
  settings = null;
  owner = "";
  loading = false;
  error = "";
  search = "";
  availability = "all";
  closeDevTeam();
}
export function teamMember(id: string) {
  return owner === profile()
    ? settings?.agents.find((m) => m.id === id)
    : undefined;
}
const canManage = () => settings?.management === true;
export function teamGalleryStatus() {
  return loading
    ? '<p role="status">Chargement de l’équipe…</p>'
    : error
      ? '<p role="alert" class="account-error">' +
        esc(error) +
        '</p><button class="button soft" data-action="team-refresh">Réessayer</button>'
      : '<div class="team-summary"><span>' +
        String((settings?.agents.length ?? 0) + 1) +
        ' agents</span><button class="iconbutton paper" data-action="usage-open" aria-label="Quotas et limites">' +
        icon("activity", 18) +
        "</button></div>";
}
function rows() {
  const agents = (settings?.agents ?? [])
    .filter(
      (m) =>
        availability === "all" ||
        (availability === "enabled" ? m.enabled : !m.enabled),
    )
    .filter((m) =>
      (m.name + " " + m.role + " " + (m.guide?.mission ?? ""))
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase()),
    );
  const primary =
    availability !== "disabled" &&
    (assistantName() + " coordination")
      .toLowerCase()
      .includes(search.toLowerCase())
      ? agentCard(
          {
            name: assistantName(),
            role: "Coordination",
            portrait: "assistant:" + assistantAvatar(),
            principal: true,
            enabled: true,
          },
          "principal",
          "agent-primary-open",
        )
      : "";
  return (
    primary +
      agents
        .map((m) =>
          agentCard(
            {
              name: m.name,
              role: m.role,
              portrait: m.avatar ?? m.id,
              enabled: m.enabled,
            },
            m.id,
            "team-open",
          ),
        )
        .join("") ||
    (!loading && !error
      ? '<p class="hint">Aucun profil correspondant.</p>'
      : "")
  );
}

export function teamGallery() {
  return (
    pageRefresh("team-refresh", "Actualiser les agents", loading) +
    '<div id="team-toolbar"><label class="field"><span class="sr-only">Rechercher un agent</span><input id="team-search" type="search" placeholder="Rechercher un agent…" value="' +
    esc(search) +
    '"></label><label class="field team-filter"><span class="sr-only">Disponibilité</span><select id="team-filter"><option value="all" ' +
    (availability === "all" ? "selected" : "") +
    '>Tous</option><option value="enabled" ' +
    (availability === "enabled" ? "selected" : "") +
    '>Disponibles</option><option value="disabled" ' +
    (availability === "disabled" ? "selected" : "") +
    ">Désactivés</option></select></label></div>" +
    teamGalleryStatus() +
    (savedPending()
      ? '<button class="button soft" data-action="team-pending">Une modification reste à vérifier</button>'
      : "") +
    '<div class="character-grid" id="team-results">' +
    rows() +
    '</div><div class="team-gallery-actions">' +
    ((settings?.archived?.length ?? 0)
      ? '<button class="button soft" data-action="team-archived">Profils supprimés (' +
        settings!.archived!.length +
        ")</button>"
      : "") +
    "</div>" +
    (canManage()
      ? '<button class="creation-fab" data-action="team-new" aria-label="Ajouter un agent">' +
        icon("plus", 24) +
        "</button>"
      : "")
  );
}
export function filterDevTeam(value: string) {
  search = value;
  const el = document.getElementById("team-results");
  if (el) el.innerHTML = rows();
}
export function setTeamFilter(value: string) {
  availability = ["all", "enabled", "disabled"].includes(value) ? value : "all";
  filterDevTeam(search);
}

async function load(render: () => void) {
  const ticket = ++generation,
    current = profile();
  owner = current;
  loading = true;
  error = "";
  render();
  try {
    const v = await request<TeamSettings>("/team");
    if (ticket === generation && current === profile()) settings = v;
  } catch (e) {
    if (ticket === generation && current === profile()) {
      error = e instanceof Error ? e.message : "L’équipe n’est pas disponible.";
    }
  } finally {
    if (ticket === generation && current === profile()) {
      loading = false;
      render();
    }
  }
}
export async function prepareDevTeam(render: () => void) {
  if (!state.authenticated) {
    resetDevTeam();
    return;
  }
  if (route().id !== "S150") {
    closeDevTeam();
    return;
  }
  if (owner !== profile()) resetDevTeam();
  await load(render);
}
function capture(e: Editor) {
  const f = document.querySelector<HTMLFormElement>("#team-profile-form");
  if (!f || e.view || f.dataset.agent !== e.id || e.busy || e.pending) return;
  const data = new FormData(f);
  if (data.has("enabled") || f.querySelector('[name="enabled"]'))
    e.draft.enabled = data.has("enabled");
  for (const k of ["name", "role", "personality", "avatar"] as const)
    if (data.has(k)) e.draft[k] = String(data.get(k));
  for (const k of Object.keys(e.draft.guide) as (keyof typeof e.draft.guide)[])
    if (data.has("guide-" + k))
      e.draft.guide[k] = String(data.get("guide-" + k));
  if (data.has("executionPolicy"))
    e.draft.executionPolicy = String(
      data.get("executionPolicy"),
    ) as typeof e.draft.executionPolicy;
  if (f.querySelector('[name="team-tool-service"]'))
    e.draft.toolServices = data.getAll("team-tool-service").map(String);
  if (f.querySelector('[name="team-skill"]'))
    e.draft.skills = data.getAll("team-skill").map(String);
}
export function renderDevTeam() {
  const e = editor;
  if (!e || e.picking) return;
  if (!state.authenticated || profile() !== e.owner || route().id !== "S150") {
    closeDevTeam();
    return;
  }
  capture(e);
  const skills = settings?.availableSkills ?? [
    ...new Map(
      (settings?.agents ?? []).flatMap((m) => m.skills).map((s) => [s.name, s]),
    ).values(),
  ];
  const html = teamEditorHtml(
    e,
    e.legacy ? (teamMember(e.id)?.skills ?? []) : skills,
  );
  showOverlay(
    "dev-team",
    e.intent === "create" ? "Nouvel agent" : e.draft.name,
    html.body,
    { footer: html.footer },
  );
}
function open(m: TeamMember, intent: Editor["intent"] = "update") {
  editor = {
    id: m.id,
    owner: profile(),
    version: settings?.version ?? 0,
    draft: memberDraft(m),
    busy: false,
    error: "",
    needsRead: false,
    latest: null,
    tab: m.guide ? "profile" : "style",
    view: canManage() && intent === "update",
    intent,
    legacy: !canManage(),
    pending: null,
  };
  renderDevTeam();
}
function same(m: TeamMember, e: Editor) {
  return (
    JSON.stringify(m.toolServices ?? []) ===
      JSON.stringify(e.draft.toolServices) &&
    JSON.stringify(m.routing ?? { mode: "inherit" }) ===
      JSON.stringify(e.draft.routing) &&
    m.enabled === e.draft.enabled &&
    m.personality === e.draft.personality &&
    JSON.stringify([...selected(m)].sort()) ===
      JSON.stringify([...e.draft.skills].sort())
  );
}
function complete(e: Editor, value: TeamSettings, render: () => void) {
  if (e.owner !== profile()) return;
  if (e.pending && savedPending()?.id === e.pending.id) savePending(null);
  if (editor !== e) return;
  settings = value;
  e.pending = null;
  if (editor === e) {
    if (!e.legacy && e.intent === "update") {
      const updated = value.agents.find((m) => m.id === e.id);
      if (updated) e.draft = memberDraft(updated);
      e.view = true;
      e.busy = false;
      e.needsRead = false;
      e.latest = null;
      e.error = "";
      render();
      renderDevTeam();
    } else {
      closeDevTeam();
      render();
    }
    notify(
      e.intent === "delete"
        ? "Profil retiré de l’équipe."
        : e.intent === "restore"
          ? "Profil restauré."
          : "Profil de " + e.draft.name + " enregistré.",
    );
  }
}
async function commit(e: Editor, render: () => void) {
  e.busy = true;
  e.error = "";
  renderDevTeam();
  pending.add(e.owner + ":" + e.id);
  try {
    if (e.legacy) {
      try {
        await request("/team/" + e.id, "PATCH", {
          expectedVersion: e.version,
          ...payload(e),
        });
      } catch (err) {
        if (err instanceof ApiError && err.status < 500) throw err;
        const actual = await request<TeamSettings>("/team").catch(() => null);
        if (!actual?.agents.some((m) => m.id === e.id && same(m, e))) throw err;
      }
      complete(e, await request<TeamSettings>("/team"), render);
      return;
    }
    if (!e.pending) {
      e.pending = {
        id: crypto.randomUUID(),
        operation: {
          type: e.intent,
          agentId: e.id,
          expectedVersion: e.version,
          ...(["create", "update"].includes(e.intent)
            ? { value: payload(e) }
            : {}),
        },
      };
      savePending(e.pending);
    }
    let actual: TeamSettings;
    try {
      actual = await request<TeamSettings>(
        "/team/operations",
        "POST",
        e.pending,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status < 500) {
        e.pending = null;
        savePending(null);
        throw err;
      }
      const receipt = await request<{ applied: boolean }>(
        "/team/operations/" + e.pending.id,
      ).catch(() => null);
      if (!receipt?.applied) throw err;
      actual = await request<TeamSettings>("/team");
    }
    complete(e, actual, render);
  } catch (err) {
    if (editor === e && e.owner === profile()) {
      e.needsRead =
        !e.pending &&
        !(err instanceof ApiError && err.status < 500 && err.status !== 409);
      e.error =
        err instanceof ApiError && err.status < 500 && err.status !== 409
          ? err.message
          : e.pending
            ? "L’issue de cette opération reste à vérifier. Son identifiant est conservé."
            : err instanceof ApiError && err.status === 409
              ? "Ce profil a changé. Ton édition est conservée ; relis la version actuelle."
              : "L’enregistrement reste à vérifier. Ton édition est conservée ; relis la version actuelle.";
    }
  } finally {
    pending.delete(e.owner + ":" + e.id);
    if (editor === e) {
      e.busy = false;
      renderDevTeam();
    }
  }
}
export async function devTeamAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "team-refresh") {
    if (loading) return;
    await load(render);
    return;
  }
  if ((action === "team-open" || action === "team-new") && savedPending()) {
    notify(
      "Vérifie d’abord la modification précédente, avec le bouton prévu dans l’équipe.",
    );
    return;
  }
  if (action === "team-open") {
    const m = teamMember(target.dataset.agent ?? "");
    if (!m || !settings) return;
    if (pending.has(profile() + ":" + m.id)) {
      notify("L’enregistrement de ce profil est encore en cours.");
      return;
    }
    open(m);
    return;
  }
  if (action === "team-new") {
    if (!canManage()) return;
    open(
      {
        id: "a-" + crypto.randomUUID(),
        name: "",
        role: "",
        avatar: target.dataset.avatar ?? "alma",
        guide: blankGuide(),
        personality: "Précis, factuel et attentif au périmètre confié.",
        enabled: true,
        skills: [],
        toolServices: [],
        selectedSkills: [],
        routing: { mode: "inherit" },
      },
      "create",
    );
    return;
  }
  if (action === "team-archived") {
    showOverlay(
      "dev-team",
      "Profils supprimés",
      (settings?.archived ?? [])
        .map(
          (m) =>
            '<button class="route-row" data-action="team-restore" data-agent="' +
            esc(m.id) +
            '"><span><strong>' +
            esc(m.name) +
            "</strong><small>" +
            esc(m.role) +
            "</small></span><span>Restaurer</span></button>",
        )
        .join(""),
    );
    return;
  }
  if (action === "team-restore") {
    const m = settings?.archived?.find((m) => m.id === target.dataset.agent);
    if (m) open(m, "restore");
    return;
  }
  if (action === "team-pending") {
    const p = savedPending();
    if (!p) return;
    const v = p.operation.value as ReturnType<typeof payload> | undefined;
    const m = teamMember(p.operation.agentId) ??
      settings?.archived?.find((m) => m.id === p.operation.agentId) ?? {
        id: p.operation.agentId,
        name: v?.definition?.name ?? "Agent",
        role: v?.definition?.role ?? "",
        avatar: v?.definition?.avatar ?? "alma",
        guide: (v?.definition?.guide ?? blankGuide()) as ReturnType<
          typeof blankGuide
        >,
        personality: v?.personality ?? "",
        enabled: v?.enabled ?? true,
        skills: [],
        toolServices: [],
        selectedSkills: v?.skills ?? [],
        routing: v?.routing ?? { mode: "inherit" },
      };
    open(m, p.operation.type);
    if (v) {
      editor!.draft = {
        ...editor!.draft,
        enabled: v.enabled,
        personality: v.personality,
        skills: v.skills,
        routing: v.routing,
        executionPolicy: (v.executionPolicy ?? "inherit") as
          import("./execution.js").ExecutionPolicy | "inherit",
        ...(v.definition
          ? {
              name: v.definition.name,
              role: v.definition.role,
              avatar: v.definition.avatar,
              guide: v.definition.guide as ReturnType<typeof blankGuide>,
            }
          : {}),
      };
    }
    editor!.view = false;
    editor!.pending = p;
    renderDevTeam();
    return;
  }
  const e = editor;
  if (!e || e.busy || e.owner !== profile()) return;
  capture(e);
  if (action === "team-reconcile") {
    if (!e.pending) return;
    e.busy = true;
    renderDevTeam();
    try {
      const r = await request<{ applied: boolean }>(
        "/team/operations/" + e.pending.id,
      );
      if (r.applied) complete(e, await request<TeamSettings>("/team"), render);
      else
        e.error =
          "Aucun reçu trouvé. Tu peux réessayer la même opération sans créer de doublon.";
    } catch (err) {
      e.error = err instanceof Error ? err.message : "Relecture indisponible.";
    } finally {
      e.busy = false;
      if (editor === e) renderDevTeam();
    }
    return;
  }
  if (action === "team-retry") {
    if (e.pending) await commit(e, render);
    return;
  }
  if (e.pending) return;
  if (action === "team-tab") {
    e.view = false;
    e.tab = target.dataset.tab as Tab;
    renderDevTeam();
    return;
  }
  if (action === "team-edit") {
    e.view = false;
    e.tab = "profile";
    renderDevTeam();
    return;
  }
  if (action === "team-profile-view") {
    const saved = teamMember(e.id);
    if (saved) e.draft = memberDraft(saved);
    e.view = true;
    renderDevTeam();
    return;
  }
  if (action === "team-route") {
    e.picking = true;
    await openTeamModel(e.draft.routing, (value) => {
      if (editor === e) {
        e.picking = false;
        if (value) e.draft.routing = value;
        renderDevTeam();
      }
    });
    return;
  }
  if (action === "team-export") {
    const url = URL.createObjectURL(
      new Blob([exportAgent(e.draft)], { type: "text/markdown;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "AGENTS.md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  if (action === "team-delete") {
    e.intent = "delete";
    renderDevTeam();
    return;
  }
  if (action === "team-confirm-draft") {
    e.latest = null;
    e.needsRead = false;
    e.error = "";
    renderDevTeam();
    return;
  }
  if (action === "team-reread") {
    e.busy = true;
    renderDevTeam();
    try {
      const value = await request<TeamSettings>("/team");
      if (editor === e && e.owner === profile()) {
        settings = value;
        e.latest =
          [...value.agents, ...(value.archived ?? [])].find(
            (m) => m.id === e.id,
          ) ?? null;
        if (e.intent === "create" && !e.latest) {
          e.needsRead = false;
          e.error = "Équipe actualisée. Ton brouillon est conservé.";
        }
        e.version = value.version;
        if (
          (e.intent === "delete" && e.latest?.deleted) ||
          (e.intent === "restore" && e.latest && !e.latest.deleted)
        ) {
          complete(e, value, render);
          return;
        }
        if (!(e.intent === "create" && !e.latest))
          e.error = e.latest
            ? "Compare la version actuelle avec ton édition avant de la conserver."
            : "Ce profil n’est plus disponible.";
      }
    } catch (err) {
      if (editor === e)
        e.error = err instanceof Error ? err.message : "Relecture impossible.";
    } finally {
      if (editor === e) {
        e.busy = false;
        renderDevTeam();
      }
    }
    return;
  }
  if ((action !== "team-save" && action !== "team-commit") || e.needsRead)
    return;
  if (e.intent === "create") {
    e.draft.guide.mission ||= e.draft.role.trim();
    e.draft.guide.activation ||=
      "Quand la coordinatrice confie un objectif relevant de ce rôle.";
    e.draft.guide.deliverables ||=
      "Un résultat vérifiable, ses preuves et les limites rencontrées.";
    e.draft.guide.validation ||=
      "Respecter l’objectif, le périmètre et les critères de la demande.";
  }
  if (["create", "update"].includes(e.intent)) {
    if (!e.draft.personality.trim()) {
      e.tab = "style";
      e.error = "Ajoute une personnalité.";
      renderDevTeam();
      return;
    }
    if (!e.legacy) {
      if (!e.draft.name.trim() || !e.draft.role.trim()) {
        e.tab = "profile";
        e.error = "Ajoute un prénom et un rôle.";
        renderDevTeam();
        return;
      }
      if (
        ["mission", "activation", "deliverables", "validation"].some(
          (k) => !e.draft.guide[k as keyof typeof e.draft.guide].trim(),
        )
      ) {
        e.tab = "mission";
        e.error =
          "Complète la mission, les cas d’intervention, le livrable et les critères de réussite.";
        renderDevTeam();
        return;
      }
    }
  }
  await commit(e, render);
}
