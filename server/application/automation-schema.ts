import { z } from "zod";
const schedule = z.strictObject({
  frequency: z.enum([
    "half_hourly",
    "hourly",
    "daily",
    "weekdays",
    "weekly",
    "monthly",
  ]),
  timezone: z.string().min(1).max(100),
  time: z.string().optional(),
  minute: z.number().int().optional(),
  weekday: z.number().int().optional(),
  dayOfMonth: z.number().int().optional(),
});
export const automationDraftSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1).max(16000),
  sessionId: z.uuid(),
  schedule: schedule.nullable(),
  action: z.discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("script"),
      scriptId: z.literal("workspace-summary"),
    }),
    z.strictObject({
      kind: z.literal("agent"),
      engine: z.strictObject({
        provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
        model: z.string().regex(/^[A-Za-z0-9._:/-]{1,200}$/),
        effort: z.string().max(30).nullable(),
      }),
    }),
  ]),
  active: z.boolean(),
  archived: z.boolean(),
  notify: z.boolean(),
});
