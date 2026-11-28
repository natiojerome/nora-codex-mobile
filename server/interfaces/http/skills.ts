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
) {
  const status = {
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
      return { error: { code } };
    }
  };
  app.get(prefix, (req, res) =>
    execute(() => {
      const query = z.strictObject({ workspace }).parse(req.query);
      return skills.list(query.workspace);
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
