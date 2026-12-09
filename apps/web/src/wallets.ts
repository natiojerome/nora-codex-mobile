import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { route, href, go } from "./router.js";
import { frame, empty, stamp } from "./components.js";
import { pageRefresh } from "./page-toolbar.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc, notify } from "./ui.js";
import { icon } from "./design-kit.js";
import type { Screen } from "./catalog.js";
interface Network {
  id: string;
  label: string;
}
interface Wallet {
  id: string;
  label: string;
  family: string;
  addresses: { networkId: string; address: string }[];
  networks?: Network[];
  backupId?: string;
}
interface Backup {
  id: string;
  sourceLabel: string;
  createdAt: string;
  verifiedAt: string | null;
  status: string;
  walletCount: number;
  catalogue?: { wallets: Wallet[]; networks: Network[] };
}
interface Balance {
  networkId: string;
  networkLabel: string;
  status: "available" | "stale" | "unavailable";
  observedAt: string | null;
  coverage: string;
  error?: string;
  assets: {
    id: string;
    symbol: string;
    raw: string;
    amount: string;
    decimals: number;
  }[];
}
let wallets: Wallet[] = [],
  backups: Backup[] = [],
  next: string | null = null,
  query = "",
  archived = false,
  tab = "wallets",
  loading = false,
  error = "",
  owner: string | undefined,
  generation = 0,
  detailGeneration = 0;
let selected: Wallet | null = null,
  balances: Balance[] = [],
  assetLoading = false,
  assetError = "",
  networkFilter = "",
  assetQuery = "",
  showZero = false;
const currentOwner = () => state.account?.account?.id;
const available = () =>
  state.authenticated && ["S157", "S158"].includes(route().id);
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
  archived = false;
  tab = "wallets";
  selected = null;
  balances = [];
  assetError = "";
  assetLoading = false;
  networkFilter = "";
  assetQuery = "";
  showZero = false;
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
    ? "Connecte Wallets dans MCP pour voir tes portefeuilles."
    : e instanceof Error
      ? e.message
      : "Lecture indisponible. Réessaie.";
function addresses(w: Wallet, names: Network[] = w.networks ?? []) {
  const groups = new Map<string, { address: string; networks: string[] }>();
  for (const a of w.addresses) {
    const k = w.family === "evm" ? a.address.toLowerCase() : a.address;
    let group = groups.get(k);
    if (!group) {
      group = { address: a.address, networks: [] };
      groups.set(k, group);
    }
    group.networks.push(
      names.find((n) => n.id === a.networkId)?.label ?? a.networkId,
    );
  }
  return [...groups.values()];
}
const copy = (address: string) =>
  `<span class="wallet-address"><code>${esc(address)}</code><button class="iconbutton" type="button" data-action="wallets-copy" data-copy-address="${esc(address)}" aria-label="Copier l’adresse">${icon("copy", 16)}</button></span>`;
