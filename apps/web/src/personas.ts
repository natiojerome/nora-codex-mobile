import { instructionDocument } from "./instruction-document.js";
import { pageRefresh } from "./page-toolbar.js";
import { assistantName } from "./assistant.js";
import { details } from "./conversations.js";
import { request, ApiError } from "./api.js";
import { frame } from "./components.js";
import { state } from "./state.js";
import { route, href } from "./router.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc, notify } from "./ui.js";
import type { Screen } from "./catalog.js";
type Scope = "installation" | "project" | "conversation";
interface Document {
  mode: "inherit" | "base" | "custom";
  name: string;
  instructions: string;
  preferences: { language?: string; tone?: string; verbosity?: string };
}
interface Layer {
  scope: Scope;
  revision: string;
  document: Document;
}
export interface Settings {
  layers: Layer[];
  effective: {
    name: string;
    revision: string;
    source: string;
    preferences: { language: string; tone: string; verbosity: string };
  };
}
export function personaInstructions(value: Settings) {
  const active = value.layers.find(
    (layer) => layer.scope === value.effective.source,
  )?.document;
  return active?.mode === "custom"
    ? active.instructions
    : "Style de base actif, sans instruction de personnalité personnalisée.";
}
const scopeNames: Record<string, string> = {
  installation: "Profil",
  project: "Projet",
  conversation: "Ce fil",
  base: "Socle Nora",
};
const languages: Record<string, string> = {
    auto: "Automatique",
    fr: "Français",
    en: "Anglais",
  },
  tones: Record<string, string> = {
    neutral: "Neutre",
    direct: "Direct",
    warm: "Chaleureux",
  },
  lengths: Record<string, string> = {
    balanced: "Équilibré",
    concise: "Concis",
    detailed: "Détaillé",
  };
let settings: Settings | null = null,
  scope: Scope = "installation",
  loading = false,
  error = "",
  generation = 0;
let editor: {
  scope: Scope;
  sessionId: string | undefined;
  revision: string;
  document: Document;
  busy: boolean;
  error: string;
  needsRead: boolean;
  latest: Layer | null;
} | null = null;
const clone = (d: Document) => structuredClone(d);
const same = (a: Document, b: Document) =>
  a.mode === b.mode &&
  a.name === b.name &&
  a.instructions === b.instructions &&
  JSON.stringify(Object.entries(a.preferences).sort()) ===
    JSON.stringify(Object.entries(b.preferences).sort());
const problem = (e: unknown) =>
  e instanceof ApiError && e.code === "CONFLICT"
    ? "Ce profil a changé ou l’enregistrement reste à confirmer. Relis la version actuelle avant de continuer."
    : e instanceof Error
      ? e.message
      : "Les préférences ne sont pas disponibles.";
export function resetPersonas() {
  settings = null;
  generation++;
  editor = null;
  if (overlayKind() === "persona-editor") closeOverlay();
}
async function load(render: () => void) {
  const ticket = ++generation;
  loading = true;
  error = "";
  render();
  try {
    const result = await request<Settings>(
      "/personas" + (route().session ? "?sessionId=" + route().session : ""),
    );
    if (ticket === generation) {
      settings = result;
      if (!result.layers.some((l) => l.scope === scope))
        scope = result.layers.at(-1)?.scope ?? "installation";
    }
  } catch (e) {
    if (ticket === generation) {
      settings = null;
      error = problem(e);
    }
  } finally {
    if (ticket === generation) {
      loading = false;
      render();
    }
  }
}
export async function preparePersonas(id: string, render: () => void) {
  if (id !== "S152") {
    editor = null;
    if (overlayKind() === "persona-editor") closeOverlay();
    return;
  }
  if (!state.authenticated) {
    resetPersonas();
    return;
  }
  settings = null;
  scope = route().session ? "conversation" : "installation";
  await load(render);
}
const summary = (d: Document) =>
  d.mode === "inherit"
    ? "Hériter du profil parent"
    : d.mode === "base"
      ? "Socle Nora"
      : d.name;
