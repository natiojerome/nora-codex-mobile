import { noraTool } from "../contracts/nora-tools.js";
import { automationDraftSchema } from "./automation-schema.js";
import type { AgentTool } from "../contracts/agent-tool.js";
import type { Automations } from "../contracts/automations.js";
import { DomainError } from "../contracts/mission.js";
import { z } from "zod";
const schedule = {
  type: "object",
  properties: {
    frequency: {
      type: "string",
      enum: ["half_hourly", "hourly", "daily", "weekdays", "weekly", "monthly"],
    },
    timezone: { type: "string" },
    time: {
      type: "string",
      description: "HH:mm, required for daily/weekdays/weekly/monthly",
    },
    minute: { type: "integer", minimum: 0, maximum: 59 },
    weekday: { type: "integer", minimum: 0, maximum: 6 },
    dayOfMonth: { type: "integer", minimum: 1, maximum: 28 },
  },
  required: ["frequency", "timezone"],
  additionalProperties: false,
};
const definition = {
  type: "object",
  properties: {
    name: { type: "string" },
    prompt: { type: "string" },
    sessionId: { type: "string", format: "uuid" },
    schedule: { anyOf: [schedule, { type: "null" }] },
    action: {
      oneOf: [
        {
          type: "object",
          properties: {
            kind: { const: "script" },
            scriptId: { const: "workspace-summary" },
          },
          required: ["kind", "scriptId"],
          additionalProperties: false,
        },
        {
          type: "object",
          properties: {
            kind: { const: "agent" },
            engine: {
              type: "object",
              properties: {
                provider: { enum: ["chatgpt", "openai-api", "openrouter"] },
                model: { type: "string" },
                effort: { type: ["string", "null"] },
              },
              required: ["provider", "model", "effort"],
              additionalProperties: false,
            },
          },
          required: ["kind", "engine"],
          additionalProperties: false,
        },
      ],
    },
    active: { type: "boolean" },
    archived: { type: "boolean" },
    notify: { type: "boolean" },
  },
  required: [
    "name",
    "prompt",
    "sessionId",
    "schedule",
    "action",
    "active",
    "archived",
    "notify",
  ],
  additionalProperties: false,
};
export function automationTools(
  repo: Automations,
  owner: string,
  readOnly = false,
): AgentTool[] {
  const wrap =
    (work: (args: Record<string, unknown>) => Promise<unknown>) =>
    async (raw: unknown) => {
      try {
        return {
          accepted: true,
          result: await work(z.record(z.string(), z.unknown()).parse(raw)),
        };
      } catch (e) {
        if (e instanceof DomainError)
          return { accepted: false, code: e.code, reason: e.message };
        throw e;
      }
    };
  const uuid = (v: unknown) => z.uuid().parse(v);
  const tools: AgentTool[] = [
    {
      ...noraTool("nora_automation_list"),
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      call: wrap(() => repo.list(owner)),
    },
    {
      ...noraTool("nora_automation_get"),
      inputSchema: {
        type: "object",
        properties: { id: { type: "string", format: "uuid" } },
        required: ["id"],
        additionalProperties: false,
      },
      call: wrap((v) => repo.get(owner, uuid(v.id))),
    },
    {
      ...noraTool("nora_schedule_create"),
      inputSchema: {
        type: "object",
        properties: { id: { type: "string", format: "uuid" }, definition },
        required: ["id", "definition"],
        additionalProperties: false,
      },
      call: wrap((v) =>
        repo.put(
          owner,
          uuid(v.id),
          0,
          automationDraftSchema.parse(v.definition),
        ),
      ),
    },
    {
      ...noraTool("nora_automation_update"),
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          expectedVersion: { type: "integer", minimum: 1 },
          definition,
        },
        required: ["id", "expectedVersion", "definition"],
        additionalProperties: false,
      },
      call: wrap((v) =>
        repo.put(
          owner,
          uuid(v.id),
          z.number().int().positive().parse(v.expectedVersion),
          automationDraftSchema.parse(v.definition),
        ),
      ),
    },
    {
      ...noraTool("nora_automation_run"),
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          operationId: { type: "string", format: "uuid" },
        },
        required: ["id", "operationId"],
        additionalProperties: false,
      },
      call: wrap((v) => repo.run(owner, uuid(v.id), uuid(v.operationId))),
    },
  ];
  return readOnly ? tools.slice(0, 2) : tools;
}
