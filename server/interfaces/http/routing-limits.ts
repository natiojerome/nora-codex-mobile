import type { FastifyInstance } from "fastify";
import type { ProfileScope } from "../../contracts/profile-scope.js";
import type { RoutingLimits } from "../../contracts/routing.js";
import { DomainError } from "../../contracts/mission.js";
import { z } from "zod";
export function registerRoutingLimits(
  app: FastifyInstance,
  store: {
    read(owner: string): Promise<unknown>;
    write(
      owner: string,
      version: number,
      value: RoutingLimits,
    ): Promise<unknown>;
  },
  scope: ProfileScope,
) {
  const owner = () => {
    const id = scope.current();
    if (!id) throw new DomainError("INVALID", "Profil requis.");
    return id;
  };
  app.get("/v1/routing-limits", () => store.read(owner()));
  app.patch("/v1/routing-limits", (req) => {
    const { expectedVersion, ...value } = z
      .strictObject({
        expectedVersion: z.number().int().nonnegative(),
        apiAttemptsPerDay: z.number().int().min(0).max(10000).nullable(),
        allowPaidRouting: z.boolean(),
        readOnlyMaxAttempts: z.number().int().min(1).max(3).optional(),
      })
      .parse(req.body);
    return store.write(owner(), expectedVersion, value);
  });
}
