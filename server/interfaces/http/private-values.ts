import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { PrivateValues } from "../../application/private-values.js";
import { PrivateFailure } from "../../contracts/private-values.js";
const uuid = z.uuid(),
  field = z.strictObject({
    id: z
      .string()
      .regex(/^[a-z][a-z0-9_]*$/)
      .max(64),
    label: z.string().min(1).max(512),
    type: z.enum(["text", "secret"]),
    required: z.boolean(),
  }),
  requestSchema = z.strictObject({
    id: uuid,
    title: z.string().min(1).max(512),
    fields: z.array(field).min(1).max(128),
    targetId: uuid.nullable().optional(),
    sessionId: uuid.nullable(),
    projectId: uuid.nullable(),
  }),
  values = z.record(z.string(), z.string());
export function registerPrivateValues(
  app: FastifyInstance,
  o: {
    current: () => PrivateValues;
    binding: (cookie?: string) => Promise<string>;
    verify: (password: string) => Promise<boolean>;
    connect: (password: string) => Promise<{ url: string; token: string }>;
    validate: (
      session: string | null,
      project: string | null,
    ) => Promise<string | null>;
  },
) {
  const service = () => o.current();
  const id = (params: unknown) => z.strictObject({ id: uuid }).parse(params).id;
  app.get("/ui/private", () => service().list());
  app.post("/ui/private/connect", async (req) => {
    const b = z.strictObject({ password: z.string().min(1) }).parse(req.body);
    await service().connect(await o.connect(b.password));
    return { connected: true };
  });
  app.post("/ui/private/reauth", async (req) => {
    const b = z.strictObject({ password: z.string().min(1) }).parse(req.body);
    if (!(await o.verify(b.password))) throw new PrivateFailure("AUTH_FAILED");
    service().authorize(await o.binding(req.headers.cookie));
    return { authorized: true };
  });
  app.post("/ui/private/requests", async (req) => {
    const b = requestSchema.parse(req.body);
    const projectId = await o.validate(b.sessionId, b.projectId);
    return service().request({ ...b, projectId });
  });
  app.get("/ui/private/requests/:id", (req) => service().form(id(req.params)));
  app.post("/ui/private/requests/:id", async (req) => {
    const b = z
      .strictObject({
        values,
        retain: z.boolean(),
        scope: z.enum(["account", "project", "conversation"]),
      })
      .parse(req.body);
    return service().submit(id(req.params), b.values, b.retain, b.scope);
  });
  app.post("/ui/private/requests/:id/cancel", (req) => {
    z.strictObject({}).parse(req.body);
    return service().cancel(id(req.params));
  });
  app.post("/ui/private/entries/:id/read", async (req) => {
    z.strictObject({}).parse(req.body);
    return service().reveal(
      id(req.params),
      await o.binding(req.headers.cookie),
    );
  });
  app.post("/ui/private/entries/:id/update", async (req) => {
    const b = z
      .strictObject({
        version: z.number().int().positive(),
        values,
        operationId: z.uuid().optional(),
      })
      .parse(req.body);
    return service().edit(
      id(req.params),
      b.version,
      b.values,
      await o.binding(req.headers.cookie),
      b.operationId,
    );
  });
  app.post("/ui/private/entries/:id/delete", async (req) => {
    const b = z
      .strictObject({ version: z.number().int().positive() })
      .parse(req.body);
    return service().remove(
      id(req.params),
      b.version,
      await o.binding(req.headers.cookie),
    );
  });
  app.post("/internal/mcp/private/request", async (req) => {
    const b = requestSchema.parse(req.body);
    if (!b.sessionId) throw new PrivateFailure("DENIED");
    const projectId = await o.validate(b.sessionId, b.projectId);
    const f = await service().request({ ...b, projectId });
    return {
      id: f.id,
      status: f.status,
      url: "/prive/" + f.id,
      instruction:
        "Afficher le lien Remplir en privé ; ne jamais demander les valeurs dans le chat.",
    };
  });
  app.post("/internal/mcp/private/status", async (req) => {
    const b = z.strictObject({ id: uuid, sessionId: uuid }).parse(req.body),
      f = await service().form(b.id);
    if (f.sessionId !== b.sessionId) throw new PrivateFailure("DENIED");
    await o.validate(f.sessionId, f.projectId);
    return {
      id: f.id,
      status: f.status,
      ...(f.entryId ? { reference: f.entryId } : {}),
      url: "/prive/" + f.id,
    };
  });
}
