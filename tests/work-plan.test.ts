import test from "node:test";
import assert from "node:assert/strict";
import { nextWorkPlan } from "../server/core/work-plan.js";
import { workPlanInput } from "../server/application/work-plan.js";
const input = {
  objective: "Retrouver mes tâches après fermeture",
  tasks: [
    {
      id: "conserver",
      title: "Conserver les tâches",
      expected: "Une tâche ajoutée reste présente après réouverture",
      status: "pending" as const,
      result: "",
    },
  ],
};
test("Work plan: announce first, preserve criteria, finish only with result, idempotent and CAS", () => {
  const plan = nextWorkPlan(null, 0, input);
  assert.equal(plan.revision, 1);
  assert.deepEqual(
    nextWorkPlan(JSON.parse(JSON.stringify(plan)), 0, input),
    plan,
  );
  assert.throws(
    () =>
      nextWorkPlan(null, 0, {
        ...input,
        tasks: [{ ...input.tasks[0]!, status: "done", result: "Prêt" }],
      }),
    { code: "INVALID" },
  );
  assert.throws(
    () =>
      nextWorkPlan(plan, 1, {
        ...input,
        tasks: [{ ...input.tasks[0]!, status: "done" }],
      }),
    { code: "INVALID" },
  );
  assert.throws(
    () => nextWorkPlan(plan, 1, { ...input, objective: "Un autre besoin" }),
    { code: "CONFLICT" },
  );
  const update = {
    ...input,
    tasks: [
      {
        ...input.tasks[0]!,
        status: "done" as const,
        result: "Ajout conservé après réouverture du fichier de tâches.",
      },
    ],
  };
  const done = nextWorkPlan(plan, 1, update);
  assert.equal(done.revision, 2);
  assert.throws(() => nextWorkPlan(plan, 0, update), { code: "CONFLICT" });
  assert.equal(nextWorkPlan(done, 1, update), done);
  assert.throws(
    () =>
      nextWorkPlan(null, 0, {
        ...input,
        tasks: [...input.tasks, ...input.tasks],
      }),
    { code: "INVALID" },
  );
  assert.throws(() =>
    workPlanInput.parse({ expectedRevision: 0, ...input, secret: "forbidden" }),
  );
});

test("Durable work plan evolves explicitly without erasing tasks or inventing outcomes", () => {
  const p = nextWorkPlan(null, 0, input);
  const added = nextWorkPlan(p, 1, {
    ...input,
    tasks: [
      ...input.tasks,
      {
        id: "publier",
        title: "Publier",
        expected: "URL accessible",
        status: "pending",
        result: "",
      },
    ],
  });
  assert.equal(added.tasks.length, 2);
  assert.throws(() => nextWorkPlan(added, 2, input), { code: "CONFLICT" });
  assert.throws(
    () =>
      nextWorkPlan(p, 1, {
        ...input,
        tasks: [{ ...input.tasks[0]!, expected: "Autre" }],
      }),
    { code: "CONFLICT" },
  );
  assert.equal(
    nextWorkPlan(
      p,
      1,
      { ...input, tasks: [{ ...input.tasks[0]!, expected: "Autre" }] },
      true,
    ).revision,
    2,
  );
  assert.throws(
    () =>
      nextWorkPlan(
        p,
        1,
        {
          ...input,
          tasks: [
            {
              ...input.tasks[0]!,
              expected: "Autre",
              status: "done",
              result: "ancien",
            },
          ],
        },
        true,
      ),
    { code: "CONFLICT" },
  );
  const cancelled = nextWorkPlan(p, 1, {
    ...input,
    tasks: [
      {
        ...input.tasks[0]!,
        status: "cancelled",
        result: "Retiré de la demande",
      },
    ],
  });
  assert.equal(cancelled.tasks[0]?.status, "cancelled");
});

test("A changed objective cannot reuse completed outcomes; more than eight tasks are supported", () => {
  const p = nextWorkPlan(null, 0, input);
  const done = nextWorkPlan(p, 1, {
    ...input,
    tasks: [{ ...input.tasks[0]!, status: "done", result: "Vérifié" }],
  });
  assert.throws(
    () =>
      nextWorkPlan(
        done,
        2,
        { objective: "Nouvel objectif", tasks: done.tasks },
        true,
      ),
    { code: "CONFLICT" },
  );
  assert.equal(
    nextWorkPlan(null, 0, {
      ...input,
      tasks: Array.from({ length: 9 }, (_, i) => ({
        ...input.tasks[0]!,
        id: `task-${i}`,
      })),
    }).tasks.length,
    9,
  );
});
