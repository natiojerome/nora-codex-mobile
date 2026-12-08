import { Readable } from "node:stream";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import {
  AttachmentFailure,
  attachmentLimits,
  type AttachmentStorage,
} from "../../contracts/attachments.js";
import type { Attachments } from "../../application/attachments.js";
const id = z.uuid(),
  positive = z.number().int().nonnegative();
const commands = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("list") }),
  z.strictObject({
    action: z.literal("begin"),
    id,
    name: z.string().min(1).max(240),
    size: positive,
  }),
  z.strictObject({
    action: z.literal("chunk"),
    id,
    offset: positive,
    data: z.string().max(683000),
  }),
  z.strictObject({ action: z.literal("finish"), id }),
  z.strictObject({ action: z.literal("remove"), id }),
  z.strictObject({ action: z.literal("info"), id }),
  z.strictObject({ action: z.literal("read"), id, offset: positive }),
  z.strictObject({
    action: z.enum(["reserve", "release"]),
    ids: z.array(id).max(20),
    key: id,
  }),
  z.strictObject({
    action: z.literal("sent"),
    ids: z.array(id).max(20),
    key: id,
    missionId: id,
  }),
]);
export function attachmentError(e: unknown, res: FastifyReply) {
  if (!(e instanceof AttachmentFailure)) throw e;
  return res
    .code(
      e.code === "ATTACHMENT_LIMIT"
        ? 413
        : e.code === "ATTACHMENT_BUSY"
          ? 429
          : e.code === "ATTACHMENT_CONFLICT"
            ? 409
            : e.code === "ATTACHMENT_NOT_FOUND"
              ? 404
              : e.code === "ATTACHMENT_INVALID"
                ? 400
                : 503,
    )
    .send({ error: { code: e.code } });
}
export function registerAttachmentBroker(
  app: FastifyInstance,
  storage: AttachmentStorage,
) {
  app.post(
    "/workspaces/attachments",
    { bodyLimit: 750000 },
    async (req, res) => {
      const body = z
        .strictObject({
          workspace: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/),
          session: id,
          command: commands,
        })
        .parse(req.body);
      try {
        return await storage.run(body.workspace, body.session, body.command);
      } catch (e) {
        return attachmentError(e, res);
      }
    },
  );
}
export function registerAttachments(
  app: FastifyInstance,
  files: Attachments,
  profile: () => string | undefined,
) {
  const params = z.strictObject({ id });
  app.get("/ui/sessions/:id/attachments", async (req, res) => {
    try {
      const result = await files.run(params.parse(req.params).id, {
        action: "list",
      });
      return {
        items: result.items.map(({ reservedBy, ...r }) => ({
          ...r,
          reserved: !!reservedBy,
        })),
        limits: attachmentLimits,
      };
    } catch (e) {
      return attachmentError(e, res);
    }
  });
  app.post(
    "/ui/sessions/:id/attachments",
    { bodyLimit: 750000 },
    async (req, res) => {
      const c = commands.parse(req.body);
      if (!["begin", "chunk", "finish", "remove"].includes(c.action))
        return res.code(400).send({ error: { code: "ATTACHMENT_INVALID" } });
      try {
        const result = await files.run(params.parse(req.params).id, c);
        return {
          items: result.items.map(({ reservedBy, ...r }) => ({
            ...r,
            reserved: !!reservedBy,
          })),
        };
      } catch (e) {
        return attachmentError(e, res);
      }
    },
  );
  app.get("/ui/sessions/:id/attachments/:file", async (req, res) => {
    const p = z.strictObject({ id, file: id }).parse(req.params);
    try {
      const result = await files.run(p.id, { action: "info", id: p.file });
      return {
        items: result.items.map(({ reservedBy, ...r }) => ({
          ...r,
          reserved: !!reservedBy,
        })),
      };
    } catch (e) {
      return attachmentError(e, res);
    }
  });
  app.get("/ui/sessions/:id/attachments/:file/raw", async (req, res) => {
    const p = z.strictObject({ id, file: id }).parse(req.params),
      q = z
        .strictObject({ profile: id, inline: z.literal("true").optional() })
        .parse(req.query);
    if (q.profile !== profile())
      return res.code(403).send({ error: { code: "FILE_DENIED" } });
    try {
      const first = await files.run(p.id, {
          action: "read",
          id: p.file,
          offset: 0,
        }),
        r = first.items[0]!;
      const inline = q.inline && /^image\/(png|jpeg|webp|gif)$/.test(r.mime);
      res
        .type(r.mime)
        .header("Content-Length", r.size)
        .header("Vary", "Cookie")
        .header("Content-Security-Policy", "default-src 'none'; sandbox")
        .header(
          "Content-Disposition",
          `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(r.name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16))}`,
        );
      return res.send(
        Readable.from(
          (async function* () {
            let offset = 0,
              data = first.data;
            while (offset < r.size) {
              const bytes = Buffer.from(data ?? "", "base64");
              if (!bytes.length) throw Error("Incomplete attachment");
              yield bytes;
              offset += bytes.length;
              if (offset < r.size)
                data = (
                  await files.run(p.id, { action: "read", id: p.file, offset })
                ).data;
            }
          })(),
        ),
      );
    } catch (e) {
      return attachmentError(e, res);
    }
  });
}
