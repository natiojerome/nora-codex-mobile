import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { SharedConversations } from "../../contracts/shared-conversations.js";
export function registerSharedPublication(
  app: FastifyInstance,
  store: SharedConversations,
) {
  const params = (value: unknown) => z.object({ id: z.uuid() }).parse(value).id;
  app.get("/v1/sessions/:id/shared", (req) =>
    store.read(
      params(req.params),
      z.strictObject({ accountId: z.uuid() }).parse(req.query).accountId,
    ),
  );
  app.post("/v1/sessions/:id/shared", (req) => {
    const body = z
      .strictObject({
        accountId: z.uuid(),
        enabled: z.boolean(),
        consent: z.boolean(),
      })
      .refine((v) => !v.enabled || v.consent)
      .parse(req.body);
    return store.configure(params(req.params), body.accountId, body.enabled);
  });
}
