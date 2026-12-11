import { assistantName } from "./assistant.js";
import { request, ApiError } from "./api.js";
import { state } from "./state.js";
import { showOverlay, closeOverlay, overlayKind } from "./overlays.js";
import { esc } from "./ui.js";
import { icon } from "./design-kit.js";
interface Context {
  workPlan?: import("./conversation-work.js").ConversationWork["workPlan"];
  steps: {
    id: string;
    name: string;
    role: string;
    objective: string;
    engine?: { provider: string; model: string } | null;
    status: string;
    result: string | null;
    errorCode: string | null;
    resultTruncated: boolean;
  }[];
  phase: string | null;
}
interface Child {
  id: string;
  status: string;
  version: number;
  policy: string;
  engine?: { provider: string; model: string };
  errorCode: string | null;
  result: string | null;
}
interface Events {
  items: {
    sequence: number;
    kind: string;
    data: Record<string, unknown>;
    createdAt: string;
  }[];
  nextAfter: number | null;
}
interface Review {
  id: string;
  child: Child | null;
  events: Events;
  checked: boolean;
  key: string;
  uncertain: boolean;
  fresh: boolean;
}
interface Dialog {
  selected: string | null;
  id: string;
  owner: string;
  location: string;
  data: Context | null;
  error: string;
  busy: boolean;
  review: Review | null;
  polling: boolean;
  lastRead: number;
  readVersion: number;
}
let current: Dialog | null = null;
const pending = new Set<string>();
const labels: Record<string, string> = {
  queued: "En attente",
  running: "En cours",
  succeeded: "Terminé",
  failed: "Échec",
  cancelled: "Annulé",
  needs_reconciliation: "À vérifier",
};
const sameAccount = (d: Dialog) =>
  state.authenticated && d.owner === state.account?.account?.id;
const active = (d: Dialog) =>
  current === d &&
  sameAccount(d) &&
  d.location === location.pathname + location.search;
export function closeDelegation() {
  current = null;
  if (overlayKind() === "delegation") closeOverlay();
}
function captureChecked(d: Dialog) {
  const r = d.review,
    field = document.querySelector<HTMLInputElement>(
      "#delegation-effects-verified",
    );
  if (
    r?.child &&
    field?.dataset.child === r.id &&
    field.dataset.version === String(r.child.version)
  )
    r.checked = field.checked;
}
const providerLabel = (id: string) =>
  id === "chatgpt"
    ? "ChatGPT"
    : id === "openai-api"
      ? "OpenAI API"
      : id === "openrouter"
        ? "OpenRouter"
        : id;
