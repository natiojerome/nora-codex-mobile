import type { FastifyInstance } from "fastify";
import type { Automations } from "../../contracts/automations.js";
import type { ProfileScope } from "../../contracts/profile-scope.js";
import { DomainError } from "../../contracts/mission.js";
import { z } from "zod";
import { automationDraftSchema } from "../../application/automation-schema.js";
export function registerAutomations(
  app: FastifyInstance,
  repo: Automations,
  scope: ProfileScope,
) {
  const owner = () => {
    const id = scope.current();
    if (!id) throw new DomainError("INVALID", "Profil requis.");
    return id;
  };
  const taskId = (p: unknown) => z.strictObject({ id: z.uuid() }).parse(p).id;
  app.get("/v1/automations", () => repo.list(owner()));
  app.get("/v1/automations/:id", (req) =>
    repo.get(
      owner(),
      taskId(req.params),
      z.strictObject({ before: z.uuid().optional() }).parse(req.query).before,
    ),
  );
  app.put("/v1/automations/:id", (req) => {
    const body = z
      .strictObject({
        expectedVersion: z.number().int().nonnegative(),
        definition: automationDraftSchema,
      })
      .parse(req.body);
    return repo.put(
      owner(),
      taskId(req.params),
      body.expectedVersion,
      body.definition,
    );
  });
  app.post("/v1/automations/:id/run", (req) => {
    z.strictObject({}).parse(req.body);
    return repo.run(
      owner(),
      taskId(req.params),
      z.uuid().parse(req.headers["idempotency-key"]),
    );
  });
  app.post("/v1/automations/:id/seen", (req) => {
    z.strictObject({}).parse(req.body);
    return repo.seen(owner(), taskId(req.params), true);
  });
  app.post("/v1/automation-runs/:id/seen", (req) => {
    z.strictObject({}).parse(req.body);
    return repo.seen(owner(), taskId(req.params));
  });
}
