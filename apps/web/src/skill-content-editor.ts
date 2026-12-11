import { request, ApiError } from "./api.js";
import { showOverlay, overlayKind, closeOverlay } from "./overlays.js";
import { esc, notify } from "./ui.js";
import { state } from "./state.js";
type Target =
  | {
      kind: "team";
      name: string;
      version: number;
      description: string;
      instructions: string;
    }
  | {
      kind: "native";
      name: string;
      id: string;
      workspace: string;
      revision: string;
      markdown: string;
    };
let editor: {
  target: Target;
  account: string | undefined;
  operationId: string;
  busy: boolean;
  uncertain: boolean;
  error: string;
} | null = null;
export function resetSkillContentEditor() {
  editor = null;
  if (overlayKind() === "skill-content-editor") closeOverlay();
}
export function openSkillContentEditor(target: Target) {
  editor = {
    target: { ...target },
    account: state.account?.account?.id,
    operationId: crypto.randomUUID(),
    busy: false,
    uncertain: false,
    error: "",
  };
  draw();
}
function draw() {
  const e = editor;
  if (!e) return;
  const t = e.target,
    disabled = e.busy || e.uncertain ? "readonly" : "";
  showOverlay(
    "skill-content-editor",
    "Modifier · " + t.name,
    `${e.error ? `<p role="alert" class="account-error">${esc(e.error)}</p>` : ""}<form id="skill-content-form">${t.kind === "team" ? `<label class="field"><span>Description et déclenchement</span><textarea name="description" rows="3" required ${disabled}>${esc(t.description)}</textarea></label><label class="field"><span>Instructions</span><textarea name="instructions" rows="14" required ${disabled}>${esc(t.instructions)}</textarea></label><p class="hint">Personnalisation de ton compte, partagée par les spécialistes utilisant ce skill.</p>` : `<label class="field"><span>SKILL.md</span><textarea name="markdown" rows="18" required spellcheck="false" ${disabled}>${esc(t.markdown)}</textarea></label><p class="hint">Conserve le nom du skill. Les ressources et son activation sont préservées.</p>`}<button type="submit" class="button primary" ${e.busy ? "disabled" : ""}>${e.busy ? "Enregistrement…" : e.uncertain ? "Vérifier l’enregistrement" : "Enregistrer"}</button></form>`,
  );
}
export async function submitSkillContent(
  form: HTMLFormElement,
  refresh: () => Promise<void>,
) {
  const e = editor;
  if (!e || e.busy || e.account !== state.account?.account?.id) return;
  if (!e.uncertain) {
    const data = new FormData(form);
    if (e.target.kind === "team") {
      e.target.description = String(data.get("description") ?? "");
      e.target.instructions = String(data.get("instructions") ?? "");
    } else e.target.markdown = String(data.get("markdown") ?? "");
  }
  e.busy = true;
  e.error = "";
  draw();
  try {
    const t = e.target;
    if (t.kind === "team")
      await request("/team/operations", "POST", {
        id: e.operationId,
        operation: {
          type: "skill",
          skillName: t.name,
          expectedVersion: t.version,
          value: { description: t.description, instructions: t.instructions },
        },
      });
    else
      await request("/skills/content", "POST", {
        workspace: t.workspace,
        id: t.id,
        markdown: t.markdown,
        revision: t.revision,
        operationId: e.operationId,
      });
    if (editor === e && e.account === state.account?.account?.id) {
      resetSkillContentEditor();
      notify("Skill enregistré.");
      await refresh();
    }
  } catch (error) {
    if (editor === e) {
      const code = error instanceof ApiError ? error.code : "";
      e.uncertain = !(error instanceof ApiError) || error.status >= 500;
      e.error =
        code === "CONFLICT"
          ? "Ce skill ou l’équipe a changé ailleurs. Ton brouillon est conservé ici. Copie-le puis rouvre le skill pour repartir de la version actuelle."
          : code === "BUSY_RUNS"
            ? "Une demande est en cours. Réessaie quand elle sera terminée."
            : code === "PACKAGE_INVALID" || code === "INVALID"
              ? "Vérifie le nom, la description et les instructions du SKILL.md. Le nom doit rester identique et le YAML valide."
              : code === "UNSUPPORTED"
                ? "Ce skill est géré par son fournisseur et reste en lecture seule."
                : "Enregistrement à vérifier. Réessaie avec le même bouton ; l’opération ne sera pas dupliquée.";
      if (error instanceof ApiError && error.issues.length)
        e.error = error.issues.join(" ");
      if (!e.uncertain) e.operationId = crypto.randomUUID();
    }
  } finally {
    if (editor === e) {
      e.busy = false;
      draw();
    }
  }
}
