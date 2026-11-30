import { request } from "./api.js";
import { state } from "./state.js";
import { route, href } from "./router.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc } from "./ui.js";
import { stamp } from "./components.js";
interface Status {
  draft?: boolean;
  authorized: boolean;
  automatic?: boolean;
  enabled: boolean;
  remoteId: string | null;
  publishedMessages?: number;
  published: number;
  lastPublishedAt: string | null;
  error: string | null;
}
let dialog: { sessionId: string; status: Status | null; error: string } | null =
  null;
let timer: ReturnType<typeof setTimeout> | undefined;
const errors: Record<string, string> = {
  DATA_CONNECTION_REQUIRED:
    "Connecte le service Conversations pour sauvegarder automatiquement ce fil.",
  DATA_AUTH_REQUIRED:
    "Rétablis la connexion Conversations. Les messages restent conservés sur Nora.",
  DATA_OUTCOME_UNKNOWN:
    "Vérification de l’envoi en cours. La même opération sera reprise sans doublon.",
  DATA_UNAVAILABLE:
    "Serveur indisponible. La sauvegarde reprendra automatiquement.",
  DATA_CONFLICT:
    "Un conflit empêche la sauvegarde. Les messages restent conservés sur Nora.",
  DATA_NOT_FOUND:
    "La conversation du compte est inaccessible. Aucun doublon ne sera créé.",
  DATA_ARCHIVED:
    "La conversation du compte a été archivée. Elle ne sera pas recréée.",
  REMOTE_CHANGED:
    "Un autre client a modifié cette conversation. La synchronisation attend une réconciliation ; aucun contenu distant n’est écrasé.",
  DATA_INVALID:
    "Le serveur refuse cet envoi. Les messages restent conservés sur Nora.",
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
    "Sauvegarde",
    `${d.error ? `<p role="alert" class="account-error">${esc(d.error)}</p>` : ""}${!s ? '<p role="status">Chargement…</p>' : `<section class="card"><strong>${s.draft ? "Brouillon non sauvegardé" : !s.authorized ? "Connexion nécessaire" : s.error ? "Synchronisation en attente" : s.enabled && s.remoteId ? "Sauvegarde automatique" : "Sauvegarde en préparation"}</strong><p>${s.publishedMessages ?? s.published * 2} messages sauvegardés${s.lastPublishedAt ? ` · ${esc(stamp(s.lastPublishedAt))}` : ""}</p>${s.error ? `<p role="status">${esc(errors[s.error] ?? "Synchronisation en attente. Les messages restent sur Nora.")}</p>` : ""}</section><p class="hint">${s.draft ? "La conversation sera enregistrée et sauvegardée au premier message envoyé." : "Tes conversations sont sauvegardées automatiquement dès que le compte Conversations est connecté."}</p><p class="hint">Une coupure ne bloque pas le chat. Les envois reprennent depuis la file enregistrée sur Nora.</p>${!s.authorized ? '<p class="account-hint">Connecte le service Conversations dans Connexions.</p>' : ""}<a class="route-row" href="${href("S061")}">Vérifier la connexion</a>`}`,
  );
}
async function load(d: NonNullable<typeof dialog>, render: () => void) {
  try {
    const s = await request<Status>("/sessions/" + d.sessionId + "/shared");
    if (dialog === d) {
      d.status = s;
      d.error = "";
    }
  } catch (e) {
    if (dialog === d) d.error = (e as Error).message;
  }
  if (dialog === d) {
    render();
    timer = setTimeout(() => {
      if (dialog === d) void load(d, render);
    }, 5000);
  }
}
export async function sharedPublicationAction(
  action: string,
  render: () => void,
) {
  if (action !== "shared-open" || !route().session) return;
  closeSharedPublication();
  const d = (dialog = { sessionId: route().session!, status: null, error: "" });
  render();
  await load(d, render);
}