export function personasPage(meta: Screen) {
  const selected = settings?.layers.find((l) => l.scope === scope),
    p = settings?.effective.preferences;
  const edit =
    scope === "installation"
      ? `<a class="button primary" href="${href("S150", { agent: "principal", session: "" })}">Gérer ${esc(assistantName())}</a>`
      : `<button class="button primary" data-action="persona-edit" ${loading ? "disabled" : ""}>Modifier</button>`;
  return frame(
    meta,
    `<div id="persona-toolbar"><div class="segment" aria-label="Portée de la personnalité">${settings?.layers.map((l) => `<button data-action="persona-scope" data-scope="${l.scope}" aria-pressed="${l.scope === scope}" class="${l.scope === scope ? "selected" : ""}">${scopeNames[l.scope]}</button>`).join("") ?? ""}</div></div>${error ? `<p role="alert" class="account-error">${esc(error)}</p>` : ""}${loading ? '<p role="status">Chargement des préférences…</p>' : ""}${settings ? `<section class="card"><small>Style effectif · ${esc(scopeNames[settings.effective.source] ?? settings.effective.source)}</small><h2>${esc(settings.effective.name)}</h2><p>${esc(languages[p!.language] ?? p!.language)} · ${esc(tones[p!.tone] ?? p!.tone)} · ${esc(lengths[p!.verbosity] ?? p!.verbosity)}</p><details class="agent-instructions"><summary>Lire la personnalité effective</summary>${instructionDocument(personaInstructions(settings))}</details></section>` : ""}${selected ? `<section class="card"><small>${scopeNames[scope]}</small><h2>${esc(summary(selected.document))}</h2>${selected.document.instructions ? `<p class="preserve-lines">${esc(selected.document.instructions)}</p>` : '<p class="hint">Aucun prompt supplémentaire à cette portée.</p>'}<div class="actions">${edit}<button class="button soft" data-action="persona-export">Exporter le Markdown</button></div></section>` : ""}<p class="hint">Appliqué au prochain envoi. Les demandes déjà envoyées gardent leur version et leurs permissions.</p>${pageRefresh("persona-refresh", "Actualiser la personnalité", loading)}`,
    {
      title: "Personnalité de " + assistantName(),
      subtitle: route().session
        ? (details.get(route().session!)?.title ?? "Préférences de ce fil")
        : "Personnalité et réponses par défaut",
    },
  );
}
const select = (
  name: string,
  label: string,
  values: Record<string, string>,
  current: string,
) =>
  `<label class="field"><span>${label}</span><select name="${name}"><option value="">Hériter</option>${Object.entries(
    values,
  )
    .map(
      ([value, text]) =>
        `<option value="${value}" ${current === value ? "selected" : ""}>${text}</option>`,
    )
    .join("")}</select></label>`;
