import { z } from "zod";
import type { Delegation } from "../contracts/delegation.js";
import type { Mission } from "../contracts/mission.js";
import type { AgentTool } from "../contracts/agent-tool.js";
import { noraTool } from "../contracts/nora-tools.js";
export const workPlanInput = z.strictObject({
  expectedRevision: z.number().int().min(0),
  objective: z.string().trim().min(1).max(500),
  tasks: z
    .array(
      z.strictObject({
        id: z.string().regex(/^[a-z0-9-]{1,40}$/),
        title: z.string().trim().min(1).max(200),
        expected: z.string().trim().min(1).max(800),
        status: z.enum(["pending", "doing", "done", "blocked"]),
        result: z.string().trim().max(4000),
      }),
    )
    .min(1)
    .max(8),
});
export function workPlanTools(
  store: Delegation,
  mission: Mission,
): AgentTool[] {
  return [
    {
      ...noraTool("nora_plan"),
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["expectedRevision", "objective", "tasks"],
        properties: {
          expectedRevision: { type: "integer", minimum: 0 },
          objective: { type: "string", maxLength: 500 },
          tasks: {
            type: "array",
            minItems: 1,
            maxItems: 8,
            items: {
              type: "object",
              additionalProperties: false,
              required: ["id", "title", "expected", "status", "result"],
              properties: {
                id: { type: "string", pattern: "^[a-z0-9-]{1,40}$" },
                title: { type: "string", maxLength: 200 },
                expected: { type: "string", maxLength: 800 },
                status: {
                  type: "string",
                  enum: ["pending", "doing", "done", "blocked"],
                },
                result: { type: "string", maxLength: 4000 },
              },
            },
          },
        },
      },
      call: async (args) => {
        const { expectedRevision, ...input } = workPlanInput.parse(args);
        const plan = await store.updateWorkPlan!(
          mission,
          expectedRevision,
          input,
        );
        return { plan };
      },
    },
  ];
}
