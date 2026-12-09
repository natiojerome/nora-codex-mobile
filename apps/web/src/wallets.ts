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
  archived?: boolean;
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
    usd?: {
      price: string;
      value: string;
      source: "DefiLlama";
      asOf: string;
    } | null;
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
let walletArchived = false;
const summaries = new Map<string, Balance[]>();
const currentOwner = () => state.account?.account?.id;
const available = () =>
  state.authenticated && ["S157", "S158"].includes(route().id);
export function resetWallets() {
  generation++;
  detailGeneration++;
  wallets = [];
  summaries.clear();
  walletArchived = false;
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
  `<span class="wallet-address"><code title="${esc(address)}">${esc(address.length > 24 ? address.slice(0, 8) + "…" + address.slice(-6) : address)}</code><button class="iconbutton" type="button" data-action="wallets-copy" data-copy-address="${esc(address)}" aria-label="Copier l’adresse">${icon("copy", 16)}</button></span>`;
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
  if (tab === "wallets") params.set("archived", String(walletArchived));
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
    if (tab === "wallets") void loadSummaries(wallets, ticket, key, render);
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
    summaries.clear();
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
async function loadSummaries(
  items: Wallet[],
  ticket: number,
  key: string | undefined,
  render: () => void,
) {
  const queue = items.filter((w) => !summaries.has(w.id));
  await Promise.all(
    Array.from({ length: Math.min(3, queue.length) }, async () => {
      for (;;) {
        if (
          ticket !== generation ||
          key !== currentOwner() ||
          route().id !== "S157"
        )
          return;
        const w = queue.shift();
        if (!w) return;
        try {
          const p = await request<{ walletId: string; networks: Balance[] }>(
            "/wallets/" + w.id + "/assets",
          );
          if (
            ticket !== generation ||
            key !== currentOwner() ||
            route().id !== "S157"
          )
            return;
          summaries.set(w.id, p.networks);
          render();
        } catch {
          /* Each row retains its explicit unknown value. */
        }
      }
    }),
  );
}
function decimalParts(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return { raw: BigInt(whole + fraction), scale: fraction.length };
}
function total(items: Balance[]) {
  let raw = 0n,
    scale = 0,
    partial = items.some((b) => b.status !== "available"),
    known = false;
  for (const a of items.flatMap((b) => b.assets)) {
    if (!a.usd) {
      if (BigInt(a.raw) !== 0n) partial = true;
      else known = true;
      continue;
    }
    known = true;
    const d = decimalParts(a.usd.value);
    if (d.scale > scale) {
      raw *= 10n ** BigInt(d.scale - scale);
      scale = d.scale;
    }
    raw += d.raw * 10n ** BigInt(scale - d.scale);
  }
  return {
    value: known && (!partial || raw !== 0n) ? fixed(raw, scale) : null,
    partial,
  };
}
function fixed(raw: bigint, scale: number) {
  const neg = raw < 0n,
    value = (neg ? -raw : raw).toString().padStart(scale + 1, "0");
  return (
    (neg ? "-" : "") +
    (scale ? value.slice(0, -scale) + "." + value.slice(-scale) : value)
  );
}
function usd(value: string | null, compact = false) {
  if (value === null) return "—";
  const d = decimalParts(value),
    neg = d.raw < 0n;
  let cents = neg ? -d.raw : d.raw;
  if (d.scale > 2) {
    const unit = 10n ** BigInt(d.scale - 2);
    cents = (cents + unit / 2n) / unit;
  } else cents *= 10n ** BigInt(2 - d.scale);
  if (cents === 0n && d.raw !== 0n) return (neg ? "−" : "") + "<0,01 $US";
  let suffix = "";
  if (compact && cents >= 100000000n) {
    const divisor = cents >= 100000000000n ? 1000000000n : 1000000n;
    suffix = divisor === 1000000000n ? " Md" : " M";
    cents = (cents + divisor / 2n) / divisor;
  }
  const v = cents.toString().padStart(3, "0");
  return (
    (neg ? "−" : "") +
    v.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, " ") +
    "," +
    v.slice(-2) +
    suffix +
    " $US"
  );
}
function quantity(value: string) {
  const [whole = "0", fraction] = value.split(".");
  return (
    whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ") +
    (fraction ? "," + fraction : "")
  );
}
function badges(names: string[]) {
  return `<span class="wallet-network-badges">${names.map((n) => `<span class="wallet-network-badge">${esc(n)}</span>`).join("")}</span>`;
}
function mark(w: Wallet) {
  const sol = w.networks?.every((n) => /solana/i.test(n.label));
  return `<span class="wallet-avatar ${sol ? "is-solana" : ""}" aria-hidden="true">${sol ? '<svg viewBox="0 0 32 32" width="24" height="24"><path d="M8 6h21l-5 5H3zM3 14h21l5 5H8zM8 22h21l-5 5H3z" fill="currentColor"/></svg>' : icon("wallet", 22)}</span>`;
}
function valuation(items: Balance[] | undefined) {
  if (!items)
    return '<strong class="wallet-value is-pending" aria-label="Valeur USD en cours">—</strong>';
  const t = total(items);
  return `<strong class="wallet-value">${usd(t.value, true)}</strong>${t.partial ? '<small class="wallet-value-note">Partiel</small>' : ""}`;
}
function identities(w: Wallet) {
  return addresses(w)
    .map(
      (a) =>
        `<div class="wallet-identity">${copy(a.address)}${badges(a.networks)}</div>`,
    )
    .join("");
}
function assetPage(meta: Screen) {
  const visible = balances.filter(
      (b) => !networkFilter || b.networkId === networkFilter,
    ),
    sum = total(visible),
    rows = visible.flatMap((b) =>
      b.assets
        .filter(
          (a) =>
            (showZero || BigInt(a.raw) !== 0n) &&
            (!assetQuery ||
              [a.symbol, a.id].some((t) =>
                t.toLowerCase().includes(assetQuery.toLowerCase()),
              )),
        )
        .map((a) => ({ ...a, networkLabel: b.networkLabel })),
    ),
    warnings = visible.filter((b) => b.status !== "available");
  return frame(
    meta,
    `${selected ? `<section class="wallet-overview"><div class="wallet-overview-name">${mark(selected)}<div><strong>${esc(selected.label)}</strong><span>Valeur estimée${sum.partial ? " · partielle" : ""}</span></div></div><div class="wallet-overview-value">${assetLoading && !balances.length ? "—" : usd(sum.value)}</div><div class="wallet-identities">${identities(selected)}</div></section>` : ""}
 <form id="wallets-assets-filter" class="wallets-assets-filter"><label class="field"><span class="sr-only">Réseau</span><select name="network"><option value="">Tous</option>${(selected?.networks ?? []).map((n) => `<option value="${esc(n.id)}" ${networkFilter === n.id ? "selected" : ""}>${esc(n.label)}</option>`).join("")}</select></label><label class="field"><span class="sr-only">Rechercher un actif</span><input type="search" name="asset" placeholder="Rechercher…" value="${esc(assetQuery)}"></label><button class="iconbutton paper" type="submit" aria-label="Filtrer les actifs">${icon("search", 18)}</button><label class="checkrow wallet-zero"><input type="checkbox" name="zero" ${showZero ? "checked" : ""}>Soldes nuls</label></form>
 ${assetLoading ? '<p role="status" class="wallet-loading">Actualisation…</p>' : ""}${assetError ? `<p class="account-error" role="alert">${esc(assetError)}</p>` : ""}${warnings.map((b) => `<p class="wallet-network-error" role="status">${esc(b.networkLabel)} : ${esc(b.error ?? "Solde indisponible.")}</p>`).join("")}
 ${rows.length ? `<div class="wallet-asset-list" role="table" aria-label="Actifs du wallet"><div class="wallet-asset-head" role="row"><span role="columnheader">Actif</span><span role="columnheader">Solde / USD</span></div>${rows.map((a) => `<div class="wallet-asset-row" role="row"><div class="wallet-asset-identity" role="cell"><span class="wallet-token-mark" aria-hidden="true">${esc(a.symbol.slice(0, 2))}</span><div><strong>${esc(a.symbol)}</strong><small>${esc(a.networkLabel)}</small>${a.symbol === "Jeton Solana" ? `<small title="${esc(a.id)}">${esc(a.id.slice(0, 6) + "…" + a.id.slice(-6))}</small>` : ""}</div></div><div class="wallet-asset-balance" role="cell"><strong class="wallet-amount" title="${esc(a.amount)}">${esc(quantity(a.amount))}</strong><span class="wallet-usd">${usd(a.usd?.value ?? (BigInt(a.raw) === 0n ? "0" : null))}</span></div></div>`).join("")}</div>` : !assetLoading && !assetError && visible.some((b) => b.status !== "unavailable") ? empty("Aucun actif dans ce filtre", showZero ? "Modifie le réseau ou la recherche." : "Les soldes nuls sont masqués.") : ""}
 ${!assetLoading && visible.length ? `<details class="wallet-coverage"><summary>Données et cours</summary><p>Estimations USD : <a href="https://defillama.com" target="_blank" rel="noopener noreferrer">DefiLlama</a>. Les actifs sans cours sont exclus du total.</p>${[...new Set(visible.filter((b) => b.status !== "unavailable").map((b) => b.coverage))].map((c) => `<p>${esc(c)}</p>`).join("")}${visible.some((b) => b.observedAt) ? `<p>Soldes : ${esc(stamp(visible.find((b) => b.observedAt)!.observedAt!))}</p>` : ""}${visible.flatMap((b) => b.assets).find((a) => a.usd)?.usd ? `<p>Cours : ${esc(stamp(visible.flatMap((b) => b.assets).find((a) => a.usd)!.usd!.asOf))}</p>` : ""}</details>` : ""}${pageRefresh("wallets-assets-refresh", "Actualiser les actifs", assetLoading)}`,
    { title: "Wallet", subtitle: "" },
  );
}
export function walletsPage(meta: Screen) {
  guard();
  if (meta.id === "S158") return assetPage(meta);
  return frame(
    meta,
    `<div class="wallets-toolbar"><form id="wallets-search-form">${tab === "wallets" ? `<label class="field"><span class="sr-only">Rechercher un wallet</span><input name="query" type="search" placeholder="Rechercher…" maxlength="120" value="${esc(query)}"></label><label class="field wallet-status-filter"><span class="sr-only">Wallets affichés</span><select name="walletArchived"><option value="false" ${!walletArchived ? "selected" : ""}>Actifs</option><option value="true" ${walletArchived ? "selected" : ""}>Archivés</option></select></label>` : `<label class="checkrow"><input name="archived" type="checkbox" ${archived ? "checked" : ""}>Sauvegardes archivées</label>`}<button class="iconbutton paper" aria-label="Appliquer les filtres" ${loading ? "disabled" : ""}>${icon("search", 18)}</button></form><button type="button" class="iconbutton paper" data-action="wallets-tab" data-tab="${tab === "wallets" ? "backups" : "wallets"}" aria-label="${tab === "wallets" ? "Sauvegardes" : "Retour aux wallets"}" title="${tab === "wallets" ? "Sauvegardes" : "Retour aux wallets"}">${icon(tab === "wallets" ? "shield" : "back", 18)}</button></div>
 ${error ? `<p class="account-error" role="alert">${esc(error)}</p><a class="button soft" href="${href("S061")}">Ouvrir MCP</a>` : ""}${loading ? '<p role="status">Chargement…</p>' : ""}<div class="wallets-list ${tab === "wallets" ? "wallets-visual" : ""}">${tab === "wallets" ? wallets.map((w) => `<article class="wallet-card wallet-visual-row"><div class="wallet-visual-identity">${mark(w)}<div class="wallet-visual-title"><strong class="wallet-name">${esc(w.label)}</strong><div class="wallet-identities">${identities(w)}</div></div></div><div class="wallet-visual-value">${valuation(summaries.get(w.id))}<a class="wallet-details-link" href="${href("S158", { wallet: w.id })}">Voir détails ${icon("chevron", 14)}</a></div></article>`).join("") : backups.map((b) => `<article class="card wallet-card"><strong>${esc(b.sourceLabel)}</strong><p>${esc(stamp(b.createdAt))} · ${b.walletCount} portefeuilles</p><button class="button text" data-action="wallets-backup" data-id="${esc(b.id)}">Voir détails</button></article>`).join("")}</div>
 ${!(tab === "wallets" ? wallets : backups).length && !loading && !error ? empty(tab === "wallets" ? "Aucun wallet dans cette vue" : "Aucune sauvegarde dans cette vue", "Modifie la recherche ou le filtre.") : ""}${next ? `<button class="button soft" data-action="wallets-more" ${loading ? "disabled" : ""}>Charger la suite</button>` : ""}${pageRefresh("wallets-refresh", "Actualiser les wallets", loading)}`,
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
  if (name === "wallets-refresh") summaries.clear();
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
  walletArchived = values.get("walletArchived") === "true";
  query = String(values.get("query") ?? "").slice(0, 120);
  archived = values.get("archived") === "on";
  await load(render);
}
