import { request } from "./api.js";
import { state } from "./state.js";
import { showOverlay, overlayKind, closeOverlay } from "./overlays.js";
import { esc } from "./ui.js";
import { icon } from "./design-kit.js";
interface Plan {
  id: string;
  scope: "project" | "conversation";
  revision: number;
  objective: string;
  tasks: {
    id: string;
    title: string;
    expected: string;
    status: string;
    result: string;
  }[];
}
interface Page {
  current?: Plan | null;
  reason?: "mission" | "updated" | null;
  items: Plan[];
  next: string | null;
}
export const durablePlans = new Map<string, { data: Page; error: boolean }>();
let generation = 0;
const readTickets = new Map<string, number>();
const key = (session: string) =>
  `${state.account?.account?.id ?? "owner"}:${session}`;
export function resetDurableWork() {
  generation++;
  durablePlans.clear();
  readTickets.clear();
  dialog = null;
  if (overlayKind() === "durable-work") closeOverlay();
}
export async function loadDurableWork(session: string, valid: () => boolean) {
  const k = key(session),
    epoch = generation;
  const ticket = (readTickets.get(k) ?? 0) + 1;
  readTickets.set(k, ticket);
  try {
    const data = await request<Page>(`/sessions/${session}/work-plans`);
    if (
      !Array.isArray(data?.items) ||
      !data.items.every((p) => p && Array.isArray(p.tasks))
    )
      throw Error("Plans indisponibles");
    if (
      valid() &&
      epoch === generation &&
      key(session) === k &&
      readTickets.get(k) === ticket
    ) {
      if (data.current && !Array.isArray(data.current.tasks))
        throw Error("Plan invalide");
      if (data.current)
        data.items = [
          data.current,
          ...data.items.filter((p) => p.id !== data.current!.id),
        ];
      durablePlans.set(k, { data, error: false });
    }
  } catch {
    if (
      valid() &&
      epoch === generation &&
      key(session) === k &&
      readTickets.get(k) === ticket
    ) {
      const old = durablePlans.get(k);
      durablePlans.set(k, {
        data: old?.data ?? { items: [], next: null },
        error: true,
      });
    }
  }
}
const labels: Record<string, string> = {
  pending: "À faire",
  doing: "En cours",
  done: "Terminé",
  blocked: "Bloqué",
  cancelled: "Annulé",
};
function summary(p: Plan) {
  const words: Record<string, [string, string]> = {
    pending: ["à faire", "à faire"],
    doing: ["en cours", "en cours"],
    done: ["terminée", "terminées"],
    blocked: ["bloquée", "bloquées"],
    cancelled: ["annulée", "annulées"],
  };
  return Object.entries(words)
    .flatMap(([status, label]) => {
      const n = p.tasks.filter((t) => t.status === status).length;
      return n ? [`${n} ${label[n === 1 ? 0 : 1]}`] : [];
    })
    .join(" · ");
}
export function durableWorkControl() {
  if (!state.authenticated || !state.session) return "";
  const entry = state.session
    ? durablePlans.get(key(state.session))
    : undefined;
  const active =
    entry?.data.current ??
    entry?.data.items.find((p) =>
      p.tasks.some((t) => !["done", "cancelled"].includes(t.status)),
    );
  return `<button class="button text durable-work-control" data-action="work-open" aria-haspopup="dialog">${icon("checklist", 17)}<span>${active ? esc(summary(active)) : "Suivi des tâches"}</span>${entry?.error ? '<span aria-label="Actualisation indisponible">!</span>' : ""}</button>`;
}
const tasks = (p: Plan) =>
  `<ul class="durable-work-tasks">${p.tasks.map((t) => `<li><strong>${esc(t.title)}</strong><small>${esc(labels[t.status] ?? t.status)}</small><p>${esc(t.expected)}</p>${t.status === "blocked" ? `<button class="button soft" data-action="unblock-draft" data-task="${esc(t.title)}" data-need="${esc(t.result || t.expected)}">Préparer ma réponse</button>` : ""}${t.result ? `<p class="work-result">${esc(t.result)}</p>` : ""}</li>`).join("")}</ul>`;
