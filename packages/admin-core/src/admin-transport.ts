import http from "node:http";
import { timingSafeEqual, createHash } from "node:crypto";
import { readFile, lstat, chmod } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/server";
import {
  adminSchemas,
  adminResource,
  AdminFailure,
  type AdminMethod,
  type AdminResource,
} from "./administration.js";
export const adminClientSchema = z.strictObject({
  format: z.literal(1),
  owner: z.uuid(),
  token: z.string().min(32),
  socket: z.string().startsWith("/"),
});
export type AdminClientConfig = z.infer<typeof adminClientSchema>;
export async function adminClientConfig(file: string) {
  const s = await lstat(file);
  if (!s.isFile() || s.isSymbolicLink() || (s.mode & 0o007) !== 0)
    throw new AdminFailure("DENIED");
  return adminClientSchema.parse(JSON.parse(await readFile(file, "utf8")));
}
export async function adminRequest(
  config: AdminClientConfig,
  resource: AdminResource,
  method: AdminMethod,
  args: unknown,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const networkFailure = () =>
      reject(
        new AdminFailure(
          ["admin_apply", "admin_rollback"].includes(method)
            ? "OUTCOME_UNKNOWN"
            : "UNAVAILABLE",
        ),
      );
    const body = JSON.stringify({
      format: 1,
      resource,
      method,
      arguments: args,
    });
    const req = http.request(
      {
        socketPath: config.socket,
        path: "/v1/admin",
        method: "POST",
        headers: {
          Authorization: "Bearer " + config.token,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
        timeout: 20000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (b: Buffer) => {
          size += b.length;
          if (size > 1048576) req.destroy(new AdminFailure("UNAVAILABLE"));
          else chunks.push(b);
        });
        res.on("error", networkFailure);
        res.on("end", () => {
          try {
            const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
            if (res.statusCode !== 200) {
              reject(new AdminFailure(value.error?.code ?? "UNAVAILABLE"));
              return;
            }
            resolve(value);
          } catch {
            networkFailure();
          }
        });
      },
    );
    req.on("error", networkFailure);
    req.on("timeout", () => req.destroy(new AdminFailure("OUTCOME_UNKNOWN")));
    req.end(body);
  });
}
const descriptions: Record<AdminMethod, string> = {
  admin_read:
    "Lire l’état réel et sa révision ; droits et limites opérateur explicites.",
  admin_plan:
    "Valider et préparer un changement typé sur la révision lue, sans effet externe.",
  admin_apply:
    "Appliquer un changement typé avec operationId UUID stable et expectedRevision. Lire le résultat vérifié ; ne jamais répéter une issue inconnue.",
  admin_operation_get:
    "Réconcilier une opération par son UUID après réponse perdue. Seul succeeded établit le résultat ; outcome_unknown bloque les nouvelles écritures.",
  admin_rollback:
    "Restaurer l’état précédant une opération réussie si aucun changement ultérieur. Nouvel operationId UUID et révision courante. Pour les tâches, restauration de définition seulement.",
};
export function createAdminMcp(
  resource: AdminResource,
  call: (m: AdminMethod, a: unknown) => Promise<Record<string, unknown>>,
  change?: z.ZodType,
) {
  const server = new McpServer({
    name: "nora-admin-" + resource,
    version: "1.0.0",
  });
  for (const name of Object.keys(adminSchemas) as AdminMethod[]) {
    const readOnly = !["admin_apply", "admin_rollback"].includes(name);
    server.registerTool(
      name,
      {
        description:
          {
            caddy: "Caddy reverse-proxy domaines sites backend",
            ufw: "UFW pare-feu règles ports TCP UDP",
            automations: "Tâches récurrentes planification automatisations",
          }[resource] +
          " · " +
          descriptions[name],
        inputSchema:
          change && (name === "admin_apply" || name === "admin_plan")
            ? adminSchemas[name].extend({ change })
            : adminSchemas[name],
        annotations: {
          readOnlyHint: readOnly,
          destructiveHint: !readOnly,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      async (args: unknown) => {
        try {
          const result = await call(name, args);
          return {
            content: [{ type: "text" as const, text: JSON.stringify(result) }],
            structuredContent: result,
          };
        } catch (e) {
          const code =
            e instanceof AdminFailure
              ? e.code
              : e instanceof z.ZodError
                ? "INVALID"
                : "UNAVAILABLE";
          return {
            isError: true,
            content: [
              {
                type: "text" as const,
                text: JSON.stringify({ error: { code } }),
              },
            ],
          };
        }
      },
    );
  }
  return server;
}
export async function serveAdminSocket(
  socket: string,
  token: string,
  call: (
    r: AdminResource,
    m: AdminMethod,
    a: unknown,
  ) => Promise<Record<string, unknown>>,
  health?: () => Promise<unknown>,
) {
  const parent = await lstat(path.dirname(socket));
  if (
    !parent.isDirectory() ||
    parent.isSymbolicLink() ||
    (parent.mode & 0o022) !== 0 ||
    parent.uid !== process.getuid?.()
  )
    throw new AdminFailure("DENIED");
  const requestSchema = z.strictObject({
    format: z.literal(1),
    resource: adminResource,
    method: z.enum([
      "admin_read",
      "admin_plan",
      "admin_apply",
      "admin_operation_get",
      "admin_rollback",
    ]),
    arguments: z.record(z.string(), z.unknown()),
  });
  const hash = (s: string) => createHash("sha256").update(s).digest();
  const server = http.createServer(async (req, res) => {
    res.setHeader("Connection", "close");
    res.setHeader("Content-Type", "application/json");
    if (!(
      (req.method === "POST" && req.url === "/v1/admin") ||
      (req.method === "GET" && req.url === "/v1/health")
    )) {
      res.writeHead(404).end();
      return;
    }
    if (
      !timingSafeEqual(
        hash(req.headers.authorization ?? ""),
        hash("Bearer " + token),
      )
    ) {
      res.writeHead(403).end(JSON.stringify({ error: { code: "DENIED" } }));
      return;
    }
    if (req.method === "GET") {
      try {
        res.end(JSON.stringify((await health?.()) ?? { ready: true }));
      } catch {
        res
          .writeHead(503)
          .end(JSON.stringify({ error: { code: "UNAVAILABLE" } }));
      }
      return;
    }
    let body = "";
    try {
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 131072) throw new AdminFailure("INVALID");
      }
      const a = requestSchema.parse(JSON.parse(body));
      res.end(JSON.stringify(await call(a.resource, a.method, a.arguments)));
    } catch (e) {
      const code =
        e instanceof AdminFailure
          ? e.code
          : e instanceof z.ZodError
            ? "INVALID"
            : "UNAVAILABLE";
      res
        .writeHead(
          code === "DENIED"
            ? 403
            : code === "CONFLICT"
              ? 409
              : code === "INVALID"
                ? 400
                : 503,
        )
        .end(JSON.stringify({ error: { code } }));
    }
  });
  server.requestTimeout = 30000;
  server.headersTimeout = 10000;
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(socket, resolve);
  });
  await chmod(socket, 0o660);
  return server;
}
