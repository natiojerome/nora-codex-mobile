import type { WorkPlan, WorkPlanInput } from "../contracts/work-plan.js";
import { DomainError } from "../contracts/mission.js";
export function nextWorkPlan(
  current: WorkPlan | null,
  revision: number,
  input: WorkPlanInput,
  amend = false,
): WorkPlan {
  if (
    !Number.isInteger(revision) ||
    revision < 0 ||
    !input.objective?.trim() ||
    input.objective.length > 500 ||
    !Array.isArray(input.tasks) ||
    input.tasks.length < 1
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
        !["pending", "doing", "done", "blocked", "cancelled"].includes(
          t.status,
        ) ||
        typeof t.result !== "string" ||
        t.result.length > 4000 ||
        (["done", "blocked", "cancelled"].includes(t.status) &&
          !t.result.trim())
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
    if (
      current.objective !== plan.objective &&
      (!amend || plan.tasks.some((t) => t.status !== "pending" || t.result))
    )
      throw new DomainError(
        "CONFLICT",
        "Un changement d’objectif exige un amendement explicite ou un nouveau plan.",
      );
    for (const old of current.tasks) {
      const task = plan.tasks.find((t) => t.id === old.id);
      if (!task)
        throw new DomainError(
          "CONFLICT",
          "Conserve les tâches existantes ; annule-les avec un résultat explicite.",
        );
      if (old.title !== task.title || old.expected !== task.expected) {
        if (!amend || task.status !== "pending" || task.result)
          throw new DomainError(
            "CONFLICT",
            "Un critère modifié exige amend=true et une tâche remise à faire sans résultat anticipé.",
          );
      }
    }
    for (const task of plan.tasks)
      if (
        !current.tasks.some((t) => t.id === task.id) &&
        (task.status !== "pending" || task.result)
      )
        throw new DomainError(
          "INVALID",
          "Une nouvelle tâche commence à faire sans résultat anticipé.",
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
