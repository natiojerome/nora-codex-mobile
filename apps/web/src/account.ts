import { request } from "./api.js";
import { state } from "./state.js";
import { esc } from "./ui.js";
import { brand, icon } from "./design-kit.js";
import { go } from "./router.js";
export interface SessionState {
  authenticated: boolean;
  accountRequired?: boolean;
  configured?: boolean;
  bootstrapReady?: boolean;
  server?: string;
  account?: { id: string; email: string };
  services?: string[];
}
interface Flow {
  flowId: string;
  userCode: string;
  url: string;
  interval: number;
  expiresIn: number;
  expiresAt: number;
  next: number;
}
let flow: Flow | undefined;
let busy = false,
  status = "",
  polling = false;
try {
  const value: unknown = JSON.parse(
    sessionStorage.getItem("nora-account-flow") ?? "null",
  );
  if (value && typeof value === "object") {
    const f = value as Flow;
    if (
      /^[a-f0-9]{64}$/.test(f.flowId) &&
      /^[A-Z0-9]{6,16}$/.test(f.userCode) &&
      f.expiresAt > Date.now() &&
      f.expiresAt < Date.now() + 600001 &&
      Number.isFinite(f.interval) &&
      f.interval >= 5 &&
      f.interval <= 60 &&
      new URL(f.url).origin === "https://mcps.natio.re" &&
      new URL(f.url).pathname === "/connect"
    )
      flow = { ...f, next: Date.now() };
  }
} catch {
  /* An invalid local flow is discarded. */
}
function clear() {
  flow = undefined;
  sessionStorage.removeItem("nora-account-flow");
}
export async function sessionState() {
  const session = await request<SessionState>("/session");
  state.account = session;
  state.authenticated = session.authenticated;
  if (session.authenticated) clear();
  return session;
}
export function onboarding() {
  const session = state.account;
  const locked = !session?.configured && !session?.bootstrapReady;
  const active = !!flow && flow.expiresAt > Date.now();
  const phase = state.authenticated ? 3 : active ? 2 : 1;
  const body = state.authenticated
    ? `<span class="badge">Compte connecté</span><h1>Bienvenue à bord.</h1><p class="account-email">${esc(session?.account?.email ?? "")}</p><div class="account-services">${(session?.services ?? []).map((s) => `<span>${icon("check", 15)}${esc(({ memory: "Mémoire", projects: "Projets", vault: "Coffre" } as Record<string, string>)[s] ?? s)}</span>`).join("")}</div><p>Les accès MCP de cette installation sont enregistrés. Leur utilisation par les agents sera raccordée dans les prochaines étapes.</p><button class="button primary" data-go="S003">Ouvrir mon QG ${icon("chevron", 18)}</button>`
    : active && flow
      ? `<span class="badge">Autorisation du compte</span><h1>Un dernier feu vert.</h1><p>Sur le portail, ${flow.url.includes("screen_hint=signup") ? "crée ton compte, puis autorise" : "connecte-toi, puis autorise"} cette installation de Nora.</p><div class="account-code"><small>Vérifie ce code sur le portail</small><strong>${esc(flow.userCode)}</strong></div><a class="button primary" href="${esc(flow.url)}" target="_blank" rel="noopener noreferrer">Continuer sur mcps.natio.re ${icon("chevron", 18)}</a><p class="account-wait" role="status">${icon("clock", 16)} En attente de ton autorisation…</p><p class="account-hint">Reviens ici après validation. Nora reprend automatiquement. Le code expire après 10 minutes.</p><button class="button text" data-action="account-reset">Annuler et recommencer</button>`
      : `<span class="badge">Ton compte, d’un assistant à l’autre</span><h1>${session?.configured ? "Heureuse de te retrouver." : "Bienvenue à bord."}</h1><p>${session?.configured ? "Connecte-toi au compte associé à cette installation." : "Retrouve tes repères : mémoire, projets et coffre, sur ton serveur MCP."}</p>${locked ? `<div class="callout">${icon("lock", 18)}<span>Cette installation attend son propriétaire. Ouvre le lien privé d’installation pour associer ton compte.</span></div>` : `<div class="account-actions">${!session?.configured ? `<button class="button primary" data-action="account-register" ${busy ? "disabled" : ""}>Créer un compte ${icon("plus", 18)}</button>` : ""}<button class="button ${session?.configured ? "primary" : "soft"}" data-action="account-login" ${busy ? "disabled" : ""}>${busy ? "Préparation…" : "J’ai déjà un compte"} ${icon("chevron", 18)}</button></div>`}${!session?.configured ? '<p class="account-hint">L’inscription est réservée aux adresses autorisées sur le portail.</p>' : ""}`;
  return `<main class="app actual onboarding" data-screen="${state.authenticated ? "S002" : "S001"}">${brand()}<section class="content"><div class="onboarding-wrap"><div class="onboarding-progress" aria-label="Étape ${phase} sur 3">${[1, 2, 3].map((n) => `<span class="${n <= phase ? "done" : ""}"></span>`).join("")}</div><img class="onboarding-drone" src="/assets/drone.png" alt="Le drone Nora"><div class="onboarding-copy">${body}${status || state.error ? `<p class="account-error" role="alert">${esc(status || state.error)}</p>` : ""}</div><div class="account-authority">${icon("lock", 14)} mcps.natio.re · Ton mot de passe reste sur le portail</div></div></section></main>`;
}
export async function accountAction(name: string, render: () => void) {
  if (name === "account-reset") {
    clear();
    busy = true;
    status = "";
    render();
    try {
      await request("/account/cancel", "POST", {});
    } catch {
      status =
        "Arrêté sur cet appareil. Le code distant expirera automatiquement.";
    } finally {
      busy = false;
      render();
    }
    return;
  }
  if (busy) return;
  clear();
  busy = true;
  status = "";
  render();
  try {
    const f = await request<Omit<Flow, "expiresAt" | "next">>(
      "/account/start",
      "POST",
      { intent: name === "account-register" ? "register" : "login" },
    );
    const url = new URL(f.url);
    if (url.origin !== "https://mcps.natio.re" || url.pathname !== "/connect")
      throw Error("Portail de connexion invalide.");
    flow = {
      ...f,
      expiresAt: Date.now() + f.expiresIn * 1000,
      next: Date.now() + f.interval * 1000,
    };
    sessionStorage.setItem("nora-account-flow", JSON.stringify(flow));
  } catch {
    status = "La connexion au serveur MCP n’a pas pu démarrer. Réessaie.";
  } finally {
    busy = false;
    render();
  }
}
export async function pollAccount(
  render: () => void,
  connected: () => Promise<void>,
) {
  const f = flow;
  if (!f || polling || document.hidden) return;
  if (f.expiresAt <= Date.now()) {
    clear();
    status = "Ce code a expiré. Tu peux recommencer.";
    render();
    return;
  }
  if (f.next > Date.now()) return;
  polling = true;
  f.next = Date.now() + f.interval * 1000;
  try {
    const result = await request<{ status: string; interval?: number }>(
      "/account/poll",
      "POST",
      { flowId: f.flowId },
    );
    if (flow !== f) return;
    if (result.status === "pending") {
      f.interval = Math.max(5, result.interval ?? f.interval);
      f.next = Date.now() + f.interval * 1000;
      return;
    }
    clear();
    if (result.status === "connected") {
      await sessionState();
      go("S002");
      await connected();
    } else
      status =
        (
          {
            denied: "Connexion refusée sur le portail. Tu peux recommencer.",
            expired:
              "Ce code a expiré ou le serveur a redémarré. Recommence la connexion.",
            wrong_account:
              "Ce compte n’est pas celui de cette installation. Reconnecte-toi au compte propriétaire.",
            unavailable:
              "La connexion n’a pas pu être finalisée. Tes données sont conservées ; recommence avec un nouveau code.",
          } as Record<string, string>
        )[result.status] ?? "Connexion indisponible.";
    render();
  } catch {
    status =
      "Connexion interrompue. Nora réessaie tant que le code reste valide.";
    render();
  } finally {
    polling = false;
  }
}
export function resetAccountFlow() {
  clear();
  status = "";
}
