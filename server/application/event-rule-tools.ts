import type { AgentTool } from "../contracts/agent-tool.js";
import type { EventRules } from "../contracts/event-rules.js";
import { DomainError } from "../contracts/mission.js";
import { eventRuleSchema } from "./event-rule-schema.js";
import { z } from "zod";
export function eventRuleTools(
  repo: EventRules,
  owner: string,
  readOnly = false,
): AgentTool[] {
  const wrap =
    (work: (v: Record<string, unknown>) => Promise<unknown>) =>
    async (v: Record<string, unknown>) => {
      try {
        return { accepted: true, result: await work(v) };
      } catch (e) {
        if (e instanceof DomainError)
          return { accepted: false, code: e.code, reason: e.message };
        throw e;
      }
    };
  const definition = {
    type: "object",
    properties: {
      name: { type: "string" },
      source: {
        type: "object",
        properties: {
          kind: { enum: ["conversation", "task", "webhook"] },
          id: { type: "string", format: "uuid" },
        },
        required: ["kind", "id"],
        additionalProperties: false,
      },
      status: { enum: ["succeeded", "failed", "cancelled"] },
      targetTaskId: { type: "string", format: "uuid" },
      cooldownSeconds: { type: "integer", minimum: 60, maximum: 86400 },
      active: { type: "boolean" },
      archived: { type: "boolean" },
    },
    required: [
      "name",
      "source",
      "status",
      "targetTaskId",
      "cooldownSeconds",
      "active",
      "archived",
    ],
    additionalProperties: false,
  };
  const tools: AgentTool[] = [
    {
      name: "nora_event_rule_list",
      description: "Lire les règles de déclenchement internes de ce profil.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      call: wrap(() => repo.list(owner)),
    },
    {
      name: "nora_event_rule_get",
      description:
        "Lire une règle/version et les dernières décisions, y compris les refus de boucle/limite.",
      inputSchema: {
        type: "object",
        properties: { id: { type: "string", format: "uuid" } },
        required: ["id"],
        additionalProperties: false,
      },
      call: wrap((v) => repo.get(owner, z.uuid().parse(v.id))),
    },
    {
      name: "nora_event_rule_put",
      description:
        "Créer ou modifier une règle seulement sur demande explicite. Source exacte, état terminal et tâche cible existante ; version0 pour création UUID stable, sinon version lue. Pause/archive via définition complète. Aucun événement passé rejoué et aucune nouvelle permission. Une tâche schedule=null ne tourne que manuellement ou sur événement.",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          expectedVersion: { type: "integer", minimum: 0 },
          definition,
        },
        required: ["id", "expectedVersion", "definition"],
        additionalProperties: false,
      },
      call: wrap((v) =>
        repo.put(
          owner,
          z.uuid().parse(v.id),
          z.number().int().nonnegative().parse(v.expectedVersion),
          eventRuleSchema.parse(v.definition),
        ),
      ),
    },
  ];
  return readOnly ? tools.slice(0, 2) : tools;
}
