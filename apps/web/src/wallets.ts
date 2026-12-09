import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { route, href } from "./router.js";
import { frame, empty, stamp } from "./components.js";
import { pageRefresh } from "./page-toolbar.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc, notify } from "./ui.js";
import { icon } from "./design-kit.js";
import type { Screen } from "./catalog.js";
interface Wallet {
  id: string;
  label: string;
  family: "evm" | "ed25519" | "watch";
  addresses: { networkId: string; address: string }[];
  signing: string[];
  backupId?: string;
  verifiedAt?: string;
  sourceLabel?: string;
}
interface Backup {
  id: string;
  revision: string;
  sourceLabel: string;
  createdAt: string;
  verifiedAt: string | null;
  status: "received" | "verified";
  walletCount: number;
  networkCount: number;
  archived: boolean;
  version: number;
  catalogue?: { wallets: Wallet[]; networks: { id: string; label: string }[] };
}
let tab: "wallets" | "backups" = "wallets",
  wallets: Wallet[] = [],
  backups: Backup[] = [],
  next: string | null = null,
  query = "",
  family = "",
  archived = false,
  loading = false,
  error = "",
  owner: string | undefined,
  generation = 0,
  detailGeneration = 0;
const currentOwner = () => state.account?.account?.id;
const valid = (ticket: number, key: string | undefined) =>
  ticket === generation &&
  key === currentOwner() &&
  state.authenticated &&
  route().id === "S157";
export function resetWallets() {
  generation++;
  detailGeneration++;
  wallets = [];
  backups = [];
  next = null;
  owner = undefined;
  loading = false;
  error = "";
  query = "";
  family = "";
  archived = false;
  tab = "wallets";
  if (overlayKind() === "wallets") closeOverlay();
}
function guard() {
  if (owner !== currentOwner()) {
    resetWallets();
    owner = currentOwner();
  }
}
const problem = (e: unknown) =>
  e instanceof ApiError &&
  ["DATA_CONNECTION_REQUIRED", "DATA_AUTH_REQUIRED"].includes(e.code ?? "")
    ? "Connecte le service Wallets de ton compte dans MCP."
    : e instanceof Error
      ? e.message
      : "Wallets indisponible. Réessaie.";
async function load(render: () => void, more = false) {
  guard();
  const ticket = ++generation,
    key = owner;
  loading = true;
  error = "";
  render();
  const params = new URLSearchParams({ limit: "20" });
  if (more && next) params.set("cursor", next);
  if (tab === "wallets") {
    if (query) params.set("query", query);
    if (family) params.set("family", family);
  } else params.set("archived", String(archived));
  try {
    if (tab === "wallets") {
      const p = await request<{ items: Wallet[]; nextCursor: string | null }>(
        "/wallets?" + params,
      );
      if (!valid(ticket, key)) return;
      wallets = more
        ? [...new Map([...wallets, ...p.items].map((w) => [w.id, w])).values()]
        : p.items;
      next = p.nextCursor;
    } else {
      const p = await request<{ items: Backup[]; nextCursor: string | null }>(
        "/wallets/backups?" + params,
      );
      if (!valid(ticket, key)) return;
      backups = more
        ? [...new Map([...backups, ...p.items].map((w) => [w.id, w])).values()]
        : p.items;
      next = p.nextCursor;
    }
  } catch (e) {
    if (valid(ticket, key)) error = problem(e);
  } finally {
    if (valid(ticket, key)) {
      loading = false;
      render();
    }
  }
}
export async function prepareWallets(id: string, render: () => void) {
  if (route().id !== id) return;
  if (id !== "S157") {
    generation++;
    detailGeneration++;
    loading = false;
    if (overlayKind() === "wallets") closeOverlay();
    return;
  }
  if (!state.authenticated) {
    resetWallets();
    return;
  }
  guard();
  await load(render);
}
const button = (action: string, label: string, id?: string) =>
  `<button type="button" class="button soft" data-action="wallets-${action}" ${id ? `data-id="${esc(id)}"` : ""}>${label}</button>`;
const addresses = (w: Wallet) =>
  w.addresses
    .map(
      (a) =>
        `<div class="wallet-address"><span class="hint">${esc(a.networkId)}</span><code>${esc(a.address)}</code><button type="button" class="iconbutton" data-action="wallets-copy" data-copy-address="${esc(a.address)}" aria-label="Copier l’adresse ${esc(a.networkId)}">${icon("copy", 18)}</button></div>`,
    )
    .join("");
const verification = (b: Backup) =>
  `<span class="badge">${b.status === "verified" ? "Vérifiée localement" : "Vérification en attente"}</span>`;
