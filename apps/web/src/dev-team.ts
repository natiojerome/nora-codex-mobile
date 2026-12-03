import { assistantName } from "./assistant.js";
import { openTeamModel, type Routing } from "./team-model.js";
import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { route } from "./router.js";
import { esc, notify } from "./ui.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
export interface TeamMember {
  id: string;
  name: string;
  role: string;
  personality: string;
  enabled: boolean;
  skills: { name: string; description: string; instructions: string }[];
  selectedSkills?: string[];
  routing?: Routing;
}
interface TeamSettings {
  version: number;
  agents: TeamMember[];
}
interface Draft {
  routing: Routing;
  enabled: boolean;
  personality: string;
  skills: string[];
}
interface Editor {
  id: string;
  owner: string;
  version: number;
  draft: Draft;
  busy: boolean;
  error: string;
  needsRead: boolean;
  latest: TeamMember | null;
  picking?: boolean;
}
let settings: TeamSettings | null = null,
  owner = "",
  loading = false,
  error = "",
  generation = 0;
let editor: Editor | null = null;
const pending = new Set<string>();
const profile = () => state.account?.account?.id ?? "";
const selected = (m: TeamMember) =>
  m.selectedSkills ?? m.skills.map((s) => s.name);
const draft = (m: TeamMember): Draft => ({
  enabled: m.enabled,
  personality: m.personality,
  skills: [...selected(m)],
  routing: m.routing ?? { mode: "inherit" },
});
const same = (m: TeamMember, d: Draft) =>
  JSON.stringify(m.routing ?? { mode: "inherit" }) ===
    JSON.stringify(d.routing) &&
  m.enabled === d.enabled &&
  m.personality === d.personality &&
  JSON.stringify([...selected(m)].sort()) ===
    JSON.stringify([...d.skills].sort());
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
  closeDevTeam();
}
export function teamMember(id: string) {
  return owner === profile()
    ? settings?.agents.find((m) => m.id === id)
    : undefined;
}
export function teamGalleryStatus() {
  if (loading) return '<p role="status">Chargement de l’équipe…</p>';
  if (error)
    return (
      '<p role="alert" class="account-error">' +
      esc(error) +
      '</p><button class="button soft" data-action="team-refresh">Réessayer</button>'
    );
  return '<button class="button soft" data-action="usage-open">Quotas et limites</button>';
}
async function load(render: () => void) {
  const ticket = ++generation,
    current = profile();
  owner = current;
  loading = true;
  error = "";
  render();
  try {
    const value = await request<TeamSettings>("/team");
    if (ticket === generation && current === profile()) settings = value;
  } catch (e) {
    if (ticket === generation && current === profile()) {
      settings = null;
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
function capture(d: Editor) {
  const form = document.querySelector<HTMLFormElement>("#team-profile-form");
  if (!form || form.dataset.agent !== d.id || d.busy) return;
  d.draft = {
    routing: d.draft.routing,
    personality: form.querySelector<HTMLTextAreaElement>(
      '[name="personality"]',
    )!.value,
    enabled: form.querySelector<HTMLInputElement>('[name="enabled"]')!.checked,
    skills: Array.from(
      form.querySelectorAll<HTMLInputElement>('[name="team-skill"]:checked'),
    ).map((el) => el.value),
  };
}
export function renderDevTeam() {
  const d = editor;
  if (!d || d.picking) return;
  if (!state.authenticated || profile() !== d.owner || route().id !== "S150") {
    closeDevTeam();
    return;
  }
  capture(d);
  const m = teamMember(d.id);
  if (!m) {
    closeDevTeam();
    return;
  }
  const disabled = d.busy ? "disabled" : "";
  showOverlay(
    "dev-team",
    m.name + " · " + m.role,
    '<p class="overlay-caption">Spécialiste de ' +
      esc(assistantName()) +
      " · permissions héritées de la demande.</p>" +
      (d.error
        ? '<p role="alert" class="account-error">' + esc(d.error) + "</p>"
        : "") +
      (d.latest
        ? '<details class="team-latest"><summary>Version actuelle du profil</summary><p class="preserve-lines">' +
          esc(d.latest.personality) +
          "</p><p>" +
          esc(
            d.latest.enabled
              ? "Disponible pour " + assistantName()
              : "Désactivé",
          ) +
          " · " +
          esc(selected(d.latest).join(", ")) +
          "</p></details>"
        : "") +
      `<section class="card"><strong>Modèle</strong><p>${esc(d.draft.routing.mode === "inherit" ? "Hérite de la conversation" : d.draft.routing.mode === "free" ? "Gratuit strict · OpenRouter" : d.draft.routing.engine.provider + " · " + d.draft.routing.engine.model)}</p><button class="button soft" data-action="team-route">Choisir le modèle</button></section>` +
      '<form id="team-profile-form" class="team-profile-form" data-agent="' +
      esc(d.id) +
      '">' +
      '<label class="team-switch"><span><strong>Disponible pour ' +
      esc(assistantName()) +
      '</strong><small>Les demandes déjà confiées gardent leur profil.</small></span><input type="checkbox" name="enabled" ' +
      (d.draft.enabled ? "checked" : "") +
      " " +
      disabled +
      "></label>" +
      '<label>Personnalité<textarea name="personality" rows="5" maxlength="5000" ' +
      disabled +
      ">" +
      esc(d.draft.personality) +
      "</textarea></label>" +
      '<fieldset class="team-skills"><legend>Skills</legend>' +
      m.skills
        .map(
          (s) =>
            '<section class="team-skill"><label class="team-switch"><span><strong>' +
            esc(s.name) +
            "</strong><small>" +
            esc(s.description) +
            '</small></span><input name="team-skill" type="checkbox" value="' +
            esc(s.name) +
            '" ' +
            (d.draft.skills.includes(s.name) ? "checked" : "") +
            " " +
            disabled +
            '></label><details><summary>Lire le skill</summary><pre class="team-skill-content">' +
            esc(s.instructions) +
            "</pre></details></section>",
        )
        .join("") +
      "</fieldset></form>",
    {
      footer: d.needsRead
        ? d.latest
          ? '<button class="button primary" data-action="team-confirm-draft" ' +
            disabled +
            ">Conserver mon édition</button>"
          : '<button class="button soft" data-action="team-reread" ' +
            disabled +
            ">Relire la version actuelle</button>"
        : '<button type="button" class="button primary" data-action="team-save" ' +
          disabled +
          " " +
          (d.busy ? 'aria-busy="true"' : "") +
          ">" +
          (d.busy ? "Enregistrement…" : "Enregistrer") +
          "</button>",
    },
  );
}
export async function devTeamAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "team-refresh") {
    await load(render);
    return;
  }
  if (action === "team-open") {
    const m = teamMember(target.dataset.agent ?? "");
    if (!m || !settings) return;
    if (pending.has(profile() + ":" + m.id)) {
      notify("L’enregistrement de ce profil est encore en cours.");
      return;
    }
    editor = {
      id: m.id,
      owner: profile(),
      version: settings.version,
      draft: draft(m),
      busy: false,
      error: "",
      needsRead: false,
      latest: null,
    };
    renderDevTeam();
    return;
  }
  const d = editor;
  if (!d || d.busy || d.owner !== profile()) return;
  capture(d);
  if (action === "team-route") {
    d.picking = true;
    await openTeamModel(d.draft.routing, (value) => {
      if (editor === d) {
        d.picking = false;
        if (value) d.draft.routing = value;
        renderDevTeam();
      }
    });
    return;
  }
  if (action === "team-confirm-draft") {
    d.latest = null;
    d.needsRead = false;
    d.error = "";
    renderDevTeam();
    return;
  }
  if (action === "team-reread") {
    d.busy = true;
    renderDevTeam();
    try {
      const value = await request<TeamSettings>("/team");
      if (editor === d && d.owner === profile()) {
        settings = value;
        d.latest = value.agents.find((m) => m.id === d.id) ?? null;
        d.version = value.version;
        d.error = d.latest
          ? "Compare la version actuelle avec ton édition avant de la conserver."
          : "Ce profil n’est plus disponible.";
      }
    } catch (e) {
      if (editor === d)
        d.error = e instanceof Error ? e.message : "Relecture impossible.";
    } finally {
      if (editor === d) {
        d.busy = false;
        renderDevTeam();
      }
    }
    return;
  }
  if (action !== "team-save" || d.needsRead) return;
  if (!d.draft.personality.trim()) {
    d.error = "Ajoute une personnalité avant d’enregistrer.";
    renderDevTeam();
    return;
  }
  d.busy = true;
  d.error = "";
  pending.add(d.owner + ":" + d.id);
  renderDevTeam();
  try {
    let value: TeamSettings;
    try {
      await request("/team/" + d.id, "PATCH", {
        expectedVersion: d.version,
        ...d.draft,
      });
      value = await request<TeamSettings>("/team");
    } catch (e) {
      if (e instanceof ApiError && e.status < 500) throw e;
      const actual = await request<TeamSettings>("/team").catch(() => null);
      if (!actual?.agents.some((m) => m.id === d.id && same(m, d.draft)))
        throw e;
      value = actual;
    }
    if (d.owner === profile()) settings = value;
    if (editor === d && d.owner === profile()) {
      closeDevTeam();
      render();
      notify(
        "Profil de " +
          (settings?.agents.find((m) => m.id === d.id)?.name ?? "l’agent") +
          " enregistré.",
      );
    }
  } catch (e) {
    if (editor === d && d.owner === profile()) {
      d.needsRead = true;
      d.error =
        e instanceof ApiError && e.status === 409
          ? "Ce profil a changé. Ton édition est conservée ; relis la version actuelle."
          : "L’enregistrement reste à vérifier. Ton édition est conservée ; relis la version actuelle.";
    }
  } finally {
    pending.delete(d.owner + ":" + d.id);
    if (editor === d) {
      d.busy = false;
      renderDevTeam();
    }
  }
}
