import { request, ApiError } from "./api.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc, notify } from "./ui.js";
interface Input {
  workspace: string;
  scope: "installation" | "project";
  files: { path: string; base64: string }[];
}
interface Preview {
  name: string;
  description: string;
  markdown: string;
  scope: string;
  digest: string;
  files: { path: string; bytes: number; sha256: string }[];
}
interface Editor {
  mode: "choose" | "create" | "import";
  workspace: string;
  projectName: string | undefined;
  scope: Input["scope"];
  name: string;
  description: string;
  instructions: string;
  files: Input["files"];
  preview: Preview | null;
  input: Input | null;
  operationId: string;
  busy: boolean;
  uncertain: boolean;
  error: string;
}
let editor: Editor | null = null;
const pendingKey = (workspace: string) => "nora-skill-install:" + workspace;
const encode = (bytes: Uint8Array) => {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
};
const fault = (e: unknown) =>
  e instanceof ApiError && e.issues.length
    ? e.issues.join(" ")
    : e instanceof ApiError && e.code === "ALREADY_EXISTS"
      ? "Un skill porte déjà ce nom. Choisis un autre nom ; aucun fichier existant n’a été modifié."
      : e instanceof ApiError && e.code === "BUSY_RUNS"
        ? "Attends que les runs soient terminés avant d’installer ce skill."
        : e instanceof ApiError && e.code === "CONFLICT"
          ? "L’aperçu ne correspond plus à cette installation. Relis-le avant de continuer."
          : e instanceof Error
            ? e.message
            : "Le skill n’a pas pu être installé.";
