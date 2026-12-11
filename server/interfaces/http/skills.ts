import type { SkillPackages } from "../../contracts/skill-packages.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { SkillFailure, type NativeSkills } from "../../contracts/skills.js";
const workspace = z
  .string()
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/)
  .max(100);
const opaque = z.string().regex(/^[a-f0-9]{64}$/);
export function registerSkills(
  app: FastifyInstance,
  skills: NativeSkills,
  prefix = "/skills",
  packages?: SkillPackages,
) {
  const status = {
    PACKAGE_INVALID: 422,
    ALREADY_EXISTS: 409,
    INVALID: 400,
    NOT_FOUND: 404,
    CONFLICT: 409,
    BUSY_RUNS: 409,
    UNSUPPORTED: 422,
    UNAVAILABLE: 503,
    OUTCOME_UNKNOWN: 503,
  } as const;
  const execute = async (
    work: () => Promise<unknown>,
    res: { code: (status: number) => unknown },
  ) => {
    try {
      return await work();
    } catch (error) {
      const code =
        error instanceof SkillFailure
          ? error.code
          : error instanceof z.ZodError
            ? "INVALID"
            : "UNAVAILABLE";
      res.code(status[code]);
      return {
        error: {
          code,
          ...(error instanceof SkillFailure && error.issues.length
            ? { issues: error.issues }
            : {}),
        },
      };
    }
  };
  if (packages) {
    const input = z.strictObject({
      workspace,
      scope: z.enum(["installation", "project"]),
      files: z
        .array(
          z.strictObject({
            path: z.string().max(240),
            base64: z.string().max(350000),
          }),
        )
        .min(1)
        .max(32),
    });
    app.post(prefix + "/packages/preview", { bodyLimit: 800000 }, (req, res) =>
      execute(() => packages.preview(input.parse(req.body)), res),
    );
    app.post(prefix + "/packages/install", { bodyLimit: 800000 }, (req, res) =>
      execute(
        () =>
          packages.install(
            input
              .extend({ operationId: z.string().uuid(), digest: opaque })
              .parse(req.body),
          ),
        res,
      ),
    );
  }
  app.get(prefix, (req, res) =>
    execute(() => {
      const query = z.strictObject({ workspace }).parse(req.query);
      return skills.list(query.workspace);
    }, res),
  );
  app.get(prefix + "/content", (req, res) =>
    execute(() => {
      const query = z.strictObject({ workspace, id: opaque }).parse(req.query);
      if (!skills.content) throw new SkillFailure("UNSUPPORTED");
      return skills.content(query.workspace, query.id);
    }, res),
  );
  app.post(prefix + "/content", { bodyLimit: 300000 }, (req, res) =>
    execute(() => {
      if (!skills.update) throw new SkillFailure("UNSUPPORTED");
      return skills.update(
        z
          .strictObject({
            workspace,
            id: opaque,
            markdown: z.string().min(1),
            revision: opaque,
            operationId: z.uuid(),
          })
          .parse(req.body),
      );
    }, res),
  );
  app.post(prefix + "/config", { bodyLimit: 4096 }, (req, res) =>
    execute(
      () =>
        skills.set(
          z
            .strictObject({
              workspace,
              id: opaque,
              enabled: z.boolean(),
              revision: opaque,
            })
            .parse(req.body),
        ),
      res,
    ),
  );
}
