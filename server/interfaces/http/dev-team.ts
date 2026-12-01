import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AgentOverride } from "../../core/dev-team-settings.js";
import type { ProfileScope } from "../../contracts/profile-scope.js";
import { DomainError } from "../../contracts/mission.js";
export function registerDevTeam(
  app: FastifyInstance,
  team: {
    read(owner: string): Promise<unknown>;
    write(
      owner: string,
      id: string,
      version: number,
      value: AgentOverride,
    ): Promise<unknown>;
  },
  scope: ProfileScope,
) {
  const owner = () => {
    const id = scope.current();
    if (!id) throw new DomainError("INVALID", "Profil requis.");
    return id;
  };
  app.get("/v1/team", () => team.read(owner()));
  app.patch("/v1/team/:id", (req) => {
    const id = z
      .object({ id: z.string().regex(/^[a-z][a-z0-9-]{0,40}$/) })
      .parse(req.params).id;
    const { expectedVersion, ...value } = z
      .strictObject({
        expectedVersion: z.number().int().nonnegative(),
        enabled: z.boolean(),
        personality: z.string().trim().min(1).max(5000),
        skills: z.array(z.string().max(64)).max(12),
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
      .parse(req.body);
    return team.write(owner(), id, expectedVersion, value);
  });
}
