import { instructionDocument } from "./instruction-document.js";
import { state } from "./state.js";
import { route, href } from "./router.js";
import { assistantName, assistantAvatar } from "./assistant.js";
import { assistantFields } from "./assistant-settings.js";
import {
  preferences,
  refreshStore,
  savePreferences,
  pendingProfileChanges,
} from "./store.js";
import { request } from "./api.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { agentProfileHero, agentSection } from "./agent-profile-view.js";
import { openModels } from "./models.js";
import { loadExecution, openExecution, executionSummary } from "./execution.js";
import {
  personaInstructions,
  type Settings as PersonaSettings,
  openAgentPersona,
} from "./personas.js";
import { esc, notify } from "./ui.js";
type Child = "model" | "execution" | "persona";
interface Editor {
  owner: string;
  edit: boolean;
  busy: boolean;
  error: string;
  name: string;
  portrait: string;
  child?: Child | undefined;
  persona: string;
  personaInstructions?: string | undefined;
}
let editor: Editor | null = null;
const owner = () => state.account?.account?.id;
const current = (e: Editor) =>
  editor === e &&
  e.owner === owner() &&
  state.authenticated &&
  route().id === "S150";
export function primaryAgentChild() {
  return editor?.child;
}
export function closePrimaryAgent(clearRoute = true) {
  const e = editor;
  editor = null;
  if (e && (overlayKind() === "agent-primary" || e.child)) closeOverlay();
  if (clearRoute && route().id === "S150" && route().agent === "principal")
    history.replaceState(history.state, "", href("S150", { session: "" }));
}
export function resumePrimaryAgent() {
  const e = editor;
  if (!e || !current(e) || !e.child) return false;
  const child = e.child;
  e.child = undefined;
  e.edit = false;
  if (child === "persona")
    void request<PersonaSettings>("/personas")
      .then((value) => {
        if (current(e)) {
          e.persona = value.effective.name;
          e.personaInstructions = personaInstructions(value);
          renderPrimaryAgent();
        }
      })
      .catch(() => {
        if (current(e)) {
          e.personaInstructions = undefined;
          e.error = "La personnalité n’a pas pu être relue.";
          renderPrimaryAgent();
        }
      });

  renderPrimaryAgent();
  return true;
}
export async function openPrimaryAgent(render: () => void) {
  closePrimaryAgent(false);
  const p = preferences(),
    e: Editor = {
      owner: owner() ?? "",
      edit: false,
      busy: true,
      error: "",
      name: p.assistantName,
      portrait: p.assistantAvatar,
      persona: "À vérifier",
    };
  editor = e;
  renderPrimaryAgent();
  const results = await Promise.allSettled([
    refreshStore(),
    loadExecution(true),
    request<PersonaSettings>("/personas"),
  ]);
  if (!current(e)) return;
  e.name = preferences().assistantName;
  e.portrait = preferences().assistantAvatar;
  const persona = results[2];
  e.persona =
    persona.status === "fulfilled"
      ? persona.value.effective.name
      : "À vérifier";
  e.personaInstructions =
    persona.status === "fulfilled"
      ? personaInstructions(persona.value)
      : undefined;
  e.error = results.some((r) => r.status === "rejected")
    ? "Certains réglages n’ont pas pu être relus. Tu peux réessayer leur ouverture."
    : "";
  e.busy = false;
  render();
  renderPrimaryAgent();
}
export function renderPrimaryAgent() {
  const e = editor;
  if (!e) return;
  if (!current(e)) {
    closePrimaryAgent();
    return;
  }
  if (e.child) return;
  if (e.edit) {
    const form = document.querySelector<HTMLFormElement>("#primary-agent-form");
    if (form && !e.busy) {
      const data = new FormData(form);
      e.name = String(data.get("assistantName") ?? e.name);
      e.portrait = String(data.get("assistantAvatar") ?? e.portrait);
    }
  }
  const body = e.edit
    ? `<form id="primary-agent-form" ${e.busy ? 'inert aria-busy="true"' : ""}>${assistantFields(e.name, e.portrait, true)}<p class="hint">Principal · Coordination. Cet agent reste disponible et ne peut pas être supprimé.</p>${e.error ? `<p role="alert">${esc(e.error)}</p>` : ""}<button class="button primary" ${e.busy ? "disabled" : ""}>${e.busy ? "Enregistrement…" : "Enregistrer"}</button></form>`
    : agentProfileHero(
        {
          name: assistantName(),
          role: "Coordination",
          portrait: "assistant:" + assistantAvatar(),
          principal: true,
          enabled: true,
          mission:
            "Ton agent principal. Il coordonne l’équipe et reste ton interlocuteur.",
        },
        "agent-primary-edit",
        e.busy,
      ) +
      (e.busy ? '<p role="status">Lecture du profil…</p>' : "") +
      (e.error
        ? `<p role="alert" class="account-error">${esc(e.error)}</p>`
        : "") +
      `<div class="agent-profile-sections">${agentSection("agent-primary-persona", "Personnalité", "persona", e.persona, "", e.busy)}<details class="agent-profile-capabilities"><summary>Outils et skills</summary><p class="hint">Accès du profil, configurés dans leurs écrans dédiés.</p><a class="route-row" href="${href("S156", { session: "" })}">Outils accessibles</a><a class="route-row" href="${href("S151", { session: "" })}">Skills</a><a class="route-row" href="${href("S061", { session: "" })}">MCP</a></details>${agentSection("agent-primary-model", "Modèle par défaut", "cpu", state.engine?.profile?.model ?? "À choisir", "", e.busy)}${agentSection("agent-primary-execution", "Mode par défaut", "shield", executionSummary(), "", e.busy)}</div>${e.personaInstructions !== undefined ? `<details class="agent-instructions"><summary>Lire la personnalité complète</summary>${instructionDocument(e.personaInstructions)}</details>` : ""}<p class="hint">Chaque conversation peut garder son propre modèle, son mode et sa personnalité.</p>`;
  showOverlay("agent-primary", assistantName(), body, {
    footer: e.edit
      ? ""
      : `<button class="button primary" data-action="agent-primary-edit" ${e.busy ? "disabled" : ""}>Modifier le profil</button>`,
  });
}
export async function primaryAgentAction(action: string, render: () => void) {
  const e = editor;
  if (!e || !current(e) || e.busy || e.child) return;
  if (action === "agent-primary-edit") {
    e.edit = true;
    e.error = "";
    renderPrimaryAgent();
    return;
  }
  const child: Child | undefined =
    action === "agent-primary-model"
      ? "model"
      : action === "agent-primary-execution"
        ? "execution"
        : action === "agent-primary-persona"
          ? "persona"
          : undefined;
  if (!child) return;
  e.child = child;
  e.error = "";
  showOverlay(
    "agent-subloading",
    child === "model"
      ? "Modèle par défaut"
      : child === "persona"
        ? "Personnalité"
        : "Mode par défaut",
    '<p role="status">Chargement…</p>',
  );
  try {
    if (child === "model") await openModels("default");
    else if (child === "execution")
      await openExecution(
        "global",
        render,
        () => current(e) && e.child === child,
      );
    else await openAgentPersona(() => current(e) && e.child === child);
  } catch (error) {
    if (current(e) && e.child === child) {
      e.child = undefined;
      e.error = (error as Error).message;
      renderPrimaryAgent();
    }
  }
}
export async function submitPrimaryAgent(
  form: HTMLFormElement,
  render: () => void,
) {
  const e = editor;
  if (!e || !current(e) || e.busy || e.child) return;
  const data = new FormData(form);
  e.name = String(data.get("assistantName") ?? "");
  e.portrait = String(data.get("assistantAvatar") ?? "nora");
  e.busy = true;
  e.error = "";
  renderPrimaryAgent();
  try {
    await savePreferences({
      ...preferences(),
      assistantName: e.name,
      assistantAvatar: e.portrait as ReturnType<
        typeof preferences
      >["assistantAvatar"],
    });
    if (current(e)) {
      e.edit = false;
      render();
      notify("Profil de l’agent principal enregistré.");
    }
  } catch (error) {
    if (current(e))
      e.error =
        (error as Error).message +
        (pendingProfileChanges().length
          ? " Une modification reste à vérifier dans ton profil."
          : "");
  } finally {
    if (current(e)) {
      e.busy = false;
      renderPrimaryAgent();
    }
  }
}
