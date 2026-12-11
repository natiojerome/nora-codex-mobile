import { z } from "zod";
import { specialistServices } from "../../contracts/tool-capabilities.js";
import { agentPortraits } from "../../contracts/team.js";
export const teamId = z.string().regex(/^[a-z][a-z0-9-]{0,40}$/);
const text = (max: number) => z.string().trim().min(1).max(max);
const guide = z.strictObject({
  mission: text(1800),
  activation: text(1800),
  exclusions: z.string().trim().max(1800),
  deliverables: text(1800),
  validation: text(1800),
  examples: z.string().trim().max(1800),
});
export const teamValue = z
  .strictObject({
    enabled: z.boolean(),
    executionPolicy: z
      .enum(["inherit", "read-only", "workspace-write", "yolo"])
      .optional(),
    personality: text(5000),
    toolServices: z
      .array(z.enum(specialistServices))
      .max(specialistServices.length)
      .refine((a) => new Set(a).size === a.length)
      .optional(),
    skills: z.array(z.string().max(64)).max(12),
    definition: z
      .strictObject({
        name: text(50).regex(/^[^\p{Cc}\p{Cf}]+$/u),
        role: text(100).regex(/^[^\p{Cc}\p{Cf}]+$/u),
        avatar: z.enum(agentPortraits),
        guide,
      })
      .optional(),
    routing: z
      .discriminatedUnion("mode", [
        z.strictObject({ mode: z.literal("inherit") }),
        z.strictObject({ mode: z.literal("free") }),
        z.strictObject({
          mode: z.literal("fixed"),
          engine: z.strictObject({
            provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
            model: z.string().regex(/^[A-Za-z0-9._:/-]{1,200}$/),
            effort: z.string().max(30).nullable(),
          }),
        }),
      ])
      .optional(),
  })
  .refine(
    (v) => JSON.stringify([v.personality, v.definition]).length <= 16000,
    "La fiche dépasse la limite de taille.",
  );
export const teamSkillValue = z.strictObject({
  description: text(1024),
  instructions: text(60000),
});
export const teamOperation = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("skill"),
    skillName: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(64),
    expectedVersion: z.number().int().nonnegative(),
    expectedFingerprint: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    value: teamSkillValue,
  }),
  z.strictObject({
    type: z.literal("create"),
    agentId: teamId.regex(/^a-[a-f0-9-]{36}$/),
    expectedVersion: z.number().int().nonnegative(),
    value: teamValue.refine(
      (v) => !!v.definition,
      "La définition est requise.",
    ),
  }),
  z.strictObject({
    type: z.literal("update"),
    agentId: teamId,
    expectedVersion: z.number().int().nonnegative(),
    value: teamValue,
  }),
  z.strictObject({
    type: z.literal("delete"),
    agentId: teamId,
    expectedVersion: z.number().int().nonnegative(),
  }),
  z.strictObject({
    type: z.literal("restore"),
    agentId: teamId,
    expectedVersion: z.number().int().nonnegative(),
  }),
]);
