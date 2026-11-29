import { request } from "./api.js";
import { state } from "./state.js";
import { route, href } from "./router.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc, notify } from "./ui.js";
import { stamp } from "./components.js";
interface Status {
  authorized: boolean;
  enabled: boolean;
  remoteId: string | null;
  published: number;
  lastPublishedAt: string | null;
  error: string | null;
}
let dialog: {
  sessionId: string;
  status: Status | null;
  busy: boolean;
  error: string;
  consent: boolean;
  revision: number;
} | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const errors: Record<string, string> = {
  DATA_CONNECTION_REQUIRED:
    "Autorise Conversations dans Connexions pour publier ce fil.",
  DATA_AUTH_REQUIRED:
    "L’accès Conversations doit être rétabli dans Connexions.",
  DATA_OUTCOME_UNKNOWN:
    "Publication à vérifier : la même opération sera réutilisée après la coupure.",
  DATA_UNAVAILABLE:
    "Serveur momentanément indisponible. La file est conservée.",
  DATA_CONFLICT:
    "Le serveur signale un conflit. La publication attend sans lancer de modèle.",
  DATA_NOT_FOUND:
    "Copie distante inaccessible. Aucun nouveau fil ne sera créé automatiquement.",
  DATA_ARCHIVED: "La copie distante est archivée. La publication est arrêtée.",
  REMOTE_CHANGED:
    "Un autre client a écrit dans cette copie. Publication arrêtée ; des messages ont pu être copiés avant l’arrêt. Consulte la copie MCP.",
  DATA_INVALID:
    "Le serveur refuse cette publication. Les messages locaux sont conservés.",
};
export function closeSharedPublication() {
  dialog = null;
  if (timer) clearTimeout(timer);
  if (overlayKind() === "shared-publication") closeOverlay();
}
export function renderSharedPublication() {
  const d = dialog;
  if (!d) return;
  if (!state.authenticated) {
    closeSharedPublication();
    return;
  }
  const s = d.status;
  showOverlay(
    "shared-publication",
    "Copie partagée",
    `${d.error ? `<p role="alert" class="account-error">${esc(d.error)}</p>` : ""}${!s ? '<p role="status">Chargement de la publication…</p>' : `<section class="card"><strong>${!s.enabled ? (s.remoteId ? "En pause" : "Ce fil est local") : s.error ? "Publication interrompue" : s.remoteId ? "Copie active" : "Création en attente"}</strong><p>${s.published} échange${s.published > 1 ? "s" : ""} publié${s.published > 1 ? "s" : ""}${s.lastPublishedAt ? ` · ${esc(stamp(s.lastPublishedAt))}` : ""}</p>${s.error ? `<p role="status">${esc(errors[s.error] ?? "Publication suspendue. Les données locales sont conservées.")}</p>` : ""}${s.remoteId ? `<a class="button soft" href="${href("S019", { shared: s.remoteId })}">Voir la copie MCP</a>` : ""}</section><p class="hint">Copie les échanges réussis déjà terminés, puis les suivants. Les dates MCP sont celles de la publication. Le modèle et l’exécution restent locaux.</p><p class="hint">Les instructions natives, journaux d’outils et fichiers joints ne sont pas exportés séparément. Vérifie les informations sensibles présentes dans tes messages.</p>${s.enabled ? `<button class="button soft" data-action="shared-pause" ${d.busy ? "disabled" : ""}>${d.busy ? "Enregistrement…" : "Mettre en pause"}</button>` : s.authorized ? `<form id="shared-publication-form"><label class="check-row"><input type="checkbox" name="consent" ${d.consent ? "checked" : ""} required ${d.busy ? "disabled" : ""}><span>Autoriser la copie des messages visibles et réponses terminées de ce fil vers mon compte MCP.</span></label><button class="button primary" ${d.busy ? "disabled" : ""}>${d.busy ? "Enregistrement…" : s.remoteId ? "Reprendre la publication" : "Activer la copie partagée"}</button></form>` : `<p class="account-hint">Autorise d’abord le service Conversations depuis Connexions.</p>`}<p class="hint">La pause conserve la copie existante ; un envoi déjà parti peut terminer. La reprise depuis un autre harness n’est pas encore raccordée.</p><a class="route-row" href="${href("S061")}">Autoriser ou rétablir Conversations</a>`}`,
  );
}
async function load(d: NonNullable<typeof dialog>, render: () => void) {
  const revision = d.revision;
  try {
    const s = await request<Status>("/sessions/" + d.sessionId + "/shared");
    if (dialog === d && revision === d.revision) {
      d.status = s;
      d.error = "";
    }
  } catch (e) {
    if (dialog === d && revision === d.revision) d.error = (e as Error).message;
  }
  if (dialog === d && revision === d.revision) {
    render();
    timer = setTimeout(() => {
      if (dialog === d && revision === d.revision && !d.busy)
        void load(d, render);
    }, 5000);
  }
}
export async function sharedPublicationAction(
  action: string,
  render: () => void,
) {
  if (action === "shared-open") {
    const id = route().session;
    if (!id) return;
    closeSharedPublication();
    const d = (dialog = {
      sessionId: id,
      status: null,
      busy: false,
      error: "",
      consent: false,
      revision: 0,
    });
    render();
    await load(d, render);
    return;
  }
  const d = dialog;
  if (!d || d.busy) return;
  if (action === "shared-pause") await save(d, false, render);
}
async function save(
  d: NonNullable<typeof dialog>,
  enabled: boolean,
  render: () => void,
) {
  d.busy = true;
  d.revision++;
  d.error = "";
  if (timer) clearTimeout(timer);
  render();
  try {
    const s = await request<Status>(
      "/sessions/" + d.sessionId + "/shared",
      "POST",
      { enabled, consent: enabled ? d.consent : false },
    );
    if (dialog === d) d.status = s;
    notify(
      enabled
        ? "Copie partagée activée. Les publications sont mises en file."
        : "Publication en pause. La copie MCP est conservée.",
    );
  } catch (e) {
    if (dialog === d) d.error = (e as Error).message;
  } finally {
    d.busy = false;
    if (dialog === d) {
      render();
      timer = setTimeout(() => {
        if (dialog === d) void load(d, render);
      }, 5000);
    }
  }
}
export function sharedPublicationConsent(value: boolean) {
  if (dialog) dialog.consent = value;
}
export async function submitSharedPublication(render: () => void) {
  const d = dialog;
  if (d && !d.busy && d.consent) await save(d, true, render);
}