async function load(render: () => void, more = false) {
  guard();
  const ticket = ++generation,
    key = owner;
  loading = true;
  error = "";
  render();
  const params = new URLSearchParams({ limit: "20" });
  if (more && next) params.set("cursor", next);
  if (tab === "wallets" && query) params.set("query", query);
  if (tab === "backups") params.set("archived", String(archived));
  try {
    const p = await request<{
      items: Wallet[] | Backup[];
      nextCursor: string | null;
    }>("/wallets" + (tab === "backups" ? "/backups" : "") + "?" + params);
    if (
      ticket !== generation ||
      key !== currentOwner() ||
      route().id !== "S157"
    )
      return;
    if (tab === "wallets")
      wallets = (
        more ? [...wallets, ...(p.items as Wallet[])] : (p.items as Wallet[])
      ).sort((a, b) => a.label.localeCompare(b.label));
    else
      backups = more
        ? [...backups, ...(p.items as Backup[])]
        : (p.items as Backup[]);
    next = p.nextCursor;
  } catch (e) {
    if (ticket === generation && key === currentOwner()) error = problem(e);
  } finally {
    if (
      ticket === generation &&
      key === currentOwner() &&
      route().id === "S157"
    ) {
      loading = false;
      render();
    }
  }
}
async function loadAssets(render: () => void, refresh = false) {
  const id = route().wallet;
  if (!id) return;
  const ticket = ++detailGeneration,
    key = currentOwner();
  assetLoading = true;
  assetError = "";
  render();
  try {
    const p = await request<{ walletId: string; networks: Balance[] }>(
      "/wallets/" + id + "/assets" + (refresh ? "?refresh=true" : ""),
    );
    if (
      ticket !== detailGeneration ||
      key !== currentOwner() ||
      route().wallet !== id ||
      route().id !== "S158"
    )
      return;
    balances = p.networks;
  } catch (e) {
    if (ticket === detailGeneration && key === currentOwner())
      assetError = problem(e);
  } finally {
    if (
      ticket === detailGeneration &&
      key === currentOwner() &&
      route().wallet === id &&
      route().id === "S158"
    ) {
      assetLoading = false;
      render();
    }
  }
}
export async function prepareWallets(id: string, render: () => void) {
  if (route().id !== id) return;
  if (!["S157", "S158"].includes(id)) {
    generation++;
    detailGeneration++;
    loading = false;
    assetLoading = false;
    if (overlayKind() === "wallets") closeOverlay();
    return;
  }
  if (!state.authenticated) {
    resetWallets();
    return;
  }
  guard();
  if (id === "S157") {
    detailGeneration++;
    await load(render);
    return;
  }
  generation++;
  selected = null;
  balances = [];
  assetError = "";
  networkFilter = "";
  assetQuery = "";
  showZero = false;
  const walletId = route().wallet;
  if (!walletId) {
    assetError = "Portefeuille introuvable.";
    return;
  }
  const ticket = ++detailGeneration,
    key = currentOwner();
  assetLoading = true;
  render();
  try {
    const w = await request<Wallet>("/wallets/" + walletId);
    if (
      ticket !== detailGeneration ||
      key !== currentOwner() ||
      route().wallet !== walletId ||
      route().id !== "S158"
    )
      return;
    selected = w;
    await loadAssets(render);
  } catch (e) {
    if (
      ticket === detailGeneration &&
      key === currentOwner() &&
      route().wallet === walletId
    ) {
      assetLoading = false;
      assetError = problem(e);
      render();
    }
  }
}
function assetPage(meta: Screen) {
  const visible = balances.filter(
      (b) => !networkFilter || b.networkId === networkFilter,
    ),
    rows = visible.flatMap((b) =>
      b.assets
        .filter(
          (a) =>
            (showZero || !/^0$/.test(a.raw)) &&
            (!assetQuery ||
              [a.symbol, a.id].some((s) =>
                s.toLowerCase().includes(assetQuery.toLowerCase()),
              )),
        )
        .map((a) => ({ ...a, networkLabel: b.networkLabel })),
    );
  return frame(
    meta,
    `${
      selected
        ? `<div class="wallet-identities">${addresses(selected)
            .map(
              (a) =>
                `<div>${copy(a.address)}<span class="wallet-networks">${esc(a.networks.join(", "))}</span></div>`,
            )
            .join("")}</div>`
        : ""
    }<form id="wallets-assets-filter" class="wallets-assets-filter"><label class="field"><span class="sr-only">Réseau</span><select name="network"><option value="">Tous les réseaux</option>${(selected?.networks ?? []).map((n) => `<option value="${esc(n.id)}" ${networkFilter === n.id ? "selected" : ""}>${esc(n.label)}</option>`).join("")}</select></label><label class="field"><span class="sr-only">Rechercher un actif</span><input type="search" name="asset" placeholder="Rechercher un actif…" value="${esc(assetQuery)}"></label><label class="checkrow"><input type="checkbox" name="zero" ${showZero ? "checked" : ""}>Afficher les soldes nuls</label><button class="button soft" type="submit">Filtrer</button></form>${assetLoading ? '<p role="status">Lecture des soldes…</p>' : ""}${assetError ? `<p class="account-error" role="alert">${esc(assetError)}</p>` : ""}${visible
      .filter((b) => b.status !== "available")
      .map(
        (b) =>
          `<p class="wallet-network-error" role="status"><strong>${esc(b.networkLabel)}</strong> : ${esc(b.error ?? "Solde indisponible.")}</p>`,
      )
      .join(
        "",
      )}${rows.length ? `<table class="wallet-assets"><thead><tr><th>Actif</th><th>Réseau</th><th>Montant</th></tr></thead><tbody>${rows.map((a) => `<tr><td><strong>${esc(a.symbol)}</strong>${a.symbol === "Jeton Solana" ? `<small title="${esc(a.id)}">${esc(a.id.slice(0, 6) + "…" + a.id.slice(-6))}</small>` : ""}</td><td>${esc(a.networkLabel)}</td><td class="wallet-amount">${esc(a.amount.replace(".", ","))}</td></tr>`).join("")}</tbody></table>` : !assetLoading && !assetError && visible.some((b) => b.status !== "unavailable") ? empty("Aucun actif dans ce filtre", showZero ? "Modifie le réseau ou la recherche." : "Les soldes nuls sont masqués.") : ""}${!assetLoading && visible.length ? `<div class="wallet-coverage">${[...new Set(visible.filter((b) => b.status !== "unavailable").map((b) => b.coverage))].map((c) => `<p>${esc(c)}</p>`).join("")}${visible.some((b) => b.observedAt) ? `<p>Mis à jour ${esc(stamp(visible.find((b) => b.observedAt)!.observedAt!))}</p>` : ""}</div>` : ""}${pageRefresh("wallets-assets-refresh", "Actualiser les actifs", assetLoading)}`,
    { title: selected?.label ?? "Actifs du wallet", subtitle: "" },
  );
}
export function walletsPage(meta: Screen) {
  guard();
  if (meta.id === "S158") return assetPage(meta);
  return frame(
    meta,
    `<div class="wallets-toolbar"><form id="wallets-search-form">${tab === "wallets" ? `<label class="field"><span class="sr-only">Rechercher un wallet</span><input name="query" type="search" placeholder="Nom ou adresse…" maxlength="120" value="${esc(query)}"></label>` : `<label class="checkrow"><input name="archived" type="checkbox" ${archived ? "checked" : ""}>Sauvegardes archivées</label>`}<button class="iconbutton paper" aria-label="Appliquer les filtres" ${loading ? "disabled" : ""}>${icon("search", 18)}</button></form><button type="button" class="button text" data-action="wallets-tab" data-tab="${tab === "wallets" ? "backups" : "wallets"}">${tab === "wallets" ? "Sauvegardes" : "Retour aux wallets"}</button></div>${error ? `<p class="account-error" role="alert">${esc(error)}</p><a class="button soft" href="${href("S061")}">Ouvrir MCP</a>` : ""}${loading ? '<p role="status">Chargement…</p>' : ""}<div class="wallets-list ${tab === "wallets" ? "wallets-compact" : ""}">${
      tab === "wallets"
        ? wallets
            .map(
              (w) =>
                `<article class="wallet-card wallet-row"><strong class="wallet-name">${esc(w.label)}</strong><div class="wallet-identities">${addresses(
                  w,
                )
                  .map(
                    (a) =>
                      `<div class="wallet-identity">${copy(a.address)}<span class="wallet-networks">${esc(a.networks.join(", "))}</span></div>`,
                  )
                  .join(
                    "",
                  )}</div><a class="wallet-details-link" href="${href("S158", { wallet: w.id })}">Voir détails ${icon("chevron", 16)}</a></article>`,
            )
            .join("")
        : backups
            .map(
              (b) =>
                `<article class="card wallet-card"><strong>${esc(b.sourceLabel)}</strong><p>${esc(stamp(b.createdAt))} · ${b.walletCount} portefeuilles</p><button class="button text" data-action="wallets-backup" data-id="${esc(b.id)}">Voir détails</button></article>`,
            )
            .join("")
    }</div>${!(tab === "wallets" ? wallets : backups).length && !loading && !error ? empty(tab === "wallets" ? "Aucun wallet dans cette vue" : "Aucune sauvegarde dans cette vue", "Modifie la recherche ou le filtre.") : ""}${next ? `<button class="button soft" data-action="wallets-more" ${loading ? "disabled" : ""}>Charger la suite</button>` : ""}${pageRefresh("wallets-refresh", "Actualiser les wallets", loading)}`,
    { title: "Wallets", subtitle: "" },
  );
}
async function backupDetail(id: string) {
  const ticket = ++detailGeneration,
    key = currentOwner();
  showOverlay("wallets", "Sauvegarde", '<p role="status">Chargement…</p>');
  try {
    const b = await request<Backup>("/wallets/backups/" + id);
    if (
      ticket !== detailGeneration ||
      key !== currentOwner() ||
      overlayKind() !== "wallets"
    )
      return;
    showOverlay(
      "wallets",
      "Sauvegarde",
      `<strong>${esc(b.sourceLabel)}</strong><p>${esc(stamp(b.createdAt))} · ${b.walletCount} portefeuilles</p>${(
        b.catalogue?.wallets ?? []
      )
        .map(
          (w) =>
            `<div class="wallet-detail"><strong>${esc(w.label)}</strong>${addresses(
              w,
              b.catalogue?.networks,
            )
              .map(
                (a) =>
                  `<div>${copy(a.address)}<small>${esc(a.networks.join(", "))}</small></div>`,
              )
              .join("")}</div>`,
        )
        .join("")}`,
    );
  } catch (e) {
    if (
      ticket === detailGeneration &&
      key === currentOwner() &&
      overlayKind() === "wallets"
    )
      showOverlay(
        "wallets",
        "Sauvegarde",
        `<p class="account-error" role="alert">${esc(problem(e))}</p>`,
      );
  }
}
export async function walletsAction(
  name: string,
  target: HTMLElement,
  render: () => void,
) {
  if (!available()) return;
  guard();
  if (name === "wallets-copy") {
    if (target.dataset.copyAddress) {
      await navigator.clipboard.writeText(target.dataset.copyAddress);
      notify("Adresse copiée.");
    }
    return;
  }
  if (name === "wallets-backup") {
    if (target.dataset.id) await backupDetail(target.dataset.id);
    return;
  }
  if (name === "wallets-wallet") {
    if (target.dataset.id) go("S158", { wallet: target.dataset.id });
    return;
  }
  if (name === "wallets-assets-refresh") {
    await loadAssets(render, true);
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
  if (form.id === "wallets-assets-filter") {
    networkFilter = String(values.get("network") ?? "");
    assetQuery = String(values.get("asset") ?? "");
    showZero = values.get("zero") === "on";
    render();
    return;
  }
  query = String(values.get("query") ?? "").slice(0, 120);
  archived = values.get("archived") === "on";
  await load(render);
}
