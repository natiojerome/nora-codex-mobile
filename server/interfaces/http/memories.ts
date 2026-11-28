import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { RemoteData } from "../../contracts/remote-data.js";
const id = z.uuid(),
  version = z.number().int().positive();
const text = z.string().trim().min(1).max(200);
const kind = z.enum([
  "preference",
  "fact",
  "person",
  "company",
  "decision",
  "constraint",
  "commitment",
  "other",
]);
const scope = z.enum(["personal", "company", "project"]);
const context = z.strictObject({ namespace: text, id: text });
const fields = {
  title: text,
  content: z
    .string()
    .max(64000)
    .refine((v) => v.trim().length > 0),
  kind,
  scope,
  context: context.optional(),
  tags: z.array(text).max(30),
};
const params = (value: unknown) => z.object({ id }).parse(value).id;
/** Registered inside the remote-data error/auth boundary, never a generic MCP proxy. */
export function registerMemories(app: FastifyInstance, data: RemoteData) {
  app.get("/ui/memories", (req) =>
    data.call(
      "memory_search",
      z
        .strictObject({
          query: z.string().max(200).optional(),
          scope: scope.optional(),
          kind: kind.optional(),
          context: context.optional(),
          cursor: z.string().max(2048).optional(),
          limit: z.coerce.number().int().min(1).max(100).default(20),
        })
        .parse(req.query),
    ),
  );
  app.get("/ui/memories/:id", (req) =>
    data.call("memory_get", { id: params(req.params) }),
  );
  app.get("/ui/memories/:id/revisions", (req) =>
    data.call("memory_revisions", {
      id: params(req.params),
      ...z
        .strictObject({
          beforeVersion: z.coerce.number().int().positive().optional(),
          limit: z.coerce.number().int().min(1).max(30).default(10),
        })
        .parse(req.query),
    }),
  );
  app.post("/ui/memories", { bodyLimit: 80000 }, (req) => {
    const body = z
      .strictObject({
        ...fields,
        kind: kind.default("fact"),
        scope: scope.default("personal"),
        tags: fields.tags.default([]),
        operationId: id,
      })
      .refine((v) => (v.scope === "personal" ? !v.context : !!v.context))
      .parse(req.body);
    return data.call("memory_create", {
      ...body,
      source: { namespace: "nora-ui", reference: body.operationId },
    });
  });
  // Deliberately partial: preserves existing context, source, confidence and scope.
  app.patch("/ui/memories/:id", { bodyLimit: 80000 }, (req) =>
    data.call("memory_update", {
      id: params(req.params),
      ...z
        .strictObject({
          title: fields.title,
          content: fields.content,
          kind,
          tags: fields.tags,
          expectedVersion: version,
        })
        .parse(req.body),
    }),
  );
  app.post("/ui/memories/:id/forget", (req) =>
    data.call("memory_forget", {
      id: params(req.params),
      ...z
        .strictObject({ expectedVersion: version, confirm: z.literal(true) })
        .transform(({ expectedVersion }) => ({ expectedVersion }))
        .parse(req.body),
    }),
  );
}
