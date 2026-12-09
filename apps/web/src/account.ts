import { setupProgress, setupContent } from "./setup-flow.js";
import { setStoreProfile, hydrateStore } from "./store.js";
import { avatar } from "./avatars.js";
import { appHeader } from "./chrome.js";
import { request, bindRequestProfile } from "./api.js";
import { state } from "./state.js";
import { esc, notify } from "./ui.js";
import { icon } from "./design-kit.js";
import { go } from "./router.js";
export interface SessionState {
  persistentAttachments?: boolean;
  mcpConnections?: boolean;
  authenticated: boolean;
  accountRequired?: boolean;
  configured?: boolean;
  bootstrapReady?: boolean;
  server?: string;
  account?: { id: string; email: string };
  services?: string[];
  profileManagement?: boolean;
  legacyAccountId?: string;
  legacyBrowserOwnerId?: string;
  profilePreferences?: boolean;
}
type Outcome = { status: string; passwordMin?: number };
let mode: "login" | "register" | null = null;
let busy = false,
  status = "",
  email = "",
  name = "";
sessionStorage.removeItem("nora-account-flow");
export async function sessionState() {
  const session = await request<SessionState>("/session");
  if (session.authenticated && session.account) {
    if (
      setStoreProfile(
        session.account.id,
        session.legacyAccountId,
        session.profilePreferences === true,
        session.legacyBrowserOwnerId,
      )
    ) {
      state.draft = sessionStorage.getItem("nora-draft") ?? "";
      state.globalDraft = sessionStorage.getItem("nora-global-draft") ?? "";
    }
  }
  if (
    session.authenticated &&
    state.account?.account &&
    session.account &&
    state.account.account.id !== session.account.id
  ) {
    location.replace("/reglages");
    // Never render another profile using caches from the previous login.
    return new Promise<SessionState>(() => {});
  }
  bindRequestProfile(session.authenticated ? session.account?.id : undefined);
  state.account = session;
  state.authenticated = session.authenticated;
  if (session.authenticated) {
    try {
      await hydrateStore(session.profilePreferences === true);
    } catch (e) {
      // Preference recovery must not prevent engine discovery or make an
      // already configured account look like an unfinished installation.
      if (!state.authenticated) throw e;
      notify(
        "Synchronisation du profil à vérifier dans Réglages. Tes données locales sont conservées.",
      );
    }
  }
  return session;
}
export function onboarding() {
  const session = state.account;
  const locked = !session?.configured && !session?.bootstrapReady;
  const register = mode === "register";
  const phase = 1;
  const form = `<span class="badge">${register ? "Un compte pour tes assistants" : "Ton compte Nora"}</span><h2>${register ? "Créer ton compte." : "Heureuse de te retrouver."}</h2><form id="account-form" class="account-form">
 <label class="field"><span>Adresse e-mail</span><input name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" maxlength="254" required value="${esc(email)}" ${busy ? "disabled" : ""}></label>
 <label class="field"><span>Mot de passe</span><div class="account-password"><input id="account-password" name="password" type="password" autocomplete="${register ? "new-password" : "current-password"}" maxlength="1024" required ${busy ? "disabled" : ""}><button class="iconbutton" type="button" data-action="account-eye" aria-label="Afficher le mot de passe" aria-pressed="false" ${busy ? "disabled" : ""}>${icon("eye", 18)}</button></div></label>
 ${register ? '<p class="account-hint">Choisis une phrase longue. L’inscription reste réservée aux adresses autorisées.</p>' : ""}
 <details class="setup-details"><summary>Données et accès</summary><p class="account-consent">En continuant, tu ouvres ton profil Nora avec ses accès MCP. À la première connexion, tu autorises Mémoire, Projets, Coffre et Conversations pour ce profil. Projets, Mémoire et Conversations sont nécessaires à Nora. Un accès essentiel manquant est rétabli à la connexion ; les accès facultatifs suspendus restent inchangés. Les outils de l’assistante s’autorisent séparément.</p></details>
 <button class="button primary" type="submit" ${busy ? "disabled" : ""}>${busy ? "Connexion en cours…" : register ? "Créer mon compte" : "Me connecter à Nora"} ${icon(busy ? "clock" : "chevron", 18)}</button>
 </form><button class="button text" data-action="account-reset" ${busy ? "disabled" : ""}>Retour</button>`;
  const body = state.authenticated
    ? `<span class="badge">Compte connecté</span><h2>Bienvenue à bord.</h2><p class="account-email">${esc(session?.account?.email ?? "")}</p><div class="account-services">${(session?.services ?? []).map((s) => `<span>${icon("check", 15)}${esc(({ memory: "Mémoire", projects: "Projets", vault: "Coffre", conversations: "Conversations", library: "Bibliothèque", wallets: "Wallets" } as Record<string, string>)[s] ?? s)}</span>`).join("")}</div><p>Ton compte est connecté. Retrouve les accès autorisés de ton profil dans MCP.</p><button class="button primary" data-go="S003">Ouvrir mon QG ${icon("chevron", 18)}</button>`
    : mode && !locked
      ? form
      : `<span class="badge">Ton compte, d’un assistant à l’autre</span><h2>${session?.configured ? "Heureuse de te retrouver." : "Bienvenue à bord."}</h2><p>${session?.configured ? "Connecte-toi à un compte déjà autorisé sur cette installation." : "Tes projets et conversations au même endroit."}</p>${locked ? `<div class="callout">${icon("lock", 18)}<span>Cette installation attend son propriétaire. Ouvre le lien privé d’installation pour associer ton compte.</span></div>` : `<div class="account-actions">${!session?.configured ? `<button class="button primary" data-action="account-register">Créer un compte ${icon("plus", 18)}</button>` : ""}<button class="button ${session?.configured ? "primary" : "soft"}" data-action="account-login">J’ai déjà un compte ${icon("chevron", 18)}</button></div>`}`;
  const layout = setupContent(body);
  return `<main class="app actual onboarding" data-screen="${state.authenticated ? "S002" : "S001"}">${appHeader({ title: register ? "Créer un compte" : state.authenticated ? "Mon compte" : "Connexion", subtitle: "Ton espace personnel", tools: setupProgress(phase) })}<section class="content"><div class="onboarding-wrap">${!mode ? avatar("nora", "onboarding-drone") : ""}<div class="onboarding-copy">${layout.body}${status || state.error ? `<p class="account-error" role="alert">${esc(status || state.error)}</p>` : ""}</div><div class="account-authority">${icon("lock", 14)} Compte géré par mcps.natio.re</div>${mode && !state.authenticated ? '<p class="account-privacy">Mot de passe transmis en HTTPS au serveur MCP, jamais enregistré par Nora.</p>' : ""}</div></section>${layout.footer}</main>`;
}
export async function accountAction(action: string, render: () => void) {
  if (busy) return;
  if (action === "account-eye") {
    const input = document.querySelector<HTMLInputElement>("#account-password");
    const button = document.querySelector<HTMLButtonElement>(
      '[data-action="account-eye"]',
    );
    if (input && button) {
      input.type = input.type === "password" ? "text" : "password";
      button.setAttribute("aria-pressed", String(input.type === "text"));
      button.setAttribute(
        "aria-label",
        input.type === "text"
          ? "Masquer le mot de passe"
          : "Afficher le mot de passe",
      );
    }
    return;
  }
  mode =
    action === "account-register"
      ? "register"
      : action === "account-login"
        ? "login"
        : null;
  status = "";
  state.error = "";
  render();
  document
    .querySelector<HTMLInputElement>('[name="email"]')
    ?.focus({ preventScroll: true });
}
export async function submitAccount(
  form: HTMLFormElement,
  render: () => void,
  connected: () => Promise<void>,
) {
  if (busy || !mode) return;
  const values = new FormData(form);
  email = String(values.get("email") ?? "").trim();
  name = String(values.get("name") ?? "").trim();
  const password = String(values.get("password") ?? "");
  values.delete("password");
  const field = form.querySelector<HTMLInputElement>('[name="password"]');
  if (field) field.value = "";
  busy = true;
  status = "";
  state.error = "";
  render();
  try {
    // Credentials live only in this request; never in state, storage, metrics or logs.
    const result = await request<Outcome>("/account/connect", "POST", {
      intent: mode,
      email,
      password,
      ...(mode === "register" ? { name } : {}),
      consent: true,
    });
    if (result.status === "connected") {
      await sessionState();
      mode = null;
      go("S002");
      try {
        await connected();
      } catch {
        status =
          "Compte connecté. Les demandes ne sont pas disponibles pour le moment.";
      }
    } else
      status =
        result.status === "weak_password"
          ? `Utilise au moins ${result.passwordMin ?? 15} caractères pour ton mot de passe.`
          : ((
              {
                auth_failed: "Adresse e-mail ou mot de passe incorrect.",
                registration_denied:
                  "Inscription impossible. Vérifie que ton adresse est autorisée, ou connecte-toi si le compte existe déjà.",
                rate_limited:
                  "Trop de tentatives. Attends quelques minutes avant de réessayer.",
                wrong_account:
                  "Ce compte n’est pas le propriétaire de cette installation.",
                unavailable:
                  "La connexion n’a pas pu être confirmée. Réessaie. Si tu venais de créer le compte, choisis « J’ai déjà un compte ».",
              } as Record<string, string>
            )[result.status] ?? "Connexion indisponible.");
  } catch {
    status =
      "Connexion interrompue. Réessaie ; si le compte a déjà été créé, utilise la connexion.";
  } finally {
    busy = false;
    render();
  }
}
export function resetAccountFlow() {
  mode = null;
  status = "";
  email = "";
  name = "";
}