export function resetSkillEditor(clearPending = false) {
  if (clearPending)
    for (const key of Object.keys(sessionStorage))
      if (key.startsWith("nora-skill-install:")) sessionStorage.removeItem(key);
  editor = null;
  if (overlayKind() === "skill-editor") closeOverlay();
}
export function openSkillEditor(workspace: string, projectName?: string) {
  closeOverlay();
  editor = {
    mode: "choose",
    workspace,
    projectName,
    scope: projectName ? "project" : "installation",
    name: "",
    description: "",
    instructions: "",
    files: [],
    preview: null,
    input: null,
    operationId: crypto.randomUUID(),
    busy: false,
    uncertain: false,
    error: "",
  };
  try {
    const saved = JSON.parse(
      sessionStorage.getItem(pendingKey(workspace)) ?? "null",
    );
    if (
      saved &&
      saved.input?.workspace === workspace &&
      saved.preview?.digest &&
      /^[a-f0-9-]{36}$/i.test(saved.operationId)
    ) {
      editor = {
        ...editor!,
        mode: "import",
        input: saved.input,
        preview: saved.preview,
        operationId: saved.operationId,
        uncertain: true,
        error:
          "Une installation reste à vérifier. La même opération sera réutilisée.",
      };
    }
  } catch {
    /* Invalid browser state cannot authorize a server write. */
  }
  renderSkillEditor();
}
export function renderSkillEditor() {
  const e = editor;
  if (!e || (overlayKind() && overlayKind() !== "skill-editor")) return;
  let body = e.error
    ? `<p role="alert" class="account-error">${esc(e.error)}</p>`
    : "";
  if (e.mode === "choose")
    body +=
      '<div class="actions"><button class="button primary" data-action="skills-package-create">Créer un skill</button><button class="button soft" data-action="skills-package-import">Importer des fichiers</button></div><p class="hint">SKILL.md standard et ressources locales. Aucun script ou outil n’est lancé à l’installation.</p>';
  else if (e.preview) {
    body += `<form id="skill-install-form"><p class="overlay-caption">${e.preview.scope === "project" ? "Projet · " + esc(e.projectName ?? "") : "Toute cette installation"}</p><h3>${esc(e.preview.name)}</h3><p>${esc(e.preview.description)}</p><details><summary>${e.preview.files.length} fichier${e.preview.files.length > 1 ? "s" : ""} · ${e.preview.files.reduce((n, f) => n + f.bytes, 0)} octets</summary><ul>${e.preview.files.map((f) => `<li>${esc(f.path)} · ${f.bytes} o</li>`).join("")}</ul></details><details open><summary>SKILL.md</summary><pre class="code skill-preview">${esc(e.preview.markdown)}</pre></details><p class="hint">Le skill sera disponible aux prochains chargements. Ses dépendances restent à vérifier ; l’installation ne donne aucun droit supplémentaire.</p><button type="submit" class="button primary" ${e.busy ? "disabled" : ""}>${e.busy ? "Vérification…" : e.uncertain ? "Vérifier cette installation" : "Installer le skill"}</button>${!e.busy && !e.uncertain ? '<button type="button" class="button soft" data-action="skills-package-edit">Modifier</button>' : ""}</form>`;
  } else {
    body += `<form id="skill-package-form"><label class="field"><span>Portée</span><select name="skill-scope"><option value="installation" ${e.scope === "installation" ? "selected" : ""}>Toute cette installation</option>${e.projectName ? `<option value="project" ${e.scope === "project" ? "selected" : ""}>Projet · ${esc(e.projectName)}</option>` : ""}</select></label>${e.mode === "create" ? `<label class="field"><span>Nom du skill</span><input name="skill-name" value="${esc(e.name)}" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="64" placeholder="verifier-un-resultat" required></label><label class="field"><span>Description et déclenchement</span><textarea name="skill-description" maxlength="1024" rows="2" required>${esc(e.description)}</textarea></label><label class="field"><span>Instructions</span><textarea name="skill-instructions" maxlength="60000" rows="7" required>${esc(e.instructions)}</textarea></label>` : `<label class="field"><span>Fichiers du skill</span><input id="skill-files" type="file" multiple></label><label class="field"><span>Dossier complet (si disponible)</span><input id="skill-folder" type="file" webkitdirectory multiple></label><p class="hint">SKILL.md obligatoire. Jusqu’à 32 fichiers et 512 Kio ; ni ZIP ni lien distant.</p>${e.files.length ? `<ul>${e.files.map((f) => `<li>${esc(f.path)}</li>`).join("")}</ul>` : ""}`}<button type="submit" class="button primary" ${e.busy ? "disabled" : ""}>${e.busy ? "Validation…" : "Voir l’aperçu"}</button></form>`;
  }
  showOverlay(
    "skill-editor",
    e.preview
      ? "Installer un skill"
      : e.mode === "choose"
        ? "Ajouter un skill"
        : e.mode === "create"
          ? "Créer un skill"
          : "Importer un skill",
    body,
  );
}
export function skillEditorInput(
  target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
) {
  if (!editor || editor.busy || editor.preview) return;
  if (target.name === "skill-name") editor.name = target.value;
  if (target.name === "skill-description") editor.description = target.value;
  if (target.name === "skill-instructions") editor.instructions = target.value;
  if (target.name === "skill-scope")
    editor.scope = target.value === "project" ? "project" : "installation";
}
export async function skillEditorFiles(input: HTMLInputElement) {
  const e = editor;
  if (!e || e.busy) return;
  e.error = "";
  e.busy = true;
  const selected = [...(input.files ?? [])];
  renderSkillEditor();
  try {
    if (
      selected.length > 32 ||
      selected.reduce((n, f) => n + f.size, 0) > 512 * 1024
    )
      throw Error("Limite : 32 fichiers et 512 Kio au total.");
    const paths = selected.map((file) => file.webkitRelativePath || file.name),
      common =
        input.id === "skill-folder" && paths.every((p) => p.includes("/"))
          ? paths[0]!.split("/")[0] + "/"
          : "";
    const files = await Promise.all(
      selected.map(async (file, i) => ({
        path: common ? paths[i]!.slice(common.length) : paths[i]!,
        base64: encode(new Uint8Array(await file.arrayBuffer())),
      })),
    );
    if (editor === e) e.files = files;
  } catch (error) {
    if (editor === e) e.error = fault(error);
  } finally {
    if (editor === e) {
      e.busy = false;
      renderSkillEditor();
    }
  }
}
export function skillEditorAction(action: string) {
  if (!editor || editor.busy) return;
  if (action === "skills-package-create") editor.mode = "create";
  if (action === "skills-package-import") editor.mode = "import";
  if (action === "skills-package-edit" && !editor.uncertain) {
    editor.preview = null;
    editor.input = null;
  }
  editor.error = "";
  renderSkillEditor();
}
export async function submitSkillEditor(
  form: HTMLFormElement,
  refresh: () => Promise<void>,
) {
  const e = editor;
  if (!e || e.busy) return;
  e.error = "";
  e.busy = true;
  renderSkillEditor();
  try {
    if (form.id === "skill-package-form") {
      const files =
        e.mode === "create"
          ? [
              {
                path: "SKILL.md",
                base64: encode(
                  new TextEncoder().encode(
                    "---\nname: " +
                      JSON.stringify(e.name.trim()) +
                      "\ndescription: " +
                      JSON.stringify(e.description.trim()) +
                      "\n---\n\n" +
                      e.instructions.trim() +
                      "\n",
                  ),
                ),
              },
            ]
          : e.files;
      const input: Input = { workspace: e.workspace, scope: e.scope, files };
      const result = await request<Preview>(
        "/skills/packages/preview",
        "POST",
        input,
      );
      if (editor === e) {
        e.input = input;
        e.preview = result;
      }
    } else if (form.id === "skill-install-form" && e.preview && e.input) {
      sessionStorage.setItem(
        pendingKey(e.workspace),
        JSON.stringify({
          input: e.input,
          preview: e.preview,
          operationId: e.operationId,
        }),
      );
      try {
        await request("/skills/packages/install", "POST", {
          ...e.input,
          operationId: e.operationId,
          digest: e.preview.digest,
        });
      } catch (error) {
        if (
          error instanceof ApiError &&
          [400, 409, 422].includes(error.status) &&
          !e.uncertain
        )
          sessionStorage.removeItem(pendingKey(e.workspace));
        else e.uncertain = true;
        throw error;
      }
      sessionStorage.removeItem(pendingKey(e.workspace));
      if (editor === e) {
        resetSkillEditor();
        notify("Skill installé et découvert par Codex.");
        await refresh();
      }
    }
  } catch (error) {
    if (editor === e) e.error = fault(error);
  } finally {
    if (editor === e) {
      e.busy = false;
      renderSkillEditor();
    }
  }
}
