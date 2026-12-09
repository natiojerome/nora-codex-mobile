import { registerWallets } from "./wallets.js";
import { registerMemories } from "./memories.js";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { DataFailure, type RemoteData } from "../../contracts/remote-data.js";
const uuid = z.string().uuid(),
  text = z.string().trim().min(1).max(200),
  long = z.string().max(16000);
const projectStatus = z.enum([
  "planning",
  "active",
  "blocked",
  "paused",
  "completed",
  "archived",
]);
const projectFields = {
  name: text,
  objective: long.min(1),
  description: long,
  nextAction: long,
  successCriteria: long,
  evidence: long,
  status: projectStatus,
};
const itemFields = {
  title: text,
  details: long,
  status: z.string().max(32),
  parentId: uuid.nullable(),
  successCriteria: long,
  evidence: long,
  dueAt: z.string().datetime({ offset: true }).nullable(),
  tags: z.array(text).max(30),
};
const pagination = {
  cursor: z.string().max(2048).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
};
export function registerRemoteData(
  app: FastifyInstance,
  data: RemoteData,
  connectHistory?: (
    password: string,
    replace?: boolean,
  ) => Promise<{ status: string }>,
) {
  app.register(async (scope) => {
    scope.setErrorHandler((e, _req, res) =>
      res
        .code(
          e instanceof z.ZodError
            ? 400
            : e instanceof DataFailure
              ? e.code === "DATA_GONE"
                ? 410
                : e.code === "DATA_NOT_FOUND"
                  ? 404
                  : e.code === "DATA_CONFLICT"
                    ? 409
                    : e.code === "DATA_INVALID"
                      ? 400
                      : e.code === "DATA_AUTH_REQUIRED" ||
                          e.code === "DATA_CONNECTION_REQUIRED"
                        ? 412
                        : 503
              : 503,
        )
        .send({
          error: {
            code:
              e instanceof DataFailure
                ? e.code
                : e instanceof z.ZodError
                  ? "DATA_INVALID"
                  : "DATA_UNAVAILABLE",
          },
        }),
    );
    registerMemories(scope, data);
    registerWallets(scope, data);
    scope.get("/ui/data/status", () => data.status());
    if (connectHistory)
      scope.post(
        "/ui/data/conversations/connect",
        { bodyLimit: 4096 },
        (req) => {
          const b = z
            .strictObject({
              password: z.string().min(1).max(1024),
              consent: z.literal(true),
              replace: z.boolean().default(false),
            })
            .parse(req.body);
          return connectHistory(b.password, b.replace);
        },
      );
    scope.get("/ui/projects", (req) =>
      data.call(
        "projects_search",
        z
          .strictObject({
            ...pagination,
            query: z.string().max(200).optional(),
            status: projectStatus.optional(),
          })
          .parse(req.query),
      ),
    );
    scope.post("/ui/projects", (req) =>
      data.call(
        "projects_create",
        z
          .strictObject({
            ...projectFields,
            description: long.default(""),
            nextAction: long.default(""),
            successCriteria: long.optional(),
            evidence: long.optional(),
            status: projectStatus.default("planning"),
            operationId: uuid,
          })
          .parse(req.body),
      ),
    );
    scope.get("/ui/projects/:id", (req) =>
      data.call("projects_overview", {
        id: z.object({ id: uuid }).parse(req.params).id,
        ...z.strictObject(pagination).parse(req.query),
      }),
    );
    scope.patch("/ui/projects/:id", (req) =>
      data.call("projects_update", {
        id: z.object({ id: uuid }).parse(req.params).id,
        ...z
          .object(projectFields)
          .partial()
          .extend({ expectedVersion: z.number().int().positive() })
          .strict()
          .parse(req.body),
      }),
    );
    scope.get("/ui/projects/:id/items", (req) =>
      data.call("projects_items_list", {
        projectId: z.object({ id: uuid }).parse(req.params).id,
        ...z
          .strictObject({
            ...pagination,
            kind: z
              .enum(["goal", "task", "blocker", "decision", "reference"])
              .optional(),
            status: z.string().max(32).optional(),
          })
          .parse(req.query),
      }),
    );
    scope.post("/ui/projects/:id/items", (req) =>
      data.call("projects_item_create", {
        projectId: z.object({ id: uuid }).parse(req.params).id,
        ...z
          .object(itemFields)
          .partial()
          .extend({
            title: text,
            kind: z.enum(["goal", "task", "blocker", "decision"]),
            operationId: uuid,
          })
          .strict()
          .parse(req.body),
      }),
    );
    scope.get("/ui/project-items/:id", (req) =>
      data.call("projects_item_get", {
        id: z.object({ id: uuid }).parse(req.params).id,
      }),
    );
    scope.patch("/ui/project-items/:id", (req) =>
      data.call("projects_item_update", {
        id: z.object({ id: uuid }).parse(req.params).id,
        ...z
          .object(itemFields)
          .partial()
          .extend({ expectedVersion: z.number().int().positive() })
          .strict()
          .parse(req.body),
      }),
    );
    scope.get("/ui/shared-conversations", (req) =>
      data.call(
        "conversations_list",
        z
          .strictObject({
            afterId: uuid.optional(),
            limit: z.coerce.number().int().min(1).max(100).optional(),
            status: z.enum(["active", "archived"]).optional(),
          })
          .parse(req.query),
      ),
    );
    scope.get("/ui/shared-conversations/:id/messages", (req) =>
      data.call("conversations_messages", {
        conversationId: z.object({ id: uuid }).parse(req.params).id,
        ...z
          .strictObject({
            after: z.coerce.number().int().min(0).optional(),
            through: z.coerce.number().int().min(0).optional(),
            limit: z.coerce.number().int().min(1).max(100).optional(),
          })
          .parse(req.query),
      }),
    );
  });
}
