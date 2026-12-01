import type { FastifyInstance } from "fastify";
import type { EventRules } from "../../contracts/event-rules.js";
import type { ProfileScope } from "../../contracts/profile-scope.js";
import { DomainError } from "../../contracts/mission.js";
import { eventRuleSchema } from "../../application/event-rule-schema.js";
import { z } from "zod";
export function registerEventRules(
  app: FastifyInstance,
  repo: EventRules,
  scope: ProfileScope,
) {
  const owner = () => {
    const id = scope.current();
    if (!id) throw new DomainError("INVALID", "Profil requis.");
    return id;
  };
  const ruleId = (params: unknown) =>
    z.strictObject({ id: z.uuid() }).parse(params).id;
  app.get("/v1/event-rules", () => repo.list(owner()));
  app.get("/v1/event-rules/:id", (req) =>
    repo.get(owner(), ruleId(req.params)),
  );
  app.put("/v1/event-rules/:id", (req) => {
    const b = z
      .strictObject({
        expectedVersion: z.number().int().nonnegative(),
        definition: eventRuleSchema,
      })
      .parse(req.body);
    return repo.put(
      owner(),
      ruleId(req.params),
      b.expectedVersion,
      b.definition,
    );
  });
}
