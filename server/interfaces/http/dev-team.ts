import type { PortableAgent } from "../../core/agent-library.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AgentOverride, TeamOperation } from "../../contracts/team.js";
import type { ProfileScope } from "../../contracts/profile-scope.js";
import { DomainError } from "../../contracts/mission.js";
import {
  teamId,
  teamValue,
  teamOperation,
  teamSkillValue,
} from "./team-schema.js";
export function registerDevTeam(
  app: FastifyInstance,
  team: {
    restoreSkill?(
      owner: string,
      key: string,
      name: string,
      expectedFingerprint: string,
      value: import("../../contracts/team.js").TeamSkillValue,
    ): Promise<unknown>;
    read(owner: string): Promise<unknown>;
    write(
      owner: string,
      id: string,
      version: number,
      value: AgentOverride,
    ): Promise<unknown>;
    apply?(owner: string, key: string, op: TeamOperation): Promise<unknown>;
    receipt?(owner: string, key: string): Promise<unknown>;
    libraryRead?(owner: string): Promise<unknown>;
    libraryRestore?(
      owner: string,
      key: string,
      expectedFingerprint: string,
      document: PortableAgent,
    ): Promise<unknown>;
  },
  scope: ProfileScope,
) {
  const owner = () => {
    const id = scope.current();
    if (!id) throw new DomainError("INVALID", "Profil requis.");
    return id;
  };
  if (team.libraryRead && team.libraryRestore) {
    const document = z.strictObject({
      schema: z.literal("nora-agent/v1"),
      agentId: teamId,
      custom: z.boolean(),
      deleted: z.boolean(),
      value: teamValue.refine((value) => !!value.definition),
    });
    app.get("/v1/library/agents", () => team.libraryRead!(owner()));
    app.post("/v1/library/agents/validate", { bodyLimit: 65536 }, (req) => ({
      document: document.parse(req.body),
    }));
    app.post("/v1/library/agents/restore", { bodyLimit: 65536 }, (req) => {
      const input = z
        .strictObject({
          id: z.uuid(),
          expectedFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
          document,
        })
        .parse(req.body);
      return team.libraryRestore!(
        owner(),
        input.id,
        input.expectedFingerprint,
        input.document,
      );
    });
  }
  if (team.restoreSkill)
    app.post("/v1/library/skills/restore", { bodyLimit: 300000 }, (req) => {
      const input = z
        .strictObject({
          id: z.uuid(),
          name: z.string().max(64),
          expectedFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
          value: teamSkillValue,
        })
        .parse(req.body);
      return team.restoreSkill!(
        owner(),
        input.id,
        input.name,
        input.expectedFingerprint,
        input.value,
      );
    });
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
    app.post("/v1/team/operations", { bodyLimit: 300000 }, (req) => {
      const data = z
        .strictObject({
          id: z.uuid(),
          operation: teamOperation,
        })
        .parse(req.body);
      return team.apply!(owner(), data.id, data.operation);
    });
  }
}
