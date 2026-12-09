import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { assistantAvatars } from "../../contracts/profile-preferences.js";
import type { ProfilePreferences } from "../../contracts/profile-preferences.js";
import type { ProfileScope } from "../../contracts/profile-scope.js";
import { DomainError } from "../../contracts/mission.js";
const id = z.uuid();
const prompt = z.strictObject({
  id,
  name: z.string().trim().min(1).max(120),
  body: z.string().max(16000),
  usage: z.enum(["insert", "active"]),
  scope: z.enum(["personal", "conversation"]),
  sessionId: id.optional(),
  active: z.boolean(),
  updatedAt: z.string().datetime(),
  revision: z.number().int().positive().optional(),
});
const preferences = z.strictObject({
  assistantName: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[^\p{Cc}\p{Cf}]+$/u)
    .transform((v) => v.normalize("NFC"))
    .optional(),
  assistantAvatar: z.enum(assistantAvatars).optional(),
  name: z.string().max(70).optional(),
  scale: z.enum(["normal", "large"]).optional(),
  reduceMotion: z.boolean().optional(),
});
const document = z.strictObject({
  prompts: z.array(prompt),
  preferences,
  archived: z.array(id),
});
const operation = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("prompt"),
    prompt,
    expectedRevision: z.number().int().nonnegative(),
  }),
  z.strictObject({
    type: z.literal("remove-prompt"),
    id,
    expectedRevision: z.number().int().nonnegative(),
  }),
  z.strictObject({
    type: z.literal("preferences"),
    patch: preferences,
    expectedVersion: z.number().int().nonnegative().optional(),
  }),
  z.strictObject({ type: z.literal("archive"), id, archived: z.boolean() }),
  z.strictObject({ type: z.literal("import"), data: document }),
]);
export function registerProfilePreferences(
  app: FastifyInstance,
  store: ProfilePreferences,
  scope: ProfileScope,
) {
  const owner = () => {
    const id = scope.current();
    if (!id) throw new DomainError("INVALID", "Profil requis.");
    return id;
  };
  app.get("/v1/preferences", () => store.read(owner()));
  app.get("/v1/preferences/operations/:id", (req) =>
    store.receipt(owner(), z.object({ id }).parse(req.params).id),
  );
  app.post("/v1/preferences/operations", { bodyLimit: 8388608 }, (req) => {
    const b = z.strictObject({ id, operation }).parse(req.body);
    return store.apply(owner(), b.id, b.operation);
  });
}
