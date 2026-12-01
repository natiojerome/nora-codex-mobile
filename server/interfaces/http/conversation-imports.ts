import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { ConversationImports } from "../../contracts/conversation-import.js";
import type { ProfileScope } from "../../contracts/profile-scope.js";
import { DomainError } from "../../contracts/mission.js";
const id = z.uuid();
const message = z.strictObject({
  id,
  sequence: z.number().int().positive(),
  role: z.enum(["user", "assistant", "tool", "system"]),
  state: z.enum(["completed", "interrupted"]),
  content: z.string().max(64000),
  createdAt: z.string().datetime({ offset: true }),
  attachments: z.number().int().nonnegative(),
});
export const importSchema = z
  .strictObject({
    format: z.literal(1),
    remoteId: id,
    title: z.string().trim().min(1).max(200),
    sourceVersion: z.number().int().positive(),
    through: z.number().int().positive(),
    importedAt: z.string().datetime({ offset: true }),
    truncated: z.boolean(),
    attachments: z.number().int().nonnegative(),
    projectRef: z
      .strictObject({ namespace: z.literal("nora-projects"), id })
      .nullable(),
    messages: z.array(message).min(1).max(64),
  })
  .refine(
    (h) =>
      h.messages.reduce((n, m) => n + m.content.length, 0) <= 64000 &&
      h.messages.every(
        (m, i) =>
          m.sequence <= h.through &&
          (!i || m.sequence === h.messages[i - 1]!.sequence + 1),
      ) &&
      h.messages.at(-1)?.sequence === h.through,
  );
export function registerConversationImports(
  app: FastifyInstance,
  store: ConversationImports,
  scope: ProfileScope,
) {
  const owner = () => {
    const value = scope.current();
    if (!value) throw new DomainError("INVALID", "Profil requis.");
    return value;
  };
  app.get("/v1/mission-receipts/:id", async (req) => {
    owner();
    return {
      applied: await store.hasRequest(z.object({ id }).parse(req.params).id),
    };
  });
  app.get("/v1/conversation-imports/:id", (req) =>
    store.lookup(owner(), z.object({ id }).parse(req.params).id),
  );
  app.get("/v1/conversation-import-state/:id", (req) => {
    owner();
    return store.state(z.object({ id }).parse(req.params).id);
  });
  app.post("/v1/conversation-imports", { bodyLimit: 600000 }, (req) => {
    const b = z
      .strictObject({
        history: importSchema,
        binding: z.strictObject({
          workspace: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/),
          project: z
            .strictObject({
              id,
              accountId: id,
              name: z.string().min(1).max(200),
            })
            .optional(),
        }),
        engine: z.strictObject({
          provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
          model: z.string().regex(/^[A-Za-z0-9._:/-]{1,200}$/),
          effort: z.string().max(30).nullable(),
        }),
      })
      .parse(req.body);
    if (
      (b.binding.project &&
        (b.binding.project.accountId !== owner() ||
          b.binding.project.id !== b.history.projectRef?.id)) ||
      (!b.binding.project && b.history.projectRef)
    )
      throw new DomainError("INVALID", "Projet incohérent.");
    return store.create(
      owner(),
      b.history,
      {
        workspace: b.binding.workspace,
        ...(b.binding.project ? { project: b.binding.project } : {}),
      },
      b.engine,
    );
  });
}
