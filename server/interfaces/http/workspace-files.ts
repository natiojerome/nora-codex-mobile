import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { WorkspaceFiles } from "../../application/workspace-files.js";
import { FileFailure } from "../../contracts/workspace-files.js";
export function registerWorkspaceFiles(
  app: FastifyInstance,
  files: WorkspaceFiles,
  prefix = "/v1",
) {
  app.get(prefix + "/sessions/:id/files", async (req, res) => {
    const { id } = z.strictObject({ id: z.uuid() }).parse(req.params);
    const query = z
      .strictObject({ path: z.string().max(4096).default("") })
      .parse(req.query);
    res
      .header("Cache-Control", "no-store")
      .header("X-Content-Type-Options", "nosniff");
    try {
      return await files.read(id, query.path);
    } catch (e) {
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
  });
}
