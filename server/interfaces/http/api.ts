import { registerOverview } from "./overview.js";
import { registerPersonaArchive } from "./persona-archive.js";
import { registerNotifications } from "./notifications.js";
import { registerWebhooks, webhookCode } from "./webhooks.js";
import { WebhookFailure } from "../../contracts/webhooks.js";
import { registerEventRules } from "./event-rules.js";
import { registerAutomations } from "./automations.js";
import { registerRoutingLimits } from "./routing-limits.js";
import { registerDevTeam } from "./dev-team.js";
import { registerConversationImports } from "./conversation-imports.js";
import { ImportFailure } from "../../contracts/conversation-import.js";
import { registerProfilePreferences } from "./profile-preferences.js";
import type { ConversationLifecycle } from "../../contracts/conversation-lifecycle.js";
import type { ConversationSynchronization } from "../../contracts/conversation-sync.js";
import { executionPolicySchema } from "./execution-policy.js";
import { registerSharedPublication } from "./shared-publication.js";
import type { SharedConversations } from "../../contracts/shared-conversations.js";
import { registerPersonas } from "./personas.js";
import type { Personas } from "../../application/personas.js";
import type { Mission } from "../../contracts/mission.js";
import Fastify from "fastify";
import { timingSafeEqual, createHash } from "node:crypto";
import { z } from "zod";
import type { Missions } from "../../application/missions.js";
import { DomainError } from "../../contracts/mission.js";
function publicMission(mission: Mission) {
  if (!mission.persona) return mission;
  const { instructions, ...persona } = mission.persona;
  void instructions;
  return { ...mission, persona };
}
const id = z.string().uuid(),
  positive = z.coerce.number().int().positive();
const engineSchema = z.strictObject({
  provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
  model: z.string().regex(/^[A-Za-z0-9._:/-]{1,200}$/),
  effort: z.string().max(30).nullable(),
});
const submitSchema = z
  .object({
    workspace: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/),
    prompt: z.string().trim().min(1),
    displayPrompt: z.string().trim().min(1).max(40000).optional(),
    engine: z
      .strictObject({
        provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
        model: z.string().regex(/^[A-Za-z0-9._:/-]{1,200}$/),
        effort: z.string().max(30).nullable(),
      })
      .optional(),
    sessionId: id.optional(),
    policy: executionPolicySchema.optional(),
    maxAttempts: z.number().int().positive().default(1),
  })
  .strict();
