import type { FastifyInstance } from "fastify";
import type { Webhooks } from "../../contracts/webhooks.js";
import type { ProfileScope } from "../../contracts/profile-scope.js";
import { WebhookFailure } from "../../contracts/webhooks.js";
import { webhookSchema } from "../../application/webhook-schema.js";
import { z } from "zod";
export const webhookCode = (code: string) =>
  ({
    AUTH: 401,
    INVALID: 400,
    CONFLICT: 409,
    NOT_FOUND: 404,
    DISABLED: 409,
    RATE_LIMIT: 429,
    UNAVAILABLE: 503,
  })[code] ?? 503;
export function registerWebhooks(
  app: FastifyInstance,
  repo: Webhooks,
  scope: ProfileScope,
) {
  const owner = () => {
    const id = scope.current();
    if (!id) throw new WebhookFailure("AUTH");
    return id;
  };
  const id = (p: unknown) => z.strictObject({ id: z.uuid() }).parse(p).id;
  app.get("/v1/webhooks", () => repo.list(owner()));
  app.get("/v1/webhooks/:id", (r) => repo.get(owner(), id(r.params)));
  app.put("/v1/webhooks/:id", (r) => {
    const b = z
      .strictObject({
        expectedVersion: z.number().int().nonnegative(),
        definition: webhookSchema,
      })
      .parse(r.body);
    return repo.put(owner(), id(r.params), b.expectedVersion, b.definition);
  });
  app.post("/v1/webhooks/:id/key", (r) => {
    const b = z
      .strictObject({
        expectedVersion: z.number().int().positive(),
        operationId: z.uuid(),
      })
      .parse(r.body);
    return repo.rotate(owner(), id(r.params), b.expectedVersion, b.operationId);
  });
  void app.register(async (publicApp) => {
    publicApp.removeAllContentTypeParsers();
    publicApp.addContentTypeParser(
      "application/json",
      { parseAs: "buffer", bodyLimit: 32768 },
      (_r, b, done) => done(null, b),
    );
    const active = new Set<string>();
    let tokens = 20,
      last = Date.now();
    const release = (r: { id: string }) => {
      active.delete(r.id);
    };
    publicApp.addHook("onRequest", async (r, res) => {
      const now = Date.now();
      tokens = Math.min(20, tokens + (now - last) / 100);
      last = now;
      if (tokens < 1 || active.size >= 8)
        return res
          .header("Retry-After", "1")
          .code(429)
          .send({ error: { code: "RATE_LIMIT" } });
      tokens--;
      active.add(r.id);
      if (
        r.headers.origin ||
        r.headers.cookie ||
        r.headers["x-nora-profile"] ||
        r.headers["content-encoding"]
      )
        return res.code(400).send({ error: { code: "INVALID" } });
    });
    publicApp.addHook("onResponse", async (r) => release(r));
    publicApp.addHook("onTimeout", async (r) => release(r));
    publicApp.addHook("onRequestAbort", async (r) => release(r));
    publicApp.post(
      "/hooks/:id",
      { config: { publicWebhook: true }, bodyLimit: 32768 },
      async (r, res) => {
        const headers: Record<string, string | undefined> = {};
        for (const k of [
          "webhook-id",
          "webhook-timestamp",
          "webhook-signature",
          "x-github-delivery",
          "x-hub-signature-256",
          "x-github-event",
        ])
          if (typeof r.headers[k] === "string")
            headers[k] = r.headers[k] as string;
        const value = await repo.receive(
          id(r.params),
          r.body as Uint8Array,
          headers,
        );
        return res.code(value.duplicate ? 200 : 202).send(value);
      },
    );
  });
}
