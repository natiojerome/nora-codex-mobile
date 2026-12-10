import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  McpConnectionFailure,
  type McpConnections,
} from "../../contracts/mcp-connections.js";
const id = z.uuid(),
  revision = z.number().int().positive();
const context = z.strictObject({
  projectId: id.nullable(),
  policy: z.enum(["read-only", "workspace-write", "yolo"]),
});
const token = z
  .string()
  .min(1)
  .max(8192)
  .refine((v) => !/[\r\n\0]/.test(v));
export function registerMcpConnections(
  app: FastifyInstance,
  current: () => McpConnections,
  validateProjects?: (ids: string[]) => Promise<void>,
) {
  app.register(async (scope) => {
    scope.setErrorHandler((e, _req, res) => {
      const code =
        e instanceof McpConnectionFailure
          ? e.code
          : e instanceof z.ZodError
            ? "INVALID"
            : "UNAVAILABLE";
      return res
        .code(
          code === "INVALID"
            ? 400
            : code === "NOT_FOUND"
              ? 404
              : code === "CONFLICT" ||
                  code === "OAUTH_EXPIRED" ||
                  code === "REQUIRED"
                ? 409
                : code === "DENIED"
                  ? 403
                  : code === "LIMIT"
                    ? 422
                    : code === "AUTH_REQUIRED"
                      ? 412
                      : 503,
        )
        .send({ error: { code: "MCP_" + code } });
    });
    scope.get("/ui/mcp/connections", (req) =>
      current().list(
        z.strictObject({ catalog: z.enum(["1"]).optional() }).parse(req.query)
          .catalog === "1",
      ),
    );
    scope.post("/ui/mcp/connections", { bodyLimit: 16384 }, (req) =>
      current().create(
        z
          .strictObject({
            operationId: id,
            name: z.string().trim().min(1).max(80),
            url: z.string().url().max(2048),
            auth: z.enum(["none", "bearer", "oauth"]),
            token: token.optional(),
            clientId: z.string().trim().min(1).max(500).optional(),
          })
          .parse(req.body),
      ),
    );
    scope.get("/ui/mcp/connections/:id", (req) =>
      current().read(z.object({ id }).parse(req.params).id),
    );
    scope.patch(
      "/ui/mcp/connections/:id",
      { bodyLimit: 524288 },
      async (req) => {
        const body = z
          .strictObject({
            expectedVersion: revision,
            auth: z.enum(["none", "bearer", "oauth"]).optional(),
            clientId: z.string().min(1).max(500).nullable().optional(),
            name: z.string().trim().min(1).max(80).optional(),
            enabled: z.boolean().optional(),
            projectIds: z.array(id).max(100).nullable().optional(),
            token: token.optional(),
            grants: z
              .array(
                z.strictObject({
                  name: z.string().max(200),
                  digest: z.string().regex(/^[a-f0-9]{64}$/),
                  access: z.enum(["read", "write"]),
                }),
              )
              .max(300)
              .optional(),
          })
          .parse(req.body);
        const connectionId = z.object({ id }).parse(req.params).id;
        if (body.projectIds?.length) {
          const previous = await current().read(connectionId),
            added = body.projectIds.filter(
              (id) => !previous.projectIds?.includes(id),
            );
          if (added.length) {
            if (!validateProjects) throw new McpConnectionFailure("DENIED");
            await validateProjects(added);
          }
        }
        return current().edit(connectionId, body);
      },
    );
    scope.delete("/ui/mcp/connections/:id", (req) =>
      current().remove(
        z.object({ id }).parse(req.params).id,
        z.strictObject({ expectedVersion: revision }).parse(req.body)
          .expectedVersion,
      ),
    );
    for (const action of ["refresh", "oauth"] as const)
      scope.post("/ui/mcp/connections/:id/" + action, (req) =>
        current().refresh(
          z.object({ id }).parse(req.params).id,
          z.strictObject({ expectedVersion: revision }).parse(req.body)
            .expectedVersion,
          action === "oauth",
        ),
      );
    scope.post("/ui/mcp/oauth/complete", { bodyLimit: 16384 }, async (req) => {
      const input = z
        .strictObject({
          state: z.string().regex(/^[a-f0-9]{64}$/),
          code: z.string().min(1).max(4096).optional(),
          error: z.string().max(200).optional(),
          iss: z.string().url().max(2048).optional(),
        })
        .parse(req.body);
      const finished = await current().finish(input);
      return { status: "connected", ...finished };
    });
    // Unauthenticated landing only. Strict session cookies are sent by the same-origin module's POST.
    scope.get("/ui/mcp/oauth/callback", (_req, res) =>
      res
        .header("Referrer-Policy", "no-referrer")
        .type("text/html")
        .send(
          '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><link rel="stylesheet" href="/onde.css"><link rel="stylesheet" href="/controls.css"><title>Connexion MCP · Nora</title><body><main class="mcp-oauth-page"><h1>Nora</h1><p id="mcp-oauth-status" role="status">Connexion au fournisseur…</p><a href="/connexions">Revenir aux connexions MCP</a></main><script type="module" src="/assets/mcp-oauth-callback.js"></script></body></html>',
        ),
    );
    scope.post("/internal/mcp/catalog", (req) =>
      current()
        .catalog(z.strictObject({ context }).parse(req.body).context)
        .then((items) => ({ items })),
    );
    scope.post(
      "/internal/mcp/call",
      { bodyLimit: 131072 },
      async (req, res) => {
        const controller = new AbortController();
        const aborted = () => controller.abort();
        const closed = () => {
          if (!res.raw.writableEnded) controller.abort();
        };
        req.raw.once("aborted", aborted);
        res.raw.once("close", closed);
        if (req.raw.aborted || res.raw.destroyed) controller.abort();
        try {
          const input = z
            .strictObject({
              connectionId: id,
              remoteName: z.string().min(1).max(200),
              digest: z.string().regex(/^[a-f0-9]{64}$/),
              version: revision,
              context,
              callId: z.string().min(1).max(200),
              arguments: z.record(z.string(), z.unknown()),
            })
            .parse(req.body);
          return await current().call({ ...input, signal: controller.signal });
        } finally {
          req.raw.off("aborted", aborted);
          res.raw.off("close", closed);
        }
      },
    );
  });
}
