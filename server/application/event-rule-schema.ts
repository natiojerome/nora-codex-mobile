import { z } from "zod";
export const eventRuleSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  source: z.strictObject({
    kind: z.enum(["conversation", "task", "webhook"]),
    id: z.uuid(),
  }),
  status: z.enum(["succeeded", "failed", "cancelled"]),
  targetTaskId: z.uuid(),
  cooldownSeconds: z.number().int().min(60).max(86400),
  active: z.boolean(),
  archived: z.boolean(),
});
