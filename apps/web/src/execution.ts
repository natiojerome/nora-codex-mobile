import { request } from "./api.js";
import { details } from "./conversations.js";
import { state } from "./state.js";
import { showOverlay, closeOverlay } from "./overlays.js";
import { icon } from "./design-kit.js";
import { esc, notify } from "./ui.js";
export type ExecutionPolicy = "read-only" | "workspace-write" | "yolo";
interface Preferences {
  defaultPolicy: ExecutionPolicy;
  availablePolicies: ExecutionPolicy[];
}
let preferences: Preferences | undefined;
let loaded = 0;
let editor:
  | {
      scope: "global" | "conversation";
      session?: string;
      value: string;
      saving: boolean;
      error: string;
    }
  | undefined;
export const policyLabels: Record<ExecutionPolicy, string> = {
  "read-only": "Lecture seule",
  "workspace-write": "Écriture du projet",
  yolo: "YOLO",
};
export async function loadExecution(force = false) {
  if (
    !state.authenticated ||
    (!force && preferences && Date.now() - loaded < 30000)
  )
    return;
  preferences = await request<Preferences>("/execution");
  loaded = Date.now();
  document
    .querySelectorAll<HTMLElement>(".execution-indicator")
    .forEach((node) => {
      node.innerHTML = executionIcon();
      node.setAttribute("title", executionLabel());
      node.setAttribute("aria-label", "Mode d’exécution : " + executionLabel());
    });
}
export function executionLabel() {
  const policy = state.session ? details.get(state.session)?.policy : null;
  const effective = policy ?? preferences?.defaultPolicy;
  return effective ? policyLabels[effective] : "Mode à vérifier";
}
export function executionIcon() {
  const policy =
    (state.session ? details.get(state.session)?.policy : null) ??
    preferences?.defaultPolicy;
  return icon(
    policy === "yolo"
      ? "bolt"
      : policy === "workspace-write"
        ? "folder-write"
        : policy === "read-only"
          ? "eye"
          : "shield",
    20,
  );
}
export function executionSummary() {
  return preferences
    ? policyLabels[preferences.defaultPolicy]
    : "Configurer les permissions";
}
export async function openExecution(
  scope: "global" | "conversation",
  render: () => void,
) {
  const origin = location.pathname + location.search;
  const initiatingSession = state.session;
  await loadExecution(true);
  if (
    origin !== location.pathname + location.search ||
    initiatingSession !== state.session
  )
    return;
  const session = scope === "conversation" ? state.session : undefined;
  if (scope === "conversation" && !session)
    throw Error("Ouvre une conversation pour choisir son mode.");
  editor = {
    scope,
    ...(session ? { session } : {}),
    value:
      scope === "global"
        ? preferences!.defaultPolicy
        : (details.get(session!)?.policy ?? "inherit"),
    saving: false,
    error: "",
  };
  render();
}
export function closeExecution() {
  editor = undefined;
}
export function resetExecution() {
  closeExecution();
  preferences = undefined;
  loaded = 0;
}
export function renderExecution() {
  const e = editor;
  if (!e || !preferences) return;
  const choices: [string, string, string][] = [
    ...(e.scope === "conversation"
      ? [
          [
            "inherit",
            `Hériter du global · ${policyLabels[preferences.defaultPolicy]}`,
            "Suit le réglage global tant que ce fil n’a pas de surcharge.",
          ] as [string, string, string],
        ]
      : []),
    [
      "read-only",
      "Lecture seule",
      "Consulter les fichiers, sans les modifier.",
    ],
    [
      "workspace-write",
      "Écriture du projet",
      "Modifier les fichiers du projet, sans accès réseau des commandes.",
    ],
    [
      "yolo",
      "YOLO",
      "Exécuter sans approbation, avec écriture et réseau dans les droits du moteur.",
    ],
  ];
  showOverlay(
    "execution",
    e.scope === "global"
      ? "Mode d’exécution global"
      : "Mode de cette conversation",
    `<form id="execution-form"><p class="overlay-caption">${e.scope === "global" ? "S’applique aux fils en héritage, sur tous tes appareils." : "Ce choix ne change pas le défaut global."}</p><fieldset class="execution-choices" ${e.saving ? "disabled" : ""}><legend class="sr-only">Permissions de l’assistante</legend>${choices.map(([value, label, description]) => `<label class="execution-choice"><input type="radio" name="policy" value="${value}" ${e.value === value ? "checked" : ""} ${value !== "inherit" && !preferences!.availablePolicies.includes(value as ExecutionPolicy) ? "disabled" : ""}><span><strong>${esc(label)}</strong><small>${esc(description)}</small></span></label>`).join("")}</fieldset><p class="execution-footnote">Tous les fournisseurs utilisent ces permissions. Les secrets et protections du serveur restent préservés. Les demandes déjà envoyées gardent leur mode.</p>${e.error ? `<p class="form-error" role="alert">${esc(e.error)}</p>` : ""}<button class="button primary" ${e.saving ? "disabled" : ""}>${e.saving ? "Enregistrement…" : "Appliquer"}</button></form>`,
  );
}
export async function submitExecution(
  form: HTMLFormElement,
  render: () => void,
) {
  const e = editor;
  if (!e || e.saving) return;
  e.value = String(new FormData(form).get("policy") ?? e.value);
  if (!["inherit", "read-only", "workspace-write", "yolo"].includes(e.value))
    return;
  e.saving = true;
  e.error = "";
  renderExecution();
  try {
    if (e.scope === "global")
      preferences = await request<Preferences>("/execution", "PATCH", {
        defaultPolicy: e.value,
      });
    else {
      const saved = await request<import("./conversations.js").Conversation>(
        "/sessions/" + e.session,
        "PATCH",
        { policy: e.value === "inherit" ? null : e.value },
      );
      details.set(saved.id, saved);
    }
    if (editor === e) {
      editor = undefined;
      closeOverlay();
      render();
    }
    notify("Mode d’exécution enregistré.");
  } catch (error) {
    e.error = (error as Error).message;
    e.saving = false;
    if (editor === e) renderExecution();
  }
}