export function walletsPage(meta: Screen) {
  guard();
  const rows = tab === "wallets" ? wallets : backups;
  return frame(
    meta,
    `<div class="wallets-toolbar"><div class="segment" role="group" aria-label="Afficher"><button type="button" data-action="wallets-tab" data-tab="wallets" aria-pressed="${tab === "wallets"}" class="${tab === "wallets" ? "active" : ""}">Portefeuilles</button><button type="button" data-action="wallets-tab" data-tab="backups" aria-pressed="${tab === "backups"}" class="${tab === "backups" ? "active" : ""}">Sauvegardes</button></div><form id="wallets-search-form">${
      tab === "wallets"
        ? `<label class="field"><span class="sr-only">Rechercher un wallet</span><input name="query" type="search" placeholder="Nom ou adresse…" maxlength="120" value="${esc(query)}"></label><label class="field"><span class="sr-only">Famille</span><select name="family">${[
            ["", "Toutes les familles"],
            ["evm", "EVM"],
            ["ed25519", "Solana"],
            ["watch", "Lecture seule"],
          ]
            .map(
              ([value, label]) =>
                `<option value="${value}" ${family === value ? "selected" : ""}>${label}</option>`,
            )
            .join("")}</select></label>`
        : `<label class="checkrow"><input name="archived" type="checkbox" ${archived ? "checked" : ""}>Sauvegardes archivées</label>`
    }<button class="iconbutton paper" aria-label="Appliquer les filtres" ${loading ? "disabled" : ""}>${icon("search", 18)}</button></form></div>${error ? `<p class="account-error" role="alert">${esc(error)}</p><a class="button soft" href="${href("S061")}">Ouvrir MCP</a>` : ""}${loading ? '<p role="status">Chargement des wallets…</p>' : ""}<div class="wallets-list">${tab === "wallets" ? wallets.map((w) => `<article class="card wallet-card"><div class="wallet-heading"><strong>${esc(w.label)}</strong><span class="badge">${w.family === "ed25519" ? "Solana" : esc(w.family.toUpperCase())}</span></div>${addresses(w)}<p class="hint">${w.signing.length ? "Signature locale" : "Lecture seule"}${w.verifiedAt ? ` · Sauvegarde vérifiée ${esc(stamp(w.verifiedAt))}` : ""}</p>${button("wallet", "Détails", w.id)}</article>`).join("") : backups.map((b) => `<article class="card wallet-card"><strong>${esc(b.sourceLabel)}</strong><p>${esc(stamp(b.createdAt))} · ${b.walletCount} portefeuille${b.walletCount > 1 ? "s" : ""}</p>${verification(b)}${button("backup", "Détails", b.id)}</article>`).join("")}</div>${!rows.length && !loading && !error ? empty(tab === "wallets" ? "Aucun wallet dans cette vue" : "Aucune sauvegarde dans cette vue", tab === "wallets" ? "Le catalogue affiche les portefeuilles des sauvegardes vérifiées de ton compte." : "Modifie le filtre pour consulter les sauvegardes archivées.") : ""}${next ? `<button class="button soft" data-action="wallets-more" ${loading ? "disabled" : ""}>Charger la suite</button>` : ""}${pageRefresh("wallets-refresh", "Actualiser les wallets", loading)}`,
    { title: "Wallets", subtitle: "" },
  );
}
async function detail(kind: "wallet" | "backup", id: string) {
  const ticket = ++detailGeneration,
    key = currentOwner();
  showOverlay(
    "wallets",
    kind === "wallet" ? "Portefeuille" : "Sauvegarde",
    '<p role="status">Chargement…</p>',
  );
  try {
    let body: string;
    if (kind === "wallet") {
      const w = await request<Wallet>("/wallets/" + id);
      body = `<strong>${esc(w.label)}</strong>${addresses(w)}<p class="hint">${w.signing.length ? "Signature locale · " + esc(w.signing.join(", ")) : "Lecture seule"}</p>${w.backupId ? button("backup", "Voir la sauvegarde", w.backupId) : ""}`;
    } else {
      const b = await request<Backup>("/wallets/backups/" + id);
      body = `<strong>${esc(b.sourceLabel)}</strong><p>${esc(stamp(b.createdAt))}</p>${verification(b)}${b.verifiedAt ? `<p class="hint">Vérifiée ${esc(stamp(b.verifiedAt))}</p>` : ""}<div class="wallets-list">${b.catalogue?.wallets.map((w) => `<article class="wallet-detail"><strong>${esc(w.label)}</strong>${addresses(w)}</article>`).join("") ?? ""}</div><p class="hint">La restauration et la signature utilisent le client local autorisé.</p>`;
    }
    if (
      ticket === detailGeneration &&
      key === currentOwner() &&
      route().id === "S157" &&
      overlayKind() === "wallets"
    )
      showOverlay(
        "wallets",
        kind === "wallet" ? "Portefeuille" : "Sauvegarde",
        `<div class="wallet-detail">${body}</div>`,
      );
  } catch (e) {
    if (
      ticket === detailGeneration &&
      key === currentOwner() &&
      route().id === "S157" &&
      overlayKind() === "wallets"
    )
      showOverlay(
        "wallets",
        "Détail indisponible",
        `<p role="alert" class="account-error">${esc(problem(e))}</p>`,
      );
  }
}
export async function walletsAction(
  name: string,
  target: HTMLElement,
  render: () => void,
) {
  if (route().id !== "S157" || !state.authenticated) return;
  guard();
  if (name === "wallets-copy") {
    const address = target.dataset.copyAddress;
    if (address) {
      await navigator.clipboard.writeText(address);
      notify("Adresse copiée.");
    }
    return;
  }
  if (name === "wallets-wallet" || name === "wallets-backup") {
    if (target.dataset.id)
      await detail(
        name === "wallets-wallet" ? "wallet" : "backup",
        target.dataset.id,
      );
    return;
  }
  if (name === "wallets-tab") {
    tab = target.dataset.tab === "backups" ? "backups" : "wallets";
    wallets = [];
    backups = [];
    next = null;
  }
  await load(render, name === "wallets-more");
}
export async function walletsSubmit(form: HTMLFormElement, render: () => void) {
  const values = new FormData(form);
  query = String(values.get("query") ?? "").slice(0, 120);
  family = String(values.get("family") ?? "");
  archived = values.get("archived") === "on";
  await load(render);
}
