import { z } from "zod";
import type { FastifyInstance } from "fastify";
import type { SkillArchive } from "../../contracts/skill-archive.js";
import { SkillFailure } from "../../contracts/skills.js";
const input = z.strictObject({
  placement: z.enum(["installation", "personal", "project"]),
  projectId: z.uuid().optional(),
  name: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(64),
  enabled: z.boolean(),
  executablePaths: z.array(z.string().max(240)).max(32),
  files: z
    .array(
      z.strictObject({
        path: z.string().max(240),
        base64: z.string().max(349528),
      }),
    )
    .min(1)
    .max(32),
});
export function registerSkillArchive(
  app: FastifyInstance,
  archive: SkillArchive,
) {
  const run = async (
    work: () => Promise<unknown>,
    res: import("fastify").FastifyReply,
  ) => {
    try {
      return await work();
    } catch (e) {
      if (!(e instanceof SkillFailure)) throw e;
      return res
        .code(
          e.code === "CONFLICT"
            ? 409
            : e.code === "INVALID" || e.code === "PACKAGE_INVALID"
              ? 400
              : e.code === "NOT_FOUND"
                ? 404
                : 503,
        )
        .send({ error: { code: e.code } });
    }
  };
  app.get("/skills/archive/workspaces", (_req, res) =>
    run(() => archive.workspaces(), res),
  );
  app.get("/skills/archive", (_req, res) =>
    run(() => archive.inventory(), res),
  );
  app.post("/skills/archive/export", (req, res) =>
    run(
      () =>
        archive.export(
          z.strictObject({ key: z.string().max(512) }).parse(req.body).key,
        ),
      res,
    ),
  );
  app.post("/skills/archive/inspect", { bodyLimit: 800000 }, (req, res) =>
    run(() => archive.inspect(input.parse(req.body)), res),
  );
  app.post("/skills/archive/restore", { bodyLimit: 800000 }, (req, res) =>
    run(
      () =>
        archive.restore(
          input
            .extend({
              operationId: z.uuid(),
              expectedFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
            })
            .parse(req.body),
        ),
      res,
    ),
  );
}
