import { agentExecution } from "../server/core/agent-execution.js";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import { ZodError } from "zod";
import {
  resolveDevTeam,
  teamSkills,
} from "../server/core/dev-team-settings.js";
import { agentMarkdown } from "../server/core/agent-profile.js";
import { registerDevTeam } from "../server/interfaces/http/dev-team.js";
test("Agent profiles distinguish roles, compile portable instructions and preserve defaults under deletion and custom definitions", () => {
  const agents = resolveDevTeam({});
  assert.equal(agents.length, 10);
  assert.equal(teamSkills.length, 36);
  for (const agent of agents) {
    assert.equal(
      new Set(agent.selectedSkills).size,
      agent.selectedSkills.length,
    );
    assert.deepEqual(
      resolveDevTeam({ [agent.id]: { skills: [agent.skills[0]!.name] } }).find(
        (a) => a.id === agent.id,
      )!.selectedSkills,
      [agent.skills[0]!.name],
    );
  }
  assert.equal(agents.find((a) => a.id === "oscar")!.skills.length, 1);
  assert.deepEqual(agents.find((a) => a.id === "messagerie")!.selectedSkills, [
    "ops-messagerie",
    "mail-lecture",
    "mail-brouillon",
    "mail-envoi",
    "mail-pieces-jointes",
  ]);
  assert.deepEqual(
    agents.find((a) => a.id === "comptabilite")!.selectedSkills,
    [
      "ops-comptabilite",
      "ops-devis",
      "ops-facture",
      "ops-avoir",
      "ops-echeancier",
    ],
  );
  assert.deepEqual(
    resolveDevTeam({ comptabilite: { skills: ["ops-comptabilite"] } }).find(
      (a) => a.id === "comptabilite",
    )!.selectedSkills,
    ["ops-comptabilite"],
  );
  for (const a of agents) {
    assert(
      a.guide.mission &&
        a.guide.activation &&
        a.guide.deliverables &&
        a.guide.validation,
    );
    const md = agentMarkdown(a);
    assert(md.includes("## Quand passer la main"));
    assert(md.includes("aucun outil ni permission"));
    assert(md.includes(a.name));
  }
  const base = agents[0]!,
    id = "a-" + randomUUID(),
    definition = {
      name: "Alex",
      role: "Analyse",
      avatar: "jules" as const,
      guide: {
        ...base.guide,
        mission: "Mission spécifique sans nouveau droit",
      },
    };
  const overrides = {
    atlas: {
      enabled: true,
      personality: "Ancienne surcharge conservée",
      skills: [],
      deleted: true,
    },
    [id]: {
      enabled: true,
      personality: "Posture indépendante",
      skills: ["dev-review"],
      definition,
    },
  };
  const selected = resolveDevTeam(overrides);
  assert(!selected.some((a) => a.id === "atlas"));
  assert.equal(selected.find((a) => a.id === id)!.name, "Alex");
  assert.equal(
    selected.find((a) => a.id === id)!.skills[0]!.name,
    "dev-review",
  );
  assert.equal(
    resolveDevTeam(overrides, true).find((a) => a.id === "atlas")!.personality,
    "Ancienne surcharge conservée",
  );
  assert.equal(agents[0]!.name, "Atlas");
});
test("Team HTTP validates CRUD operations without accepting permissions or arbitrary portraits", async () => {
  const app = Fastify();
  let writes = 0;
  const owner = randomUUID(),
    id = "a-" + randomUUID();
  app.setErrorHandler((e, _req, res) =>
    res.code(e instanceof ZodError ? 400 : 503).send({
      error: { code: e instanceof ZodError ? "INVALID" : "UNAVAILABLE" },
    }),
  );
  registerDevTeam(
    app,
    {
      read: async () => ({}),
      write: async () => ({}),
      receipt: async () => ({ applied: false }),
      apply: async (account, _key, op) => {
        assert.equal(account, owner);
        assert(op.type !== "skill");
        assert.equal(op.agentId, id);
        writes++;
        return { version: writes };
      },
    },
    { current: () => owner, run: (_id, fn) => fn() },
  );
  const a = resolveDevTeam({})[0]!,
    value = {
      enabled: true,
      personality: "Fait et preuve.",
      toolServices: ["billing"],
      skills: [],
      definition: {
        name: "Alex",
        role: "Analyse",
        avatar: "jules",
        guide: a.guide,
      },
    };
  const post = (operation: unknown) =>
    app.inject({
      method: "POST",
      url: "/v1/team/operations",
      payload: { id: randomUUID(), operation },
    });
  try {
    assert.equal(
      (await post({ type: "create", agentId: id, expectedVersion: 0, value }))
        .statusCode,
      200,
    );
    for (const v of [
      { ...value, permissions: "yolo" },
      { ...value, toolServices: ["unregistered"] },
      { ...value, toolServices: ["billing", "billing"] },
      { ...value, executionPolicy: "root" },
      {
        ...value,
        definition: {
          ...value.definition,
          avatar: "https://image.test/avatar.png",
        },
      },
      {
        ...value,
        definition: { ...value.definition, guide: { ...a.guide, mission: "" } },
      },
    ])
      assert.equal(
        (
          await post({
            type: "create",
            agentId: id,
            expectedVersion: 0,
            value: v,
          })
        ).statusCode,
        400,
      );
    assert.equal(
      (await post({ type: "delete", agentId: id, expectedVersion: 1 }))
        .statusCode,
      200,
    );
    assert.equal(writes, 2);
  } finally {
    await app.close();
  }
});

test("Specialist modes can restrict a delegation, never elevate the parent", () => {
  const policies = ["read-only", "workspace-write", "yolo"] as const;
  const expected = [
    ["read-only", "read-only", "read-only"],
    ["read-only", "workspace-write", "workspace-write"],
    ["read-only", "workspace-write", "yolo"],
  ];
  for (const invalid of ["root", "toString", "__proto__"])
    assert.equal(agentExecution("yolo", invalid as never), "read-only");
  for (const [i, parent] of policies.entries()) {
    assert.equal(agentExecution(parent, "inherit"), parent);
    for (const [j, choice] of policies.entries())
      assert.equal(agentExecution(parent, choice), expected[i]![j]);
  }
});
