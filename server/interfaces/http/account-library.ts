import { z } from "zod";
import type { FastifyInstance } from "fastify";
import type { AccountLibrary } from "../../application/library.js";
import { LibraryFailure } from "../../contracts/library.js";
export function registerAccountLibrary(
  app: FastifyInstance,
  library: () => AccountLibrary,
) {
  const run = async (
    work: () => Promise<unknown>,
    res: import("fastify").FastifyReply,
  ) => {
    try {
      return await work();
    } catch (e) {
      if (!(e instanceof LibraryFailure)) throw e;
      return res
        .code(
          e.code === "CONFLICT" || e.code === "BUSY"
            ? 409
            : e.code === "INVALID"
              ? 400
              : e.code === "NOT_FOUND"
                ? 404
                : e.code === "CONNECTION_REQUIRED"
                  ? 412
                  : 503,
        )
        .send({ error: { code: "LIBRARY_" + e.code } });
    }
  };
  app.get("/ui/library/status", (_req, res) =>
    run(() => library().status(), res),
  );
  app.get("/ui/library/snapshots", (req, res) =>
    run(
      () =>
        library().list(
          z
            .strictObject({ cursor: z.string().max(256).optional() })
            .parse(req.query).cursor,
        ),
      res,
    ),
  );
  app.post("/ui/library/sync", (req, res) =>
    run(async () => {
      z.strictObject({}).parse(req.body);
      await library().sync();
      return library().status();
    }, res),
  );
  app.post("/ui/library/preview", (req, res) =>
    run(
      () =>
        library().preview(z.strictObject({ id: z.uuid() }).parse(req.body).id),
      res,
    ),
  );
  app.post("/ui/library/restore", (req, res) =>
    run(
      () =>
        library().startRestore(
          z
            .strictObject({
              id: z.uuid(),
              previewId: z.uuid(),
              selected: z.array(z.uuid()).min(1).max(256),
              replacements: z.array(z.uuid()).max(256),
            })
            .parse(req.body),
        ),
      res,
    ),
  );
  app.post("/ui/library/discard", (req, res) =>
    run(async () => {
      z.strictObject({}).parse(req.body);
      await library().discard();
      return library().status();
    }, res),
  );
  app.get("/ui/library/jobs/:id", (req, res) =>
    run(
      () => library().job(z.object({ id: z.uuid() }).parse(req.params).id),
      res,
    ),
  );
  app.get("/ui/library/snapshots/:id", (req, res) =>
    run(
      () => library().manifest(z.object({ id: z.uuid() }).parse(req.params).id),
      res,
    ),
  );
  app.get("/ui/library/snapshots/:id/blobs/:digest", (req, res) =>
    run(() => {
      const p = z
        .object({ id: z.uuid(), digest: z.string().regex(/^[a-f0-9]{64}$/) })
        .parse(req.params);
      return library().blob(p.id, p.digest);
    }, res),
  );
}
