import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import type { WorkspaceFiles } from "../../application/workspace-files.js";
import { FileFailure } from "../../contracts/workspace-files.js";
function failed(e: unknown, res: FastifyReply) {
  if (!(e instanceof FileFailure)) throw e;
  return res
    .code(
      e.code === "FILE_BUSY"
        ? 429
        : e.code === "FILE_DENIED"
          ? 403
          : e.code === "FILE_NOT_FOUND"
            ? 404
            : e.code === "FILE_TOO_LARGE"
              ? 413
              : 503,
    )
    .send({ error: { code: e.code } });
}
const params = z.strictObject({ id: z.uuid() });
export function registerWorkspaceFiles(
  app: FastifyInstance,
  files: WorkspaceFiles,
  prefix = "/v1",
  profile: () => string | undefined = () => undefined,
) {
  app.get(prefix + "/sessions/:id/files", async (req, res) => {
    const { id } = params.parse(req.params);
    const query = z
      .strictObject({ path: z.string().max(4096).default("") })
      .parse(req.query);
    res
      .header("Cache-Control", "no-store")
      .header("X-Content-Type-Options", "nosniff");
    try {
      return await files.read(id, query.path);
    } catch (e) {
      return failed(e, res);
    }
  });
  app.get(prefix + "/sessions/:id/files/raw", async (req, res) => {
    const { id } = params.parse(req.params);
    const query = z
      .strictObject({
        path: z.string().max(4096),
        profile: z.uuid(),
        download: z.literal("true").optional(),
      })
      .parse(req.query);
    res
      .header("Cache-Control", "no-store")
      .header("X-Content-Type-Options", "nosniff")
      .header("Vary", "Cookie");
    if (query.profile !== profile())
      return res.code(403).send({ error: { code: "FILE_DENIED" } });
    try {
      const file = await files.read(id, query.path);
      if (file.kind !== "file")
        return res.code(400).send({ error: { code: "FILE_DENIED" } });
      if (
        !query.download &&
        !/^image\/(png|jpeg|webp|gif|avif)$/.test(file.mime)
      )
        return res
          .code(415)
          .send({ error: { code: "FILE_PREVIEW_UNSUPPORTED" } });
      const name = encodeURIComponent(file.name).replace(
        /['()*]/g,
        (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
      );
      return res
        .type(file.mime)
        .header(
          "Content-Disposition",
          `${query.download ? "attachment" : "inline"}; filename*=UTF-8''${name}`,
        )
        .send(Buffer.from(file.base64, "base64"));
    } catch (e) {
      return failed(e, res);
    }
  });
}