export function renderPersonaEditor(allowReplace = false) {
  const e = editor;
  if (
    !e ||
    (!allowReplace && overlayKind() && overlayKind() !== "persona-editor")
  )
    return;
  const d = e.document;
  showOverlay(
    "persona-editor",
    "Personnalité · " + scopeNames[e.scope],
    `${e.error ? `<p role="alert" class="account-error">${esc(e.error)}</p>` : ""}${e.needsRead ? '<button class="button soft" data-action="persona-read-current">Relire la version actuelle</button>' : ""}${e.latest ? `<details open class="card"><summary>Version actuelle · ${esc(summary(e.latest.document))}</summary><p class="preserve-lines">${esc(e.latest.document.instructions)}</p><pre class="code">${esc(languages[e.latest.document.preferences.language ?? ""] ?? "Hériter")} · ${esc(tones[e.latest.document.preferences.tone ?? ""] ?? "Hériter")} · ${esc(lengths[e.latest.document.preferences.verbosity ?? ""] ?? "Hériter")}</pre></details>` : ""}<form id="persona-form"><label class="field"><span>Style</span><select name="persona-mode"><option value="inherit" ${d.mode === "inherit" ? "selected" : ""}>Hériter</option><option value="base" ${d.mode === "base" ? "selected" : ""}>Style de base</option><option value="custom" ${d.mode === "custom" ? "selected" : ""}>Personnaliser</option></select></label>${d.mode === "custom" ? `<label class="field"><span>Nom du style</span><input name="persona-name" value="${esc(d.name)}" maxlength="80" required></label><label class="field"><span>Prompt de personnalité</span><textarea name="persona-instructions" maxlength="12000" rows="4" required>${esc(d.instructions)}</textarea></label>` : ""}${select("persona-language", "Langue", languages, d.preferences.language ?? "")}${select("persona-tone", "Ton", tones, d.preferences.tone ?? "")}${select("persona-verbosity", "Niveau de détail", lengths, d.preferences.verbosity ?? "")}<p class="hint">${e.latest ? "La version actuelle est affichée au-dessus. Enregistrer remplacera cette portée par ton brouillon." : "Seule cette portée sera modifiée. Les champs Hériter suivent le parent."}</p><button class="button primary" ${e.busy || e.needsRead ? "disabled" : ""}>${e.busy ? "Enregistrement…" : e.latest ? "Enregistrer ce brouillon" : "Enregistrer"}</button></form>`,
  );
}
export function personaInput(
  target: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
) {
  const e = editor;
  if (!e || e.busy) return;
  const value = target.value;
  if (target.name === "persona-name") e.document.name = value;
  if (target.name === "persona-instructions") e.document.instructions = value;
  if (target.name === "persona-mode") {
    e.document.mode = value as Document["mode"];
    renderPersonaEditor();
  }
  for (const key of ["language", "tone", "verbosity"] as const)
    if (target.name === "persona-" + key) {
      if (value) e.document.preferences[key] = value;
      else delete e.document.preferences[key];
    }
}
export async function personaAction(
  action: string,
  target: HTMLElement,
  render: () => void,
) {
  if (action === "persona-refresh") {
    await load(render);
    return;
  }
  if (action === "persona-scope") {
    if (settings?.layers.some((l) => l.scope === target.dataset.scope)) {
      scope = target.dataset.scope as Scope;
      render();
    }
    return;
  }
  if (action === "persona-edit") {
    const layer = settings?.layers.find((l) => l.scope === scope);
    if (!layer) return;
    closeOverlay();
    editor = {
      scope,
      sessionId: route().session,
      revision: layer.revision,
      document: clone(layer.document),
      busy: false,
      error: "",
      needsRead: false,
      latest: null,
    };
    renderPersonaEditor();
    return;
  }
  if (action === "persona-export") {
    const d = settings?.layers.find((l) => l.scope === scope)?.document;
    if (!d) return;
    const content =
        "---\nversion: 1\nmode: " +
        JSON.stringify(d.mode) +
        "\nname: " +
        JSON.stringify(d.name) +
        "\npreferences: " +
        JSON.stringify(d.preferences) +
        "\n---\n\n" +
        d.instructions +
        "\n",
      url = URL.createObjectURL(
        new Blob([content], { type: "text/markdown;charset=utf-8" }),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download = "personnalite-" + scope + ".md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  if (action === "persona-read-current" && editor && !editor.busy) {
    const e = editor;
    e.busy = true;
    renderPersonaEditor();
    try {
      const current = await request<Settings>(
          "/personas" + (e.sessionId ? "?sessionId=" + e.sessionId : ""),
        ),
        layer = current.layers.find((l) => l.scope === e.scope);
      if (editor !== e) return;
      if (!layer) throw Error("Portée indisponible.");
      if (
        same(layer.document, {
          ...e.document,
          name: e.document.mode === "custom" ? e.document.name.trim() : "Nora",
          instructions:
            e.document.mode === "custom" ? e.document.instructions.trim() : "",
        })
      ) {
        settings = current;
        editor = null;
        closeOverlay();
        notify("Enregistrement confirmé.");
        render();
        return;
      }
      e.latest = layer;
      e.needsRead = false;
      e.error =
        "Ton brouillon est conservé. Compare-le à la version actuelle avant d’enregistrer.";
    } catch (err) {
      if (editor === e) e.error = problem(err);
    } finally {
      if (editor === e) {
        e.busy = false;
        renderPersonaEditor();
      }
    }
  }
}
export async function openAgentPersona(current: () => boolean) {
  const account = state.account?.account?.id;
  const result = await request<Settings>("/personas");
  if (!current() || account !== state.account?.account?.id) return;
  const layer = result.layers.find((l) => l.scope === "installation");
  if (!layer) throw Error("La personnalité de cet agent est indisponible.");
  settings = result;
  scope = "installation";
  editor = {
    scope,
    sessionId: undefined,
    revision: layer.revision,
    document: clone(layer.document),
    busy: false,
    error: "",
    needsRead: false,
    latest: null,
  };
  renderPersonaEditor(true);
}
export function closePersonaEditor() {
  editor = null;
  if (overlayKind() === "persona-editor") closeOverlay();
}
export async function submitPersona(render: () => void) {
  const e = editor;
  if (!e || e.busy || e.needsRead) return;
  e.busy = true;
  e.error = "";
  renderPersonaEditor();
  try {
    const document = {
        ...e.document,
        name: e.document.mode === "custom" ? e.document.name.trim() : "Nora",
        instructions:
          e.document.mode === "custom" ? e.document.instructions.trim() : "",
      },
      saved = await request<Settings>("/personas", "POST", {
        ...(e.sessionId ? { sessionId: e.sessionId } : {}),
        scope: e.scope,
        expectedRevision: e.latest?.revision ?? e.revision,
        document,
      });
    if (editor === e) {
      settings = saved;
      editor = null;
      closeOverlay();
      notify("Personnalité enregistrée pour les prochains envois.");
      render();
    }
  } catch (err) {
    if (editor === e) {
      e.error = problem(err);
      e.needsRead = !(err instanceof ApiError && err.status === 400);
      e.latest = null;
    }
  } finally {
    if (editor === e) {
      e.busy = false;
      renderPersonaEditor();
    }
  }
}
