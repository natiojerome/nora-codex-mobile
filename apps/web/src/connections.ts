import { remoteMcpSection, managedConnection } from "./remote-mcp.js";
import { capabilityNavigation } from "./capability-navigation.js";
import { href } from "./router.js";
import { state } from "./state.js";
import { esc, notify } from "./ui.js";
import { request } from "./api.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { sessionState } from "./account.js";
const names: Record<string, string> = {
  projects: "Projets",
  memory: "Mémoire",
  conversations: "Conversations",
  vault: "Coffre",
};
export function connectionPage() {
  const managed = state.account?.profileManagement;
  return `<div id="capability-toolbar">${capabilityNavigation("S061")}</div><section class="card connection-profile"><div><span class="hint">Profil actif</span><h2>${esc(state.account?.account?.email ?? "Compte MCP")}</h2><p>Connexions MCP de ce profil</p></div>${managed ? '<button class="button soft" data-action="connection-profiles">Profils</button>' : ""}</section>${remoteMcpSection()}<div class="data-links"><a class="button soft" href="${href("S156")}">Outils et autorisations</a><a class="button text" href="${href("S055")}">Fournisseurs LLM</a></div><p class="hint connection-shared">Les services essentiels assurent le suivi des projets, la mémoire et la sauvegarde. Les outils autorisés au modèle restent configurables.</p>`;
}
type Dialog = {
  mode: "manage" | "reconnect" | "disconnect" | "profiles";
  service: string;
  busy: boolean;
  error: string;
  email: string;
  items: { id: string; email: string }[];
};
let dialog: Dialog | null = null;
export function closeConnections() {
  dialog = null;
  if (overlayKind() === "connection") closeOverlay();
}
export function renderConnections() {
  const d = dialog;
  if (!d) return;
  const title =
    d.mode === "profiles"
      ? "Profils Nora"
      : d.mode === "disconnect"
        ? "Déconnecter " + names[d.service]
        : d.mode === "reconnect"
          ? "Reconnecter " + names[d.service]
          : names[d.service];
  let body = "";
  if (d.mode === "manage")
    body = `<p>Compte : ${esc(state.account?.account?.email ?? "")}</p><button class="button soft" data-action="connection-renew">Remplacer la clé</button>${managedConnection(d.service)?.required ? '<p class="hint">Service essentiel à Nora : la connexion reste active.</p>' : '<button class="button text danger" data-action="connection-disconnect">Déconnecter</button>'}<p class="hint">Une nouvelle clé sera créée sur le même compte. L’ancienne ne sera pas révoquée sur les autres applications.</p>`;
  else if (d.mode === "disconnect")
    body = `<p>Retirer l’accès ${esc(names[d.service])} de ce profil Nora ?</p><p class="hint">Les données restent sur le serveur MCP. Les nouvelles lectures et sauvegardes de ce service attendront sa reconnexion. Un appel déjà parti peut se terminer.</p><form id="connection-form"><button class="button primary danger" ${d.busy ? "disabled" : ""}>${d.busy ? "Déconnexion…" : "Déconnecter"}</button></form>`;
  else
    body = `${d.mode === "profiles" ? `<p>Chaque profil garde son compte, ses projets, sa mémoire et ses conversations. Ce changement concerne seulement ce navigateur. Les autres profils continuent de fonctionner.</p>${d.items.length ? `<div class="connection-profile-list">${d.items.map((p) => `<button class="button soft" data-action="connection-pick-profile" data-email="${esc(p.email)}" ${d.busy ? "disabled" : ""}>${esc(p.email)}${p.id === state.account?.account?.id ? " · Actif" : ""}</button>`).join("")}</div>` : ""}<p class="hint">Sélectionne un profil ou saisis un autre compte MCP. Les demandes en cours restent rattachées à leur profil d’origine.</p>` : `<p>Compte : ${esc(state.account?.account?.email ?? "")}</p><p class="hint">Créer une nouvelle clé pour ce service, puis remplacer l’accès local. Les données sont conservées.</p>`}<form id="connection-form" class="data-form">${d.mode === "profiles" ? `<label class="field"><span>Adresse e-mail</span><input name="email" type="email" autocomplete="username" required value="${esc(d.email)}" ${d.busy ? "disabled" : ""}></label>` : ""}<label class="field"><span>Mot de passe du compte MCP</span><input name="password" type="password" autocomplete="current-password" required ${d.busy ? "disabled" : ""}></label><button class="button primary" ${d.busy ? "disabled" : ""}>${d.busy ? "Vérification…" : d.mode === "profiles" ? "Ouvrir ce profil" : "Reconnecter"}</button></form>`;
  showOverlay(
    "connection",
    title ?? "Connexion",
    body +
      (d.error
        ? `<p class="account-error" role="alert">${esc(d.error)}</p>`
        : "") +
      `<button class="button text" data-action="connection-close" ${d.busy ? "disabled" : ""}>Annuler</button>`,
  );
}
export async function connectionAction(action: string, target: HTMLElement) {
  if (action === "connection-close") {
    closeConnections();
    return;
  }
  if (dialog?.busy) return;
  if (action === "connection-profiles") {
    dialog = {
      mode: "profiles",
      service: "",
      busy: true,
      error: "",
      email: "",
      items: [],
    };
    renderConnections();
    const d = dialog;
    try {
      d.items = (
        await request<{ items: { id: string; email: string }[] }>("/profiles")
      ).items;
    } catch {
      d.error = "Liste indisponible. Tu peux saisir ton compte.";
    }
    d.busy = false;
    if (dialog === d) renderConnections();
    return;
  }
  if (action === "connection-manage")
    dialog = {
      mode: target.dataset.connected === "true" ? "manage" : "reconnect",
      service: target.dataset.service ?? "",
      busy: false,
      error: "",
      email: "",
      items: [],
    };
  if (action === "connection-renew" && dialog) dialog.mode = "reconnect";
  if (action === "connection-disconnect" && dialog) {
    if (managedConnection(dialog.service)?.required) {
      dialog.error = "Ce service est nécessaire au fonctionnement de Nora.";
    } else dialog.mode = "disconnect";
  }
  if (action === "connection-pick-profile" && dialog)
    dialog.email = target.dataset.email ?? "";
  renderConnections();
}
export async function submitConnection(
  form: HTMLFormElement,
  render: () => void,
  reload: () => Promise<void>,
) {
  const d = dialog;
  if (!d || d.busy) return;
  const values = new FormData(form),
    password = String(values.get("password") ?? "");
  d.email = String(values.get("email") ?? d.email);
  values.delete("password");
  const input = form.querySelector<HTMLInputElement>('[name="password"]');
  if (input) input.value = "";
  d.busy = true;
  d.error = "";
  renderConnections();
  try {
    const result = await request<{ status: string }>(
      d.mode === "profiles"
        ? "/profiles/connect"
        : "/data/" +
            d.service +
            (d.mode === "disconnect" ? "/disconnect" : "/reconnect"),
      "POST",
      d.mode === "disconnect"
        ? { confirm: true }
        : d.mode === "profiles"
          ? { email: d.email, password, consent: true }
          : { password, consent: true },
    );
    if (!["connected", "disconnected"].includes(result.status))
      throw Error(
        result.status === "required"
          ? "Ce service est nécessaire au fonctionnement de Nora."
          : result.status === "auth_failed"
            ? "Adresse ou mot de passe incorrect."
            : result.status === "rate_limited"
              ? "Trop de tentatives. Attends avant de réessayer."
              : result.status === "wrong_account"
                ? "Ce compte ne correspond pas au profil."
                : "Accès non confirmé. Vérifie les demandes en cours et actualise avant de réessayer.",
      );
    if (d.mode === "profiles") {
      location.assign("/connexions");
      return;
    }
    if (dialog === d) closeConnections();
    await sessionState();
    await reload();
    render();
    notify(
      result.status === "disconnected"
        ? "Service déconnecté de ce profil."
        : "Accès reconnecté.",
    );
  } catch (e) {
    d.error = (e as Error).message;
    d.busy = false;
    if (dialog === d) renderConnections();
  }
}
