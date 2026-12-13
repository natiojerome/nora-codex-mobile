import { compactNumber, shortTimestamp } from "./format.js";
import { icon } from "./design-kit.js";
import { route } from "./router.js";
import { request } from "./api.js";
import { state } from "./state.js";
import { selection, progress } from "./conversations.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc, notify } from "./ui.js";
interface Telemetry {
  available: boolean;
  fetchedAt?: string;
  limits: {
    id: string;
    name: string | null;
    windows: {
      minutes: number;
      remainingPercent: number;
      resetsAt: string | null;
    }[];
  }[];
}
interface Limits {
  readOnlyMaxAttempts?: number;
  maxReadOnlyAttempts?: number;
  version: number;
  apiAttemptsPerDay: number | null;
  allowPaidRouting: boolean;
  reservedToday: number;
  resetsAt: string;
  cooldowns: { provider: string; until: string }[];
}
let telemetry: Telemetry | null = null,
  limits: Limits | null = null,
  identity = "",
  at = 0,
  pending = false;
let openedAt = "",
  epoch = 0;
let view: "resources" | "limits" = "resources";
let dialog = false,
  error = "",
  saving = false;
let draft: {
  api: string;
  paid: boolean;
  version: number;
  attempts: string;
} | null = null;
const key = () =>
  state.account?.account?.id +
  ":" +
  (selection()?.provider ?? state.engine?.profile?.provider ?? "chatgpt");
const duration = (m: number) =>
  m % 1440 === 0 ? m / 1440 + " j" : m % 60 === 0 ? m / 60 + " h" : m + " min";
const date = (v: string | null | undefined) =>
  v
    ? new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: state.engine?.profile?.timezone ?? "UTC",
      }).format(new Date(v))
    : "Non communiqué";
