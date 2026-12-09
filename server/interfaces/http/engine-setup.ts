import { registerAttachmentBroker } from "./attachments.js";
import type { AttachmentStorage } from "../../contracts/attachments.js";
import {
  FileFailure,
  type WorkspaceFileReader,
} from "../../contracts/workspace-files.js";
import { registerNativeVoice } from "./native-voice.js";
import type { NativeVoice } from "../../contracts/native-voice.js";
import { registerSkillArchive } from "./skill-archive.js";
import type { SkillArchive } from "../../contracts/skill-archive.js";
import type { SkillPackages } from "../../contracts/skill-packages.js";
import type { ProjectWorkspaces } from "../../contracts/project-workspaces.js";
import { DomainError } from "../../contracts/mission.js";
import { registerSkills } from "./skills.js";
import type { NativeSkills } from "../../contracts/skills.js";
import Fastify from "fastify";
import { z } from "zod";
import {
  SetupFailure,
  type EngineSetup,
} from "../../contracts/engine-setup.js";
export function buildEngineSetup(
  engine: EngineSetup,
  skills?: NativeSkills,
  workspaces?: ProjectWorkspaces,
  packages?: SkillPackages,
  voice?: NativeVoice,
  files?: WorkspaceFileReader,
  attachments?: AttachmentStorage,
  archive?: SkillArchive,
) {
  const app = Fastify({ logger: false, bodyLimit: 16384 });
  app.addHook("onRequest", async (req, res) => {
    res.header("Cache-Control", "no-store");
    if (req.headers.origin)
      return res.code(403).send({ error: { code: "ORIGIN_DENIED" } });
  });
  app.setErrorHandler((e, _req, res) =>
    res
      .code(
        e instanceof z.ZodError
          ? 400
          : e instanceof SetupFailure && e.code === "BUSY_RUNS"
            ? 409
            : e instanceof SetupFailure && e.code === "LOGIN_REQUIRED"
              ? 401
              : 503,
      )
      .send({
        error: {
          code:
            e instanceof SetupFailure
              ? e.code
              : e instanceof z.ZodError
                ? "INVALID"
                : "UNAVAILABLE",
        },
      }),
  );
  if (archive) registerSkillArchive(app, archive);
  if (attachments) registerAttachmentBroker(app, attachments);
  if (files)
    app.post("/workspaces/files", async (req, res) => {
      const { workspace, path } = z
        .strictObject({
          workspace: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/),
          path: z.string().max(4096),
        })
        .parse(req.body);
      try {
        return await files.read(workspace, path);
      } catch (e) {
        if (!(e instanceof FileFailure)) throw e;
        return res
          .code(
            e.code === "FILE_BUSY"
              ? 429
              : e.code === "FILE_TOO_LARGE"
                ? 413
                : e.code === "FILE_NOT_FOUND"
                  ? 404
                  : e.code === "FILE_DENIED"
                    ? 403
                    : 503,
          )
          .send({ error: { code: e.code } });
      }
    });
  if (skills) registerSkills(app, skills, "/skills", packages);
  if (workspaces)
    app.post("/workspaces/project", { bodyLimit: 70000 }, async (req, res) => {
      const input = z
        .strictObject({
          id: z.string().uuid(),
          accountId: z.string().uuid(),
          name: z.string().trim().min(1).max(200),
          objective: z.string().max(16000),
        })
        .parse(req.body);
      try {
        return await workspaces.prepare(input);
      } catch (e) {
        if (e instanceof DomainError)
          return res
            .code(e.code === "INVALID" ? 400 : 409)
            .send({ error: { code: e.code } });
        throw e;
      }
    });
  if (voice) registerNativeVoice(app, voice, "/voice/native");
  app.get("/status", () => engine.status());
  app.get(
    "/telemetry",
    (req) =>
      engine.telemetry?.(
        z
          .strictObject({
            provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
          })
          .parse(req.query).provider,
      ) ?? { available: false, limits: [] },
  );
  app.get("/models", (req) => {
    const q = z
      .strictObject({
        provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
        fresh: z.literal("true").optional(),
      })
      .parse(req.query);
    return engine.models(q.provider, q.fresh === "true");
  });
  app.post("/login", async (req) => {
    z.strictObject({}).parse(req.body);
    return engine.login();
  });
  app.post("/cancel", async (req) => {
    z.strictObject({}).parse(req.body);
    return engine.cancel();
  });
  app.post("/key", (req) => {
    const b = z
      .strictObject({
        provider: z.enum(["openai-api", "openrouter"]),
        key: z.string().max(8192).optional(),
      })
      .parse(req.body);
    return engine.key(b.provider, b.key);
  });
  app.post("/save", (req) => {
    const b = z
      .strictObject({
        provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
        model: z.string().max(200),
        effort: z.string().nullable(),
        name: z.string().max(100),
        timezone: z.string().max(100),
      })
      .parse(req.body);
    return engine.save(b);
  });
  return app;
}
