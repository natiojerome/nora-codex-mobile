import type { WorkPlan, WorkPlanInput } from "../contracts/work-plan.js";
import { DomainError } from "../contracts/mission.js";
export function nextWorkPlan(
  current: WorkPlan | null,
  revision: number,
  input: WorkPlanInput,
): WorkPlan {
  if (
    !Number.isInteger(revision) ||
    revision < 0 ||
    !input.objective?.trim() ||
    input.objective.length > 500 ||
    !Array.isArray(input.tasks) ||
    input.tasks.length < 1 ||
    input.tasks.length > 8
  )
    throw new DomainError("INVALID", "Objectif ou liste de tâches invalide.");
  const plan: WorkPlanInput = {
    objective: input.objective.trim(),
    tasks: input.tasks.map((t) => {
      if (
        !/^[a-z0-9-]{1,40}$/.test(t.id) ||
        !t.title?.trim() ||
        t.title.length > 200 ||
        !t.expected?.trim() ||
        t.expected.length > 800 ||
        !["pending", "doing", "done", "blocked"].includes(t.status) ||
        typeof t.result !== "string" ||
        t.result.length > 4000 ||
        (["done", "blocked"].includes(t.status) && !t.result.trim())
      )
        throw new DomainError(
          "INVALID",
          "Chaque tâche doit décrire son résultat attendu et justifier sa fin ou son blocage.",
        );
      return {
        ...t,
        title: t.title.trim(),
        expected: t.expected.trim(),
        result: t.result.trim(),
      };
    }),
  };
  if (new Set(plan.tasks.map((t) => t.id)).size !== plan.tasks.length)
    throw new DomainError(
      "INVALID",
      "Les tâches doivent avoir des identifiants distincts.",
    );
  if (current) {
    const content = (p: WorkPlanInput) =>
      JSON.stringify([
        p.objective,
        p.tasks.map((t) => [t.id, t.title, t.expected, t.status, t.result]),
      ]);
    if (content(current) === content(plan)) return current;
    if (current.revision !== revision)
      throw new DomainError(
        "CONFLICT",
        "Le plan a changé. Relis le plan courant.",
      );
    const contract = (p: WorkPlanInput) =>
      JSON.stringify([
        p.objective,
        p.tasks.map(({ id, title, expected }) => ({ id, title, expected })),
      ]);
    if (contract(current) !== contract(plan))
      throw new DomainError(
        "CONFLICT",
        "Conserve les tâches et critères annoncés ; un autre objectif demande un nouveau plan.",
      );
  } else if (
    revision !== 0 ||
    plan.tasks.some((t) => t.status !== "pending" || t.result)
  )
    throw new DomainError(
      "INVALID",
      "Commence par annoncer les tâches à faire, sans résultat anticipé.",
    );
  return { ...plan, schemaVersion: 1, revision: (current?.revision ?? 0) + 1 };
}
