import Fastify from "fastify";
import { z } from "zod";
import { BrowserAuth } from "./browser-auth.js";
export function buildBrowser(options: {
  origin: string;
  auth: BrowserAuth;
  apiToken: string;
  apiOrigin: string;
  bodyBytes?: number;
}) {
  const app = Fastify({
    logger: false,
    bodyLimit: options.bodyBytes ?? 1048576,
  });
  app.addHook("onRequest", async (req, res) => {
    res
      .header("Cache-Control", "no-store")
      .header("X-Content-Type-Options", "nosniff");
    if (req.headers.origin && req.headers.origin !== options.origin)
      return res.code(403).send({ error: { code: "ORIGIN_DENIED" } });
    if (req.method !== "GET" && req.headers.origin !== options.origin)
      return res.code(403).send({ error: { code: "ORIGIN_REQUIRED" } });
    if (
      req.url === "/ui/session" &&
      (req.method === "GET" || req.method === "POST")
    )
      return;
    if (!(await options.auth.valid(options.auth.token(req.headers.cookie))))
      return res.code(401).send({ error: { code: "UNAUTHENTICATED" } });
  });
  app.setErrorHandler((error, _req, res) =>
    res.code(error instanceof z.ZodError ? 400 : 503).send({
      error: {
        code: error instanceof z.ZodError ? "INVALID" : "UNAVAILABLE",
      },
    }),
  );
  app.get("/ui/session", async (req) => ({
    authenticated: await options.auth.valid(
      options.auth.token(req.headers.cookie),
    ),
  }));
  app.post("/ui/session", async (req, res) => {
    const { ticket } = z
      .strictObject({ ticket: z.string().regex(/^[a-f0-9]{64}$/) })
      .parse(req.body);
    try {
      const session = await options.auth.claim(ticket);
      res.header("Set-Cookie", options.auth.cookie(session));
      return { authenticated: true };
    } catch {
      return res
        .code(401)
        .send({ error: { code: "INVALID_OR_EXPIRED_TICKET" } });
    }
  });
  app.post("/ui/logout", async (req, res) => {
    await options.auth.logout(options.auth.token(req.headers.cookie));
    res.header(
      "Set-Cookie",
      "__Host-nora-session=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0",
    );
    return { ok: true };
  });
  async function upstream(
    method: string,
    pathname: string,
    body: unknown,
    key: string | undefined,
    res: { code: (n: number) => unknown },
  ) {
    const headers: Record<string, string> = {
      Authorization: "Bearer " + options.apiToken,
    };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (key) headers["Idempotency-Key"] = key;
    const response = await fetch(options.apiOrigin + pathname, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    });
    res.code(response.status);
    return response.json() as Promise<unknown>;
  }
  app.get("/ui/capabilities", (_req, res) =>
    upstream("GET", "/v1/capabilities", undefined, undefined, res),
  );
  app.get("/ui/missions", (req, res) => {
    const q = z
      .strictObject({ after: z.string().uuid().optional() })
      .parse(req.query);
    return upstream(
      "GET",
      "/v1/missions" + (q.after ? "?after=" + q.after : ""),
      undefined,
      undefined,
      res,
    );
  });
  app.get("/ui/missions/:id/events", (req, res) => {
    const id = z.object({ id: z.string().uuid() }).parse(req.params).id;
    return upstream(
      "GET",
      "/v1/missions/" + id + "/events",
      undefined,
      undefined,
      res,
    );
  });
  app.post("/ui/missions", (req, res) =>
    upstream(
      "POST",
      "/v1/missions",
      req.body,
      z.string().uuid().parse(req.headers["idempotency-key"]),
      res,
    ),
  );
  app.post("/ui/missions/:id/cancel", (req, res) => {
    const id = z.object({ id: z.string().uuid() }).parse(req.params).id;
    return upstream(
      "POST",
      "/v1/missions/" + id + "/cancel",
      undefined,
      undefined,
      res,
    );
  });
  return app;
}
