import { z } from "zod";
export const webhookSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  protocol: z.enum(["standard", "github"]),
  eventType: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/),
  active: z.boolean(),
  archived: z.boolean(),
});
