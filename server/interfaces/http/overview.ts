import { z } from "zod";
import type { FastifyInstance } from "fastify";
import type { Overview } from "../../contracts/overview.js";
import type { Mission } from "../../contracts/mission.js";
export const lookupSchema = z.strictObject({
  mode: z.enum(["today", "files", "search"]),
  q: z.string().max(250).optional(),
  file: z.string().max(200).optional(),
  project: z.string().max(200).optional(),
  status: z
    .enum([
      "queued",
      "running",
      "failed",
      "cancelled",
      "succeeded",
      "needs_reconciliation",
      "imported",
    ])
    .optional(),
  archive: z.enum(["yes", "no"]).optional(),
  since: z.iso.datetime().optional(),
  until: z.iso.datetime().optional(),
  before: z.string().max(90).optional(),
});
export function registerOverview(
  app: FastifyInstance,
  repo: Overview,
  publish: (m: Mission) => unknown,
) {
  app.get("/v1/receipt", async (req) => {
    const r = await repo.receipt(
      z.uuid().parse(req.headers["idempotency-key"]),
    );
    return r.mission
      ? { status: r.status, mission: publish(r.mission) }
      : { status: r.status };
  });
  app.get("/v1/revision/:id", (req) =>
    repo.revision(z.object({ id: z.uuid() }).parse(req.params).id),
  );
  app.post("/v1/lookup", (req) => repo.find(lookupSchema.parse(req.body)));
  app.get("/v1/diagnostic", () => repo.health());
}
