import {
  remoteMcpSection,
  managedConnection,
  managedToolsButton,
} from "./remote-mcp.js";
import { capabilityNavigation } from "./capability-navigation.js";
import { href } from "./router.js";
import { state } from "./state.js";
import { esc, notify } from "./ui.js";
import { request } from "./api.js";
import { icon } from "./design-kit.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { sessionState } from "./account.js";
type Service = {
  id: string;
  connected: boolean;
  configured: boolean;
  error?: string;
  tools?: number;
  truncated?: boolean;
  toolDetails?: {
    name: string;
    description: string;
    readOnly?: boolean | null;
  }[];
};
const names: Record<string, string> = {
  projects: "Projets",
  memory: "Mémoire",
  conversations: "Conversations",
  vault: "Coffre",
};
const descriptions: Record<string, string> = {
  projects: "Tes projets et leurs objectifs.",
  memory: "Tes souvenirs partagés et leurs sources.",
  conversations: "Sauvegarde automatique dès le premier message envoyé.",
  vault: "Tes accès au coffre partagé.",
};
export function connectionPage(
  services: Service[],
  projectTools: boolean,
  memoryTools: boolean,
  busy: boolean,
) {
  const managed = state.account?.profileManagement;
  return `<div id="capability-toolbar">${capabilityNavigation("S061")}</div><section class="card connection-profile"><div><span class="hint">Profil actif</span><h2>${esc(state.account?.account?.email ?? "Compte MCP")}</h2><p>Connexions MCP de ce profil</p></div>${managed ? '<button class="button soft" data-action="connection-profiles">Profils</button>' : ""}</section><div class="connection-services">${services
    .map((s) => {
      const entry = managedConnection(s.id);
      if (entry)
        s = {
          ...s,
          configured: !!entry.configured,
          connected: entry.enabled && entry.status === "connected",
          tools: entry.tools,
          truncated: entry.truncated,
        };
      const read = s.id === "projects" || s.id === "memory",
        enabled = s.id === "projects" ? projectTools : memoryTools;
      return `<section class="card mcp-service connection-service" data-service="${esc(s.id)}"><div class="connection-service-heading"><h2>${esc(names[s.id] ?? s.id)}</h2><span class="badge ${s.connected ? "" : "warn"}">${entry && !entry.enabled ? "Suspendu" : s.connected ? "Connecté" : s.configured ? "À rétablir" : "Déconnecté"}</span></div><p>${esc(descriptions[s.id] ?? "Service MCP")}</p><p class="connection-catalog-count">${s.connected ? (s.tools ?? s.toolDetails?.length ?? 0) + (s.truncated ? " outils listés · catalogue partiel" : " outils annoncés par le serveur") : s.configured ? "Catalogue indisponible" : "Accès à connecter"}</p>${read && !entry ? `<div class="connection-permission"><div><strong>Lectures exposées à Nora</strong><small>Deux outils de lecture uniquement.</small></div><button class="mcp-toggle ${enabled ? "enabled" : ""}" role="switch" aria-checked="${enabled}" aria-label="${s.id === "projects" ? "Outils Projets pour les nouvelles conversations" : "Lecture mémoire pour Nora"}" data-action="${s.id === "projects" ? "data-toggle-project-tools" : "data-toggle-memory-tools"}" ${busy || !s.connected ? "disabled" : ""}><span></span></button></div>` : ""}<div class="connection-service-actions">${managedToolsButton(s.id)}${managed ? `<button class="button soft" data-action="connection-manage" data-service="${esc(s.id)}" data-connected="${s.configured}">${s.configured ? "Gérer l’accès" : "Reconnecter"}</button>` : ""}${s.connected && s.id !== "vault" ? `<a class="button text" aria-label="${s.id === "conversations" ? "Voir les conversations" : s.id === "projects" ? "Ouvrir mes projets" : "Ouvrir la mémoire"}" href="${s.id === "projects" ? "/projets" : s.id === "memory" ? "/memoire" : "/conversations"}">Ouvrir ${icon("chevron", 16)}</a>` : ""}</div>${!entry && s.toolDetails?.length ? `<details class="mcp-tools"><summary>${s.tools ?? s.toolDetails.length} outils MCP · détails</summary>${s.toolDetails.map((t) => `<div><code>${esc(t.name)}</code><small>${t.readOnly === true ? "Lecture annoncée" : t.readOnly === false ? "Écriture possible annoncée" : "Droits non précisés"}</small><p>${esc(t.description)}</p></div>`).join("")}</details>` : ""}</section>`;
    })
    .join(
      "",
    )}${remoteMcpSection()}</div><div class="data-links"><a class="button soft" href="${href("S156")}">Voir les outils et leurs accès</a><a class="button text" href="${href("S055")}">Fournisseurs LLM</a></div><p class="hint connection-shared">Un serveur MCP fournit des outils. Un skill explique comment accomplir une tâche. Les connexions fournisseurs LLM se gèrent séparément.</p>`;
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
    body = `<p>Compte : ${esc(state.account?.account?.email ?? "")}</p><button class="button soft" data-action="connection-renew">Remplacer la clé</button><button class="button text danger" data-action="connection-disconnect">Déconnecter</button><p class="hint">Une nouvelle clé sera créée sur le même compte. L’ancienne ne sera pas révoquée sur les autres applications.</p>`;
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
  if (action === "connection-disconnect" && dialog) dialog.mode = "disconnect";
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
        result.status === "auth_failed"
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
