import { z } from "zod";
import type { FastifyInstance } from "fastify";
import type { PersonaArchive } from "../../contracts/persona-archive.js";
const target = z
  .strictObject({
    scope: z.enum(["installation", "project"]),
    projectId: z.uuid().optional(),
    workspace: z
      .string()
      .regex(/^p-[a-f0-9]{64}$/)
      .optional(),
  })
  .refine((value) =>
    value.scope === "project"
      ? !!value.projectId && !!value.workspace
      : !value.projectId && !value.workspace,
  );
export function registerPersonaArchive(
  app: FastifyInstance,
  archive: PersonaArchive,
) {
  app.post(
    "/v1/library/personas/validate",
    { bodyLimit: 300000 },
    async (req) => {
      const { raw } = z
        .strictObject({ raw: z.string().max(65536) })
        .parse(req.body);
      await archive.validate(raw);
      return { valid: true };
    },
  );
  app.get("/v1/library/personas", () => archive.read());
  app.post("/v1/library/personas/inspect", (req) =>
    archive.inspect(target.parse(req.body)),
  );
  app.post(
    "/v1/library/personas/restore",
    { bodyLimit: 300000 },
    async (req) => {
      const input = target
        .safeExtend({
          raw: z.string().max(65536),
          expectedFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
        })
        .parse(req.body);
      await archive.restore(input);
      return { applied: true };
    },
  );
}