function content(data: Page, error: boolean) {
  return `${error ? '<p role="alert">Actualisation indisponible. Dernier état conservé.</p>' : ""}${data.items.length ? data.items.map((p) => `<details class="chat-plan" data-key="durable:${esc(p.id)}" data-preserve-open><summary><span>${esc(p.objective)}</span>${icon("down", 14)}</summary><p>${p.scope === "project" ? "Plan du projet" : "Plan de la conversation"} · ${esc(summary(p))}</p>${p.id === data.current?.id ? `<p>Plan courant · ${data.reason === "mission" ? "lié à la demande" : "dernier plan actif modifié"}</p>` : ""}${tasks(p)}<button class="button text" data-action="work-history" data-plan="${esc(p.id)}">Étapes précédentes</button></details>`).join("") : "<p>Aucun plan enregistré pour ce contexte.</p>"}${data.next ? `<button class="button soft" data-action="work-more" data-before="${esc(data.next)}">Afficher les autres plans</button>` : ""}`;
}
let dialog: {
  session: string;
  owner: string;
  epoch: number;
  data: Page;
} | null = null;
export async function durableWorkAction(action: string, target: HTMLElement) {
  const session = state.session;
  if (!session) return;
  if (action === "work-open") {
    const k = key(session),
      epoch = generation;
    dialog = {
      session,
      owner: k,
      epoch,
      data: durablePlans.get(k)?.data ?? { items: [], next: null },
    };
    const opened = dialog;
    showOverlay(
      "durable-work",
      "Suivi des tâches",
      durablePlans.has(k)
        ? content(dialog.data, false)
        : '<p role="status">Chargement du suivi…</p>',
      {
        tools:
          '<button class="iconbutton" data-action="work-open" aria-label="Actualiser le suivi">' +
          icon("refresh", 18) +
          "</button>",
      },
    );
    await loadDurableWork(session, () => state.session === session);
    if (
      dialog === opened &&
      state.session === session &&
      key(session) === k &&
      epoch === generation &&
      overlayKind() === "durable-work"
    ) {
      const entry = durablePlans.get(k)!;
      dialog.data = entry.data;
      showOverlay(
        "durable-work",
        "Suivi des tâches",
        content(entry.data, entry.error),
        {
          tools:
            '<button class="iconbutton" data-action="work-open" aria-label="Actualiser le suivi">' +
            icon("refresh", 18) +
            "</button>",
        },
      );
    }
    return;
  }
  const d = dialog;
  if (
    !d ||
    d.session !== session ||
    d.owner !== key(session) ||
    d.epoch !== generation ||
    overlayKind() !== "durable-work"
  )
    return;
  const valid = () =>
    dialog === d &&
    state.session === session &&
    d.owner === key(session) &&
    d.epoch === generation &&
    overlayKind() === "durable-work";
  if (action === "work-more") {
    try {
      const page = await request<Page>(
        `/sessions/${session}/work-plans?before=${encodeURIComponent(target.dataset.before ?? "")}`,
      );
      if (!valid()) return;
      d.data = {
        ...d.data,
        items: [
          ...d.data.items,
          ...page.items.filter((p) => !d.data.items.some((x) => x.id === p.id)),
        ],
        next: page.next,
      };
      showOverlay("durable-work", "Suivi des tâches", content(d.data, false));
    } catch {
      if (valid())
        showOverlay("durable-work", "Suivi des tâches", content(d.data, true));
    }
  }
  if (action === "work-history") {
    const planId = target.dataset.plan;
    if (!d.data.items.some((p) => p.id === planId)) return;
    try {
      const history = await request<{
        items: { revision: number; plan: Plan; createdAt: string }[];
        next: number | null;
      }>(
        `/sessions/${session}/work-plans/${planId}${target.dataset.before ? "?before=" + encodeURIComponent(target.dataset.before) : ""}`,
      );
      if (!valid()) return;
      showOverlay(
        "durable-work",
        "Étapes du plan",
        `<button class="button text" data-action="work-open">Revenir aux plans</button>${history.items.map((h) => `<details class="chat-plan"><summary><span>Étape ${h.revision} · ${esc(new Date(h.createdAt).toLocaleString("fr-FR"))}</span></summary><p>${esc(h.plan.objective)}</p>${tasks(h.plan)}</details>`).join("")}${history.next ? `<button class="button text" data-action="work-history" data-plan="${esc(planId!)}" data-before="${history.next}">Étapes plus anciennes</button>` : ""}`,
      );
    } catch {
      if (valid())
        showOverlay("durable-work", "Suivi des tâches", content(d.data, true));
    }
  }
}
