import { request, type Mission } from "./api.js";
import { esc } from "./ui.js";
import { icon } from "./design-kit.js";
import { avatar } from "./avatars.js";
import { assistantName } from "./assistant.js";
export interface ConversationWork {
  workPlan?: {
    contributionTaskIds?: string[];
    id?: string;
    scope?: "project" | "conversation";
    revision: number;
    objective: string;
    tasks: {
      id: string;
      title: string;
      expected: string;
      status: string;
      result: string;
    }[];
  } | null;
  phase: string | null;
  steps: {
    id: string;
    agentId: string;
    name: string;
    role: string;
    objective: string;
    status: string;
    result: string | null;
    errorCode: string | null;
  }[];
}
export const conversationWork = new Map<
  string,
  { data?: ConversationWork; error: boolean; terminal: boolean }
>();
const reads = new Map<string, Promise<void>>();
export function resetConversationWork() {
  conversationWork.clear();
  reads.clear();
}
export async function loadConversationWork(
  missions: Mission[],
  valid: () => boolean,
) {
  if (document.querySelector("dialog[open]")) return;
  await Promise.allSettled(
    missions
      .filter((m) => m.delegationPhase || m.workPlanId)
      .map((m) => {
        const old = conversationWork.get(m.id);
        if (old?.terminal && !["running", "queued"].includes(m.status)) return;
        if (reads.has(m.id)) return reads.get(m.id);
        let run!: Promise<void>;
        run = (async () => {
          try {
            const data = await request<ConversationWork>(
              "/missions/" + m.id + "/delegation",
            );
            if (valid())
              conversationWork.set(m.id, {
                data,
                error: false,
                terminal: !["running", "queued"].includes(m.status),
              });
          } catch {
            if (valid())
              conversationWork.set(m.id, {
                ...old,
                error: true,
                terminal: false,
              });
          } finally {
            if (reads.get(m.id) === run) reads.delete(m.id);
          }
        })();
        reads.set(m.id, run);
        return run;
      }),
  );
}
export function observeWorkPlan(id: string, value: unknown) {
  const plan = value as ConversationWork["workPlan"];
  if (
    !plan ||
    !Number.isInteger(plan.revision) ||
    typeof plan.objective !== "string" ||
    !Array.isArray(plan.tasks) ||
    !plan.tasks.every(
      (t) =>
        t &&
        [t.id, t.title, t.expected, t.status, t.result].every(
          (x) => typeof x === "string",
        ),
    )
  )
    return;
  const old = conversationWork.get(id);
  if ((old?.data?.workPlan?.revision ?? 0) >= plan.revision) return;
  conversationWork.set(id, {
    ...old,
    error: old?.error ?? false,
    terminal: old?.terminal ?? false,
    data: {
      phase: old?.data?.phase ?? null,
      steps: old?.data?.steps ?? [],
      workPlan: plan,
    },
  });
}
const activityLabel = (text: string) =>
  (text.split(/\r?\n|[.!?](?:\s|$)|\s*\(/, 1)[0] ?? text).trim().slice(0, 180);
const labels: Record<string, string> = {
  pending: "À faire",
  queued: "À venir",
  doing: "En cours",
  running: "En cours",
  done: "Terminé",
  succeeded: "Terminé",
  blocked: "Bloqué",
  failed: "Interrompu",
  cancelled: "Annulé",
  needs_reconciliation: "À clarifier",
};
const statusIcon = (status: string) =>
  icon(
    ["done", "succeeded"].includes(status)
      ? "check"
      : ["doing", "running"].includes(status)
        ? "activity"
        : ["failed", "blocked", "needs_reconciliation"].includes(status)
          ? "info"
          : "clock",
    16,
  );
export function workPlanBlock(m: Mission) {
  const plan = conversationWork.get(m.id)?.data?.workPlan;
  if (!plan) return "";
  const done = plan.tasks.filter((t) => t.status === "done").length;
  return `<details class="chat-plan" data-key="plan:${esc(m.id)}" data-preserve-open ${["running", "queued"].includes(m.status) ? "open" : ""}><summary>${icon("checklist", 17)}<span>${done}/${plan.tasks.length} tâches terminées</span>${icon("down", 14)}</summary><p class="work-objective">${esc(plan.objective)}</p>${plan.id ? `<button class="button text" data-action="work-open">Voir le suivi actuel</button><small>État à cette étape</small>` : ""}<ul>${plan.tasks
    .filter(
      (t) =>
        !plan.contributionTaskIds || plan.contributionTaskIds.includes(t.id),
    )
    .map(
      (t) =>
        `<li data-key="task:${esc(t.id)}" class="work-task ${esc(t.status)}"><span aria-label="${esc(labels[t.status] ?? t.status)}">${statusIcon(t.status)}</span><div><strong>${esc(t.title)}</strong><small>${esc(labels[t.status] ?? t.status)}</small><p>${esc(["done", "blocked", "cancelled"].includes(t.status) ? t.result : t.expected)}</p></div></li>`,
    )
    .join("")}</ul></details>`;
}
export function teamBlock(m: Mission) {
  const value = conversationWork.get(m.id),
    steps = value?.data?.steps ?? [];
  if (!m.delegationPhase && !steps.length) return "";
  return `<details class="chat-team" data-key="team:${esc(m.id)}" data-preserve-open open><summary>${icon("collaborators", 18)}<span>Équipe${steps.length ? ` · ${steps.length}` : ""}</span>${icon("down", 14)}</summary>${value?.error ? '<p role="status">Suivi indisponible. Dernier état conservé.</p>' : ""}${steps.length ? steps.map((s) => `<button class="chat-agent" data-action="delegation-open" data-mission="${esc(m.id)}" data-child="${esc(s.id)}" aria-label="Voir le travail de ${esc(s.name)}"><span class="chat-agent-portrait">${avatar(s.agentId, "", false, false)}</span><span class="chat-agent-name"><strong>${esc(s.name)}</strong><small>${esc(s.role)}</small></span><span class="chat-agent-task" title="${esc(activityLabel(s.objective))}">${esc(activityLabel(s.objective))}</span><span class="chat-agent-state ${esc(s.status)}">${statusIcon(s.status)}<span>${esc(labels[s.status] ?? s.status)}</span></span>${icon("chevron", 14)}</button>`).join("") : `<button class="chat-agent" data-action="delegation-open" data-mission="${esc(m.id)}">Voir les contributions ${icon("chevron", 14)}</button>`}</details>`;
}
export function workActivity(m: Mission) {
  const value = conversationWork.get(m.id),
    steps = value?.data?.steps ?? [];
  const agent = steps.find((s) => s.status === "running");
  const blocked = steps.find((s) =>
    ["needs_reconciliation", "failed"].includes(s.status),
  );
  const title = m.cancelRequested
    ? "Arrêt en cours"
    : agent
      ? `${agent.name} travaille`
      : m.delegationPhase === "ready"
        ? `${assistantName()} rassemble les résultats`
        : m.delegationPhase === "waiting" && blocked
          ? "Une étape demande une clarification"
          : m.delegationPhase === "waiting"
            ? "L’équipe poursuit le travail"
            : (m.attempt ?? 0) > 0 && !m.delegationPhase
              ? `${assistantName()} reprend le travail`
              : m.status === "queued"
                ? "La demande attend son tour"
                : `${assistantName()} travaille`;
  const task = value?.data?.workPlan?.tasks.find((t) => t.status === "doing");
  const detail =
    agent?.objective ??
    task?.title ??
    (m.delegationPhase === "waiting" ? blocked?.objective : undefined) ??
    (m.delegationPhase === "ready"
      ? "Préparation de ta réponse"
      : m.delegationPhase === "waiting"
        ? "Les contributions seront réunies dans ta réponse"
        : "Préparation de la prochaine étape");
  return `<section class="work-activity" role="status" aria-live="polite"><span class="work-pulse" aria-hidden="true"></span><div><strong>${esc(title)}</strong><p>${esc(activityLabel(detail))}</p>${value?.error ? "<small>Actualisation indisponible · dernier état conservé</small>" : ""}</div><button class="iconbutton" data-action="cancel" data-mission="${esc(m.id)}" aria-label="Arrêter cette demande">${icon("stop", 17)}</button></section>`;
}