function context() {
  const m = state.missions
    .filter((m) => m.sessionId === state.session)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .at(-1);
  const chosen = selection();
  const p =
    m &&
    (!chosen ||
      (m.engine?.model === chosen.model &&
        m.engine?.provider === chosen.provider))
      ? progress.get(m.id)
      : null;
  return p?.inputTokens !== undefined && p.contextWindow
    ? {
        input: p.inputTokens,
        cached: p.cachedInputTokens,
        written: p.cacheWriteInputTokens,
        restored: p.restored,
        window: p.contextWindow,
        percent: Math.round((100 * p.inputTokens) / p.contextWindow),
      }
    : null;
}
export function usageBadge() {
  const c = context();
  const q =
    identity === key() && telemetry?.available
      ? telemetry.limits
          .filter((l) => l.id === "codex" || l.id === selection()?.model)
          .flatMap((l) => l.windows)
          .sort((a, b) => a.remainingPercent - b.remainingPercent)[0]
      : null;
  const zone = state.engine?.profile?.timezone ?? "UTC";
  const day = (value: Date) =>
    new Intl.DateTimeFormat("fr-FR", { timeZone: zone }).format(value);
  const reset = q?.resetsAt
    ? day(new Date(q.resetsAt)) === day(new Date())
      ? new Intl.DateTimeFormat("fr-FR", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: zone,
        }).format(new Date(q.resetsAt))
      : shortTimestamp(q.resetsAt, zone)
    : "—";
  return `<button class="usage-badge" data-action="usage-open" aria-label="Contexte utilisé : ${c ? c.percent + "%" : "non communiqué"}. Quota restant : ${q ? Math.round(q.remainingPercent) + "%" : "non communiqué"}. Reset : ${esc(reset)}. Ouvrir les détails" title="Contexte utilisé et quota restant le plus contraint"><span><i class="resource-dot"></i>Contexte <b>${c ? c.percent + "%" : "—"}</b></span><span><i class="resource-dot"></i>Quota <b>${q ? Math.round(q.remainingPercent) + "%" : "—"}</b></span><span class="resource-reset">Reset ${esc(reset)} ${icon("chevron", 12)}</span></button>`;
}
export function closeUsage() {
  dialog = false;
  epoch++;
  draft = null;
  if (overlayKind() === "usage") closeOverlay();
}
export function resetUsage() {
  closeUsage();
  telemetry = null;
  limits = null;
  identity = "";
  at = 0;
}
export async function refreshTelemetry(render: () => void, force = false) {
  if (
    !state.authenticated ||
    (!dialog && route().id !== "S021") ||
    document.hidden ||
    pending ||
    (!force && identity === key() && Date.now() - at < 60000)
  )
    return;
  const own = key();
  if (identity !== own) {
    telemetry = null;
    limits = null;
  }
  identity = own;
  pending = true;
  const provider =
    selection()?.provider ?? state.engine?.profile?.provider ?? "chatgpt";
  const results = await Promise.allSettled([
    request<Telemetry>("/telemetry?provider=" + provider),
    request<Limits>("/routing-limits"),
  ]);
  if (own === key()) {
    telemetry = results[0].status === "fulfilled" ? results[0].value : null;
    limits = results[1].status === "fulfilled" ? results[1].value : null;
    at = Date.now();
  }
  pending = false;
  render();
}
export function renderUsage() {
  if (!dialog) return;
  if (
    !state.authenticated ||
    identity !== key() ||
    openedAt !== location.pathname + location.search
  ) {
    closeUsage();
    return;
  }
  const initialized = !!limits && !draft;
  if (limits && !draft)
    draft = {
      api: limits.apiAttemptsPerDay?.toString() ?? "",
      paid: limits.allowPaidRouting,
      version: limits.version,
      attempts: String(limits.readOnlyMaxAttempts ?? 1),
    };
  const api = document.querySelector<HTMLInputElement>("#usage-api-budget"),
    paid = document.querySelector<HTMLInputElement>("#usage-paid-routing");
  if (!initialized && draft && api && paid && !saving) {
    draft.api = api.value;
    draft.paid = paid.checked;
    draft.attempts =
      document.querySelector<HTMLInputElement>("#usage-retries")?.value ??
      draft.attempts;
  }
  const c = context();
  const resources =
    `<section class="resource-metric"><header><h3>Contexte utilisé</h3><strong>${c ? c.percent + "%" : "—"}</strong></header>${c ? `<progress max="100" value="${Math.min(100, c.percent)}" aria-label="Contexte utilisé"></progress><p>${compactNumber(c.input)} / ${compactNumber(c.window)} tokens</p><small>Dernier contexte transmis à ce modèle.</small><p>Cache lu : ${c.cached === null || c.cached === undefined ? "non communiqué" : compactNumber(c.cached) + " tokens"}. Cache écrit : ${c.written === null || c.written === undefined ? "non communiqué" : compactNumber(c.written) + " tokens"}.</p><small>Les tokens en cache occupent toujours le contexte. Les tarifs dépendent du fournisseur.</small>${c.restored ? `<p>Continuité : ${c.restored.exchanges} échange(s) repris${c.restored.total !== undefined ? " sur " + c.restored.total : ""}. ${c.restored.summaryRevision ? "Synthèse enregistrée · révision " + c.restored.summaryRevision + "." : "Aucune synthèse enregistrée."} ${c.restored.truncated ? "Le reste de l’historique est consultable par Nora." : ""} ${c.restored.assumed ? "Capacité du modèle inconnue : estimation prudente." : ""}</p>` : ""}` : "<p>Non communiqué par le fournisseur.</p>"}</section>` +
    (telemetry?.available && telemetry.limits.some((l) => l.windows.length)
      ? telemetry.limits
          .map((l) =>
            l.windows
              .map(
                (w) =>
                  `<section class="resource-metric"><header><h3>${esc(l.name ?? l.id)} · ${duration(w.minutes)}</h3><strong>${Math.round(w.remainingPercent)}%</strong></header><progress max="100" value="${w.remainingPercent}" aria-label="Quota restant"></progress><small>Quota restant</small><p>Reset ${esc(date(w.resetsAt))}</p></section>`,
              )
              .join(""),
          )
          .join("")
      : '<section class="resource-metric"><header><h3>Quotas</h3><strong>—</strong></header><p>Quotas non communiqués actuellement.</p></section>') +
    (telemetry?.fetchedAt
      ? `<p class="hint">Lecture ${esc(date(telemetry.fetchedAt))}</p>`
      : "");
  showOverlay(
    "usage",
    view === "resources" ? "Contexte et quotas" : "Limites du profil",
    (error ? `<p role="alert">${esc(error)}</p>` : "") +
      (view === "resources"
        ? resources
        : limits
          ? `<section class="card"><strong>Limites du profil</strong>${limits.apiAttemptsPerDay !== null && limits.reservedToday >= limits.apiAttemptsPerDay ? '<p role="status">Plafond API atteint : les prochains départs attendent le reset ou une modification de la limite.</p>' : ""}<p>${limits.reservedToday} départ(s) de run API réservé(s) aujourd’hui · reset ${esc(date(limits.resetsAt))} (jour UTC).</p>${limits.cooldowns.map((d) => `<p>Pause ${esc(d.provider)} jusqu’au ${esc(date(d.until))}.</p>`).join("")}<label class="field"><span>Départs de runs API maximum / jour</span><input id="usage-api-budget" type="number" min="0" max="10000" value="${draft?.api ?? ""}" placeholder="Pas de plafond configuré" ${saving ? "disabled" : ""}></label><label class="field"><span>Tentatives maximum · lecture seule</span><input id="usage-retries" type="number" min="1" max="${limits.maxReadOnlyAttempts ?? 3}" value="${draft?.attempts ?? 1}" ${saving ? "disabled" : ""}></label><p class="hint">Figé au premier départ. Les écritures incertaines ne sont jamais rejouées automatiquement.</p><label class="checkrow"><input id="usage-paid-routing" type="checkbox" ${draft?.paid ? "checked" : ""} ${saving ? "disabled" : ""}>Autoriser de nouvelles routes facturées</label><p class="hint">Un plafond positif est requis pour ces routes. Un run peut comporter plusieurs requêtes et appels d’outils. Le compteur inclut les API gratuites et les départs incertains. ChatGPT abonnement est distinct. Ce plafond compte des tentatives ; il ne garantit pas un montant en dollars.</p></section>`
          : '<p role="status">Limites indisponibles.</p>'),
    {
      leading:
        view === "limits"
          ? `<button type="button" class="iconbutton" data-action="usage-back" aria-label="Retour aux ressources">${icon("back", 20)}</button>`
          : "",
      footer:
        view === "resources"
          ? `<button class="button soft" data-action="usage-refresh" ${pending ? "disabled" : ""}>${pending ? "Actualisation…" : "Actualiser"}</button>${limits ? '<button class="button soft" data-action="usage-limits">Limites du profil</button>' : ""}`
          : `<button class="button primary" data-action="usage-save" ${saving || !limits ? "disabled" : ""}>${saving ? "Enregistrement…" : "Enregistrer"}</button>`,
    },
  );
}