const hash = (value: string) => createHash("sha256").update(value).digest();
export function buildApi(
  missions: Missions,
  options: {
    notifications?: import("../../contracts/notifications.js").Notifications;
    webhooks?: import("../../contracts/webhooks.js").Webhooks;
    eventRules?: import("../../contracts/event-rules.js").EventRules;
    automations?: import("../../contracts/automations.js").Automations;
    routingLimits?: Parameters<typeof registerRoutingLimits>[1];
    team?: Parameters<typeof registerDevTeam>[1];
    delegation?: Pick<
      import("../../contracts/delegation.js").Delegation,
      "context" | "workPlans" | "workPlanHistory"
    >;
    imports?: import("../../contracts/conversation-import.js").ConversationImports;
    personas?: Personas;
    personaArchive?: import("../../contracts/persona-archive.js").PersonaArchive;
    shared?: SharedConversations;
    synchronization?: ConversationSynchronization;
    lifecycle?: ConversationLifecycle;
    preferences?: import("../../contracts/profile-preferences.js").ProfilePreferences;
    profileScope?: import("../../contracts/profile-scope.js").ProfileScope;
    overview?: import("../../contracts/overview.js").Overview;
    profileQuery?: (
      sql: string,
      values?: unknown[],
    ) => Promise<{ rows: Record<string, unknown>[] }>;

    token: string;
    bodyBytes: number;
    pageSize: number;
    health: () => Promise<void>;
  },
) {
  if (options.token.length < 32)
    throw new Error("API token must contain at least 32 random characters");
  const app = Fastify({
    logger: false,
    bodyLimit: options.bodyBytes,
    requestTimeout: 30000,
  });
  if (options.profileScope)
    app.addHook("onRequest", (req, _res, done) => {
      if (req.routeOptions.config.publicWebhook) {
        options.profileScope!.run(undefined, done);
        return;
      }
      const value = req.headers["x-nora-profile"];
      const id = value === undefined ? undefined : z.uuid().parse(value);
      options.profileScope!.run(id, done);
    });
  if (options.overview) registerOverview(app, options.overview, publicMission);
  if (options.notifications && options.profileScope)
    registerNotifications(app, options.notifications, options.profileScope);
  if (options.webhooks && options.profileScope)
    registerWebhooks(app, options.webhooks, options.profileScope);
  if (options.eventRules && options.profileScope)
    registerEventRules(app, options.eventRules, options.profileScope);
  if (options.automations && options.profileScope)
    registerAutomations(app, options.automations, options.profileScope);
  if (options.routingLimits && options.profileScope)
    registerRoutingLimits(app, options.routingLimits, options.profileScope);
  if (options.team && options.profileScope)
    registerDevTeam(app, options.team, options.profileScope);
  if (options.delegation)
    app.get("/v1/missions/:id/delegation", (req) =>
      options.delegation!.context(z.object({ id }).parse(req.params).id),
    );
  if (options.delegation?.workPlans) {
    app.get("/v1/sessions/:id/work-plans", (req) => {
      const session = z.object({ id }).parse(req.params).id;
      const q = z
        .strictObject({ before: z.uuid().optional() })
        .parse(req.query);
      return options.delegation!.workPlans!(session, q.before);
    });
    app.get("/v1/sessions/:id/work-plans/:planId", (req) => {
      const p = z.object({ id, planId: id }).parse(req.params);
      const q = z
        .strictObject({ before: z.coerce.number().int().positive().optional() })
        .parse(req.query);
      return options.delegation!.workPlanHistory!(p.id, p.planId, q.before);
    });
  }
  const expected = hash(options.token);
  app.addHook("onRequest", async (req, res) => {
    res
      .header("Cache-Control", "no-store")
      .header("X-Content-Type-Options", "nosniff")
      .header("X-Robots-Tag", "noindex, nofollow");
    if (req.routeOptions.config.publicWebhook) return;
    if (req.url === "/health" && req.method === "GET") return;
    const token =
      /^Bearer (.+)$/.exec(req.headers.authorization ?? "")?.[1] ?? "";
    if (!timingSafeEqual(hash(token), expected)) {
      res.header("WWW-Authenticate", 'Bearer realm="nora"');
      return res.code(401).send({
        error: {
          code: "UNAUTHENTICATED",
          message: "Authentification requise.",
        },
      });
    }
    if (req.headers.origin)
      return res.code(403).send({
        error: {
          code: "ORIGIN_DENIED",
          message:
            "Cette API serveur utilise des clients authentifiés, pas des cookies navigateur.",
        },
      });
  });
  app.setErrorHandler((error, _req, res) => {
    if (error instanceof WebhookFailure)
      return res
        .header("Retry-After", "60")
        .code(webhookCode(error.code))
        .send({ error: { code: error.code } });
    if (error instanceof ImportFailure)
      return res.code(409).send({ error: { code: error.code } });
    if (error instanceof z.ZodError)
      return res.code(400).send({
        error: {
          code: "INVALID",
          message: "Paramètres invalides.",
          fields: error.issues.map((i) => i.path.join(".")),
        },
      });
    if (error instanceof DomainError)
      return res
        .code(
          error.code === "NOT_FOUND"
            ? 404
            : error.code === "INVALID"
              ? 400
              : 409,
        )
        .send({ error: { code: error.code, message: error.message } });
    if ((error as { statusCode?: number }).statusCode === 413)
      return res.code(413).send({
        error: {
          code: "BODY_TOO_LARGE",
          message: "La requête dépasse la taille configurée.",
        },
      });
    if ((error as { statusCode?: number }).statusCode === 400)
      return res
        .code(400)
        .send({ error: { code: "INVALID", message: "JSON invalide." } });
    if ((error as { statusCode?: number }).statusCode === 415)
      return res.code(415).send({
        error: {
          code: "UNSUPPORTED_MEDIA_TYPE",
          message: "Envoie du JSON ou une requête sans corps.",
        },
      });
    return res.code(503).send({
      error: {
        code: "UNAVAILABLE",
        message:
          "Service indisponible. Conserve la même clé d’idempotence pour réessayer.",
      },
    });
  });
  if (options.imports && options.profileScope)
    registerConversationImports(app, options.imports, options.profileScope);
  if (options.shared) registerSharedPublication(app, options.shared);
  if (options.personas) registerPersonas(app, options.personas);
  if (options.personaArchive)
    registerPersonaArchive(app, options.personaArchive);
  app.get("/health", async () => {
    await options.health();
    return { ok: true };
  });
  app.get("/v1/execution", () => missions.executionPreferences());
  app.patch("/v1/execution", (req) => {
    const body = z
      .strictObject({ defaultPolicy: executionPolicySchema })
      .parse(req.body);
    return missions.setExecutionPolicy(body.defaultPolicy);
  });
  app.get("/v1/capabilities", async () => ({
    version: 1,
    engine: missions.engine,
    voice: false,
    interactiveApprovals: false,
    remoteDataConnections: false,
  }));
  app.post("/v1/missions", async (req, res) => {
    const key = id.parse(req.headers["idempotency-key"]),
      body = submitSchema.parse(req.body);
    const value = await missions.submit(key, {
      workspace: body.workspace,
      prompt: body.prompt,
      ...(body.engine ? { engine: body.engine } : {}),
      ...(body.displayPrompt ? { displayPrompt: body.displayPrompt } : {}),
      ...(body.policy ? { policy: body.policy } : {}),
      maxAttempts: body.maxAttempts,
      ...(body.sessionId ? { sessionId: body.sessionId } : {}),
    });
    res.header("Location", "/v1/missions/" + value.id);
    return res.code(201).send(publicMission(value));
  });
  app.get("/v1/missions", async (req) => {
    const q = z
      .object({
        after: id.optional(),
        limit: positive.optional(),
        sessionId: id.optional(),
      })
      .strict()
      .parse(req.query);
    const page = await missions.list(
      q.after,
      Math.min(q.limit ?? options.pageSize, options.pageSize),
      q.sessionId,
    );
    return { ...page, items: page.items.map(publicMission) };
  });
  if (options.synchronization)
    app.get("/v1/conversations/sync", (req) =>
      options.synchronization!.status(
        z.strictObject({ accountId: id }).parse(req.query).accountId,
      ),
    );
  if (options.lifecycle) {
    app.delete("/v1/sessions/:id", (req) =>
      options.lifecycle!.change(
        z.object({ id }).parse(req.params).id,
        z.strictObject({ accountId: id }).parse(req.body).accountId,
        true,
      ),
    );
    app.post("/v1/sessions/:id/restore", (req) =>
      options.lifecycle!.change(
        z.object({ id }).parse(req.params).id,
        z.strictObject({ accountId: id }).parse(req.body).accountId,
        false,
      ),
    );
  }
  app.put("/v1/sessions/:id", async (req) => {
    const session = id.parse(z.object({ id }).parse(req.params).id);
    const b = z
      .strictObject({
        workspace: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/),
        engine: engineSchema.optional(),
        project: z
          .strictObject({
            id,
            accountId: id,
            name: z.string().trim().min(1).max(200),
          })
          .optional(),
      })
      .parse(req.body);
    return missions.createSession(session, b.workspace, b.engine, b.project);
  });
  app.get("/v1/sessions/:id", (req) =>
    missions.session(z.object({ id }).parse(req.params).id),
  );
  app.patch("/v1/sessions/:id", (req) => {
    const b = z
      .strictObject({
        binding: z
          .strictObject({
            workspace: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/),
            project: z.strictObject({
              id,
              accountId: id,
              name: z.string().trim().min(1).max(200),
            }),
          })
          .optional(),
        policy: executionPolicySchema.nullable().optional(),
        title: z.string().trim().min(1).max(120).optional(),
        engine: engineSchema.optional(),
      })
      .refine((v) => Object.keys(v).length > 0)
      .parse(req.body);
    return missions.updateSession(z.object({ id }).parse(req.params).id, {
      ...(b.binding ? { binding: b.binding } : {}),
      ...(b.title !== undefined ? { title: b.title } : {}),
      ...(b.policy !== undefined ? { policy: b.policy } : {}),
      ...(b.engine ? { engine: b.engine } : {}),
    });
  });
  app.get("/v1/sessions", async (req) => {
    const q = z
      .strictObject({
        after: id.optional(),
        limit: positive.optional(),
        projectId: id.optional(),
        trash: z.enum(["true", "false"]).optional(),
        archived: z.enum(["true", "false"]).optional(),
      })
      .parse(req.query);
    return missions.sessions(
      q.after,
      Math.min(q.limit ?? options.pageSize, options.pageSize),
      q.projectId,
      q.trash === "true",
      q.archived === undefined ? undefined : q.archived === "true",
    );
  });
  app.get("/v1/missions/:id", async (req) =>
    missions.get(z.object({ id }).parse(req.params).id).then(publicMission),
  );
  app.get("/v1/missions/:id/events", async (req) => {
    const mission = z.object({ id }).parse(req.params).id;
    const q = z
      .object({
        after: z.coerce.number().int().nonnegative().default(0),
        limit: positive.optional(),
      })
      .strict()
      .parse(req.query);
    return missions.events(
      mission,
      q.after,
      Math.min(q.limit ?? options.pageSize, options.pageSize),
    );
  });
  app.post("/v1/missions/:id/cancel", async (req) =>
    missions.cancel(z.object({ id }).parse(req.params).id).then(publicMission),
  );
  app.post("/v1/missions/:id/retry", async (req) => {
    const mission = z.object({ id }).parse(req.params).id,
      key = id.parse(req.headers["idempotency-key"]);
    const body = z
      .object({
        expectedVersion: z.number().int().positive(),
        resolution: z.enum([
          "safe-replay",
          "effects-accounted-for",
          "continue",
        ]),
      })
      .strict()
      .parse(req.body);
    return missions
      .retry(mission, body.expectedVersion, key, body.resolution)
      .then(publicMission);
  });
  app.post("/v1/missions/:id/reconcile", async (req) => {
    const mission = z.object({ id }).parse(req.params).id,
      key = id.parse(req.headers["idempotency-key"]);
    const body = z
      .object({
        expectedVersion: z.number().int().positive(),
        outcome: z.discriminatedUnion("status", [
          z
            .object({
              status: z.literal("succeeded"),
              result: z.string().trim().min(1),
            })
            .strict(),
          z.object({ status: z.literal("cancelled") }).strict(),
        ]),
      })
      .strict()
      .parse(req.body);
    return missions
      .reconcile(mission, body.expectedVersion, key, body.outcome)
      .then(publicMission);
  });
  if (options.profileQuery) {
    app.post("/v1/profiles/legacy", async (req) => {
      const { accountId } = z
        .strictObject({ accountId: z.uuid() })
        .parse(req.body);
      await options.profileQuery!(
        "INSERT INTO nora_runtime.profile_legacy(singleton,account_id) VALUES(true,$1) ON CONFLICT DO NOTHING",
        [accountId],
      );
      return { ok: true };
    });
    app.get("/v1/profiles/cache-origin", async () => ({
      accountId:
        (
          await options.profileQuery!(
            "SELECT account_id FROM nora_runtime.profile_ui_cache_origin WHERE singleton",
          )
        ).rows[0]?.account_id ?? null,
    }));
    app.get("/v1/profiles/idle", async () => {
      const value = await options.profileQuery!(
        "SELECT EXISTS(SELECT 1 FROM nora_runtime.missions WHERE status IN ('queued','running','needs_reconciliation')) AS busy",
      );
      return { idle: !value.rows[0]?.busy };
    });
  }
  if (options.preferences && options.profileScope)
    registerProfilePreferences(app, options.preferences, options.profileScope);
  return app;
}

declare module "fastify" {
  interface FastifyContextConfig {
    publicWebhook?: boolean;
  }
}
