import type { FastifyInstance } from "fastify";
import type { Notifications } from "../../contracts/notifications.js";
import type { ProfileScope } from "../../contracts/profile-scope.js";
import { DomainError } from "../../contracts/mission.js";
import { z } from "zod";
const preferences = z.strictObject({
  completed: z.boolean(),
  failed: z.boolean(),
  attention: z.boolean(),
  pushEnabled: z.boolean(),
});
const subscription = z.strictObject({
  endpoint: z.string().max(2048),
  keys: z.strictObject({
    p256dh: z.string().max(100),
    auth: z.string().max(30),
  }),
});
export function registerNotifications(
  app: FastifyInstance,
  repo: Notifications,
  scope: ProfileScope,
) {
  const owner = () => {
    const v = scope.current();
    if (!v) throw new DomainError("INVALID", "Profil requis.");
    return v;
  };
  const uuid = (p: unknown) => z.strictObject({ id: z.uuid() }).parse(p).id;
  const binding = (h: unknown) =>
    z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .parse(h);
  const browser = (r: { headers: Record<string, unknown> }) =>
    binding(r.headers["x-nora-browser-binding"]);
  app.get("/v1/notifications", (r) => {
    const b = z
      .strictObject({
        unread: z.literal("true").optional(),
        before: z
          .string()
          .regex(/^[0-9]{1,18}$/)
          .optional(),
      })
      .parse(r.query);
    return repo.list(owner(), b.before, b.unread === "true");
  });
  app.get("/v1/notifications/preferences", () => repo.preferences(owner()));
  app.put("/v1/notifications/preferences", (r) => {
    const b = z
      .strictObject({
        expectedVersion: z.number().int().nonnegative(),
        value: preferences,
      })
      .parse(r.body);
    return repo.savePreferences(owner(), b.expectedVersion, b.value);
  });
  app.post("/v1/notifications/read", (r) => {
    const b = z
      .strictObject({ through: z.string().regex(/^[0-9]{1,18}$/) })
      .parse(r.body);
    return repo.seenThrough(owner(), b.through);
  });
  app.get("/v1/notifications/:id", (r) => repo.get(owner(), uuid(r.params)));
  app.post("/v1/notifications/:id/read", (r) => {
    z.strictObject({}).parse(r.body);
    return repo.seen(owner(), uuid(r.params));
  });
  app.get("/v1/push/browser", (r) => repo.browser(owner(), browser(r)));
  app.put("/v1/push/browser", (r) => {
    const b = z
      .strictObject({
        expectedVersion: z.number().int().nonnegative(),
        expiresAt: z.iso.datetime(),
        subscription,
      })
      .parse(r.body);
    const expires = new Date(b.expiresAt);
    if (expires <= new Date() || expires.getTime() > Date.now() + 8 * 86400000)
      throw new DomainError("INVALID", "Session expirée.");
    return repo.subscribe(
      owner(),
      browser(r),
      b.expiresAt,
      b.subscription,
      b.expectedVersion,
    );
  });
  app.delete("/v1/push/browser", (r) => repo.unsubscribe(owner(), browser(r)));
  app.post("/v1/push/test", (r) => {
    const b = z.strictObject({ operationId: z.uuid() }).parse(r.body);
    return repo.test(owner(), browser(r), b.operationId);
  });
  const internal = () => {
    if (scope.current())
      throw new DomainError("INVALID", "Service interne requis.");
  };
  app.post("/v1/push/outbox/claim", (r) => {
    internal();
    z.strictObject({}).parse(r.body);
    return repo.claim();
  });
  app.post("/v1/push/outbox/:id/ready", (r) => {
    internal();
    const b = z.strictObject({ token: z.uuid() }).parse(r.body);
    return repo.ready(uuid(r.params), b.token).then((ready) => ({ ready }));
  });
  app.post("/v1/push/outbox/:id/finish", (r) => {
    internal();
    const b = z
      .strictObject({
        token: z.uuid(),
        outcome: z.enum([
          "accepted",
          "gone",
          "retry",
          "rejected",
          "stale",
          "skipped",
        ]),
        retryAfter: z.number().int().min(0).max(3600).optional(),
      })
      .parse(r.body);
    return repo.finish(uuid(r.params), b.token, b.outcome, b.retryAfter);
  });
}