function reviewBody(d: Dialog, r: Review) {
  const c = r.child;
  const details = c
    ? `<section class="card"><strong>${r.fresh ? "État actuel" : "Dernier état lu"} · ${esc(labels[c.status] ?? c.status)}</strong><p>Version ${c.version} · ${esc(c.policy)}</p>${c.engine ? `<p class="delegation-model">${esc(providerLabel(c.engine.provider))} · ${esc(c.engine.model)}</p>` : ""}${c.errorCode ? `<p>${esc(c.errorCode)}</p>` : ""}${c.result ? `<details><summary>Rapport</summary><div class="preserve-lines">${esc(c.result)}</div></details>` : ""}</section>`
    : "";
  return `<p class="overlay-caption">Cette tentative a pu modifier le workspace avant son interruption. Vérifie ses effets avant de la clore. La clôture ne relance aucun agent.</p>${details}<section class="card"><h3>Événements enregistrés</h3>${r.events.items.length ? r.events.items.map((e) => `<details><summary>${e.sequence} · ${esc(e.kind)}</summary><time datetime="${esc(e.createdAt)}">${esc(e.createdAt)}</time><div class="doc preserve-lines">${esc(JSON.stringify(e.data, null, 2))}</div></details>`).join("") : "<p>Aucun événement enregistré.</p>"}${r.events.nextAfter !== null ? `<button class="button soft" data-action="delegation-events-more" ${d.busy ? "disabled" : ""}>Événements suivants</button>` : ""}</section><p class="hint">Le journal aide à vérifier l’exécution. Il ne prouve pas l’absence d’effets ; inspecte aussi les fichiers concernés si nécessaire.</p>${c?.status === "needs_reconciliation" ? `<label class="checkrow"><input id="delegation-effects-verified" type="checkbox" data-child="${esc(r.id)}" data-version="${c.version}" ${r.checked ? "checked" : ""} ${d.busy || !r.fresh ? "disabled" : ""}>J’ai vérifié les effets de cette tentative.</label>` : c?.status === "cancelled" ? '<p role="status">Tentative clôturée. Aucun agent n’a été relancé. Cet état sera repris dans la synthèse.</p>' : ""}`;
}
function summary(data: Context) {
  const phase =
    data.phase === "ready"
      ? "Résultats prêts pour " + assistantName()
      : data.phase === "planned"
        ? assistantName() + " prépare la délégation"
        : "Travail confié à l’équipe";
  const counts = Object.entries(labels)
    .map(([status, label]) => {
      const n = data.steps.filter((step) => step.status === status).length;
      return n ? n + " · " + label.toLocaleLowerCase("fr-FR") : "";
    })
    .filter(Boolean)
    .join(" / ");
  return `<p class="overlay-caption" role="status">${phase}${counts ? " · " + esc(counts) : ""}</p>`;
}
export function renderDelegation() {
  const d = current;
  if (!d) return;
  if (!sameAccount(d) || d.location !== location.pathname + location.search) {
    closeDelegation();
    return;
  }
  captureChecked(d);
  const opened = new Set(
    [
      ...document.querySelectorAll<HTMLDetailsElement>(
        "#settings details[data-step-report][open]",
      ),
    ].map((node) => node.dataset.stepReport),
  );
  const r = d.review;
  const step = r ? d.data?.steps.find((s) => s.id === r.id) : null;
  const content = r
    ? reviewBody(d, r)
    : d.data?.steps.length
      ? d.data.steps
          .filter((s) => !d.selected || s.id === d.selected)
          .map(
            (s) =>
              `<article class="card" data-key="delegation-step:${esc(s.id)}"><strong>${esc(s.name)} · ${esc(s.role)}</strong><p>${esc(s.objective)}</p>${s.engine ? `<p class="hint delegation-model">${esc(providerLabel(s.engine.provider))} · ${esc(s.engine.model)}</p>` : ""}<p>${esc(labels[s.status] ?? s.status)}</p>${s.result ? `<details data-step-report="${esc(s.id)}" ${opened.has(s.id) || d.selected === s.id ? "open" : ""}><summary>Contribution</summary><div class="preserve-lines">${esc(s.result)}</div>${s.resultTruncated ? "<p>Rapport affiché partiellement.</p>" : ""}</details>` : ""}${s.errorCode ? `<p>${esc(s.errorCode)}</p>` : ""}${s.status === "needs_reconciliation" ? `<p>Les effets de cette tentative doivent être vérifiés avant une nouvelle écriture. Aucun rejeu automatique.</p><button class="button soft" data-action="delegation-review" data-child="${esc(s.id)}" ${d.busy || pending.has(d.owner + ":" + s.id) ? "disabled" : ""}>Vérifier cette tentative</button>` : ""}</article>`,
          )
          .join("")
      : d.data
        ? "<p>Préparation des demandes confiées à l’équipe.</p>"
        : "";
  showOverlay(
    "delegation",
    r
      ? "Vérifier · " + (step?.name ?? "la tentative")
      : d.selected
        ? (d.data?.steps.find((s) => s.id === d.selected)?.name ??
          "Contribution")
        : "Travail de l’équipe",
    (d.error ? `<p role="alert">${esc(d.error)}</p>` : "") +
      (d.busy ? '<p role="status">Actualisation…</p>' : "") +
      (!r && d.data ? summary(d.data) : "") +
      (!r && !d.selected && d.data?.workPlan
        ? `<section class="card"><h3>Objectif et tâches</h3><p>${esc(d.data.workPlan.objective)}</p><ul>${d.data.workPlan.tasks.map((t) => `<li><strong>${esc(t.title)}</strong> · ${esc(({ pending: "À faire", doing: "En cours", done: "Terminé", blocked: "Bloqué" } as Record<string, string>)[t.status] ?? t.status)}<p>${esc(t.result || t.expected)}</p></li>`).join("")}</ul></section>`
        : "") +
      content,
    {
      ...(r || d.selected
        ? {
            leading: `<button type="button" class="iconbutton" data-action="${r ? "delegation-back" : "delegation-all"}" aria-label="Retour à l’équipe" ${d.busy ? "disabled" : ""}>${icon("back", 20)}</button>`,
          }
        : {}),
      footer: `<button class="button soft" data-action="delegation-refresh" ${d.busy ? "disabled" : ""}>Actualiser</button>${r?.child?.status === "needs_reconciliation" ? `<button class="button primary" data-action="delegation-reconcile" ${d.busy || !r.fresh || pending.has(d.owner + ":" + r.id) ? "disabled" : ""}>${r.uncertain ? "Réessayer la clôture" : "Clore sans rejouer"}</button>` : ""}`,
    },
  );
  const verified = document.querySelector<HTMLInputElement>(
    "#delegation-effects-verified",
  );
  if (verified && r) verified.checked = r.checked;
}
async function readReview(d: Dialog, r: Review) {
  r.fresh = false;
  const [child, events] = await Promise.all([
    request<Child>("/missions/" + r.id),
    request<Events>("/missions/" + r.id + "/events"),
  ]);
  if (!active(d) || d.review !== r) return;
  if (r.child && r.child.version !== child.version) {
    r.checked = false;
    r.key = crypto.randomUUID();
  }
  r.fresh = true;
  r.child = child;
  r.events = events;
  if (child.status !== "needs_reconciliation") r.uncertain = false;
}
async function readParent(d: Dialog) {
  const version = ++d.readVersion;
  d.lastRead = Date.now();
  const data = await request<Context>("/missions/" + d.id + "/delegation");
  if (!active(d) || version !== d.readVersion) return null;
  const changed = JSON.stringify(d.data) !== JSON.stringify(data);
  d.data = data;
  return changed;
}
export async function pollDelegation() {
  const d = current;
  if (
    !d ||
    !active(d) ||
    document.hidden ||
    d.busy ||
    d.polling ||
    d.review ||
    overlayKind() !== "delegation" ||
    !document.querySelector<HTMLDialogElement>("#settings")?.open ||
    !d.data ||
    Date.now() - d.lastRead < 5000 ||
    (d.data.phase === "ready" &&
      !d.data.steps.some((s) => ["queued", "running"].includes(s.status)))
  )
    return;
  d.polling = true;
  const version = d.readVersion + 1;
  try {
    const changed = await readParent(d);
    if (changed === null || !active(d) || d.review || d.busy) return;
    const hadError = !!d.error;
    d.error = "";
    if (changed || hadError) renderDelegation();
  } catch {
    if (active(d) && d.readVersion === version && !d.review && !d.busy) {
      d.error =
        "Suivi momentanément indisponible. Derniers rapports conservés.";
      renderDelegation();
    }
  } finally {
    d.polling = false;
  }
}
export async function delegationAction(action: string, target: HTMLElement) {
  if (action === "delegation-open")
    current = {
      selected: target.dataset.child ?? null,
      id: target.dataset.mission!,
      owner: state.account?.account?.id ?? "",
      location: location.pathname + location.search,
      data: null,
      error: "",
      busy: false,
      review: null,
      polling: false,
      lastRead: 0,
      readVersion: 0,
    };
  const d = current;
  if (!d || d.busy || !sameAccount(d)) return;
  captureChecked(d);
  if (action === "delegation-all") {
    d.selected = null;
    renderDelegation();
    return;
  }
  if (action === "delegation-back") {
    d.review = null;
    d.error = "";
    renderDelegation();
    return;
  }
  if (action === "delegation-review") {
    const step = d.data?.steps.find((s) => s.id === target.dataset.child);
    if (!step || step.status !== "needs_reconciliation") return;
    d.review = {
      id: step.id,
      child: null,
      events: { items: [], nextAfter: null },
      checked: false,
      key: crypto.randomUUID(),
      uncertain: false,
      fresh: false,
    };
  }
  if (
    ![
      "delegation-open",
      "delegation-refresh",
      "delegation-review",
      "delegation-events-more",
      "delegation-reconcile",
    ].includes(action)
  )
    return;
  const r = d.review;
  if (
    action === "delegation-reconcile" &&
    (!r?.child ||
      r.child.status !== "needs_reconciliation" ||
      !r.fresh ||
      !r.checked)
  ) {
    d.error = "Confirme que tu as vérifié les effets de cette tentative.";
    renderDelegation();
    return;
  }
  if (action === "delegation-reconcile" && pending.has(d.owner + ":" + r!.id))
    return;
  d.busy = true;
  d.error = "";
  renderDelegation();
  try {
    if (action === "delegation-reconcile" && r?.child) {
      pending.add(d.owner + ":" + r.id);
      r.fresh = false;
      try {
        const result = await request<Child>(
          "/missions/" + r.id + "/reconcile",
          "POST",
          { expectedVersion: r.child.version, effectsVerified: true },
          r.key,
        );
        if (result.status !== "cancelled")
          throw Error("Clôture non confirmée.");
        if (active(d) && d.review === r) {
          r.child = result;
          r.uncertain = false;
        }
      } catch (e) {
        // Observe the outcome before offering a retry with the same operation key.
        await readReview(d, r).catch(() => {});
        if (r.child?.status !== "cancelled") {
          r.uncertain = !(e instanceof ApiError && e.status < 500);
          throw e;
        }
      } finally {
        pending.delete(d.owner + ":" + r.id);
      }
      try {
        await readParent(d);
      } catch {
        if (active(d))
          d.error =
            "La tentative est clôturée. Le suivi de l’équipe reste à actualiser.";
      }
    } else if (
      action === "delegation-events-more" &&
      r?.events.nextAfter !== null &&
      r
    ) {
      const page = await request<Events>(
        "/missions/" + r.id + "/events?after=" + r.events.nextAfter,
      );
      if (active(d) && d.review === r)
        r.events = {
          items: [...r.events.items, ...page.items],
          nextAfter: page.nextAfter,
        };
    } else if (r) await readReview(d, r);
    else await readParent(d);
  } catch (e) {
    if (active(d))
      d.error = e instanceof Error ? e.message : "Impossible de lire le suivi.";
  } finally {
    if (active(d)) {
      d.busy = false;
      renderDelegation();
    }
  }
}
