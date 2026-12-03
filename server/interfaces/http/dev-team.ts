import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AgentOverride, TeamOperation } from "../../contracts/team.js";
import type { ProfileScope } from "../../contracts/profile-scope.js";
import { DomainError } from "../../contracts/mission.js";
import { teamId, teamValue, teamOperation } from "./team-schema.js";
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
    apply?(owner: string, key: string, op: TeamOperation): Promise<unknown>;
    receipt?(owner: string, key: string): Promise<unknown>;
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
    const { id } = z.object({ id: teamId }).parse(req.params);
    const raw = z
      .object({ expectedVersion: z.number().int().nonnegative() })
      .passthrough()
      .parse(req.body);
    const { expectedVersion, ...value } = raw;
    return team.write(owner(), id, expectedVersion, teamValue.parse(value));
  });
  if (team.apply && team.receipt) {
    app.get("/v1/team/operations/:id", (req) =>
      team.receipt!(owner(), z.object({ id: z.uuid() }).parse(req.params).id),
    );
    app.post("/v1/team/operations", { bodyLimit: 65536 }, (req) => {
      const data = z
        .strictObject({ id: z.uuid(), operation: teamOperation })
        .parse(req.body);
      return team.apply!(owner(), data.id, data.operation);
    });
  }
}