export async function usageAction(action: string, render: () => void) {
  if (action === "usage-open") {
    epoch++;
    view = "resources";
    dialog = true;
    error = "";
    openedAt = location.pathname + location.search;
    draft = null;
    if (identity !== key()) {
      limits = null;
      telemetry = null;
      at = 0;
    }
    identity = key();
    renderUsage();
    await refreshTelemetry(render, true);
    return;
  }
  if (action === "usage-limits" || action === "usage-back") {
    renderUsage(); // capture current edits before changing the view
    view = action === "usage-limits" ? "limits" : "resources";
    renderUsage();
    return;
  }
  if (action === "usage-refresh") {
    error = "";
    draft = null;
    await refreshTelemetry(render, true);
    return;
  }
  if (action !== "usage-save" || saving || !limits) return;
  const value =
    document.querySelector<HTMLInputElement>("#usage-api-budget")!.value;
  const desired = {
    readOnlyMaxAttempts: Number(
      document.querySelector<HTMLInputElement>("#usage-retries")!.value,
    ),
    apiAttemptsPerDay: value === "" ? null : Number(value),
    allowPaidRouting: document.querySelector<HTMLInputElement>(
      "#usage-paid-routing",
    )!.checked,
  };
  if (
    (desired.apiAttemptsPerDay !== null &&
      (!Number.isInteger(desired.apiAttemptsPerDay) ||
        desired.apiAttemptsPerDay < 0 ||
        desired.apiAttemptsPerDay > 10000)) ||
    (desired.allowPaidRouting && !desired.apiAttemptsPerDay)
  ) {
    error =
      "Indique un plafond entier positif pour autoriser des routes facturées.";
    renderUsage();
    return;
  }
  const own = key(),
    ticket = epoch;
  saving = true;
  if (draft) {
    draft.api = value;
    draft.paid = desired.allowPaidRouting;
    draft.attempts = String(desired.readOnlyMaxAttempts);
  }
  error = "";
  renderUsage();
  try {
    const saved = await request<Limits>("/routing-limits", "PATCH", {
      expectedVersion: draft?.version ?? limits.version,
      ...desired,
    }).catch(async (e) => {
      const actual = await request<Limits>("/routing-limits");
      if (
        actual.apiAttemptsPerDay === desired.apiAttemptsPerDay &&
        actual.allowPaidRouting === desired.allowPaidRouting &&
        (actual.readOnlyMaxAttempts ?? 1) === desired.readOnlyMaxAttempts
      )
        return actual;
      throw e;
    });
    if (own === key()) {
      limits = saved;
      if (epoch === ticket) closeUsage();
      notify("Limites du profil enregistrées.");
    }
  } catch (e) {
    if (own === key() && ticket === epoch) {
      error = e instanceof Error ? e.message : "Enregistrement à vérifier.";
    }
  } finally {
    saving = false;
    renderUsage();
  }
}
