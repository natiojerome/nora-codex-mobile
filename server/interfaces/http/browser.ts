import { lookupSchema } from "./overview.js";
import { registerPrivateValues } from "./private-values.js";
import { PrivateFailure } from "../../contracts/private-values.js";
import { registerAccountLibrary } from "./account-library.js";
import { registerAttachments, attachmentError } from "./attachments.js";
import { AttachmentFailure } from "../../contracts/attachments.js";
import { registerWorkspaceFiles } from "./workspace-files.js";
import { isRequiredMcpService } from "../../contracts/mcp-services.js";
import { dataMethods } from "../../contracts/remote-data.js";
import { registerMcpConnections } from "./mcp-connections.js";
import { createHash, timingSafeEqual } from "node:crypto";
import { noraTools } from "../../contracts/nora-tools.js";
import { registerResumeConversations } from "./resume-conversations.js";
import { ImportFailure } from "../../contracts/conversation-import.js";
import { executionPolicySchema } from "./execution-policy.js";
import { registerNativeVoice } from "./native-voice.js";
import type { NativeVoice } from "../../contracts/native-voice.js";
import type { SkillPackages } from "../../contracts/skill-packages.js";
import { projectConversation } from "./project-conversations.js";
import {
  WorkspaceFailure,
  type ProjectWorkspaces,
} from "../../contracts/project-workspaces.js";
import { DataFailure } from "../../contracts/remote-data.js";
import { registerSkills } from "./skills.js";
import type { NativeSkills } from "../../contracts/skills.js";
import { VoiceFailure } from "../../contracts/voice.js";
import { registerRemoteData } from "./remote-data.js";
import type { RemoteData } from "../../contracts/remote-data.js";
import Fastify from "fastify";
import {
  SetupFailure,
  type EngineSetup,
} from "../../contracts/engine-setup.js";
import { randomBytes } from "node:crypto";
import type { AccountAccess } from "../../contracts/account.js";
import { z } from "zod";
import { BrowserAuth } from "./browser-auth.js";
export function buildBrowser(options: {
  privateValues?: () => import("../../application/private-values.js").PrivateValues;
  library?: () => import("../../application/library.js").AccountLibrary;
  attachments?: import("../../application/attachments.js").Attachments;
  workspaceFiles?: import("../../application/workspace-files.js").WorkspaceFiles;
  localMcps?: () => Promise<
    import("../../contracts/local-mcp.js").LocalMcpCatalog
  >;
  mcpConnections?: () => import("../../contracts/mcp-connections.js").McpConnections;
  pushPublicKey?: string;
  origin: string;
  auth: BrowserAuth;
  apiToken: string;
  apiOrigin: string;
  bodyBytes?: number;
  accounts?: AccountAccess;
  legacyBrowserOwnerId?: string;
  profiles?: import("../../contracts/account-profiles.js").AccountProfiles;
  nativeVoice?: NativeVoice;
  voice?: import("../../contracts/voice.js").VoiceTranscriber;
  mcpPolicy?: import("../../contracts/mcp-policy.js").McpPolicy;
  engineSetup?: EngineSetup;
  skills?: NativeSkills;
  skillPackages?: SkillPackages;
  projectWorkspaces?: ProjectWorkspaces;
  remoteData?: RemoteData;
  connectHistory?: (
    password: string,
    replace?: boolean,
  ) => Promise<{ status: string }>;
}) {
  const app = Fastify({
    logger: false,
    bodyLimit: options.bodyBytes ?? 1048576,
  });
  const revokeSession = async (token: string | undefined) => {
    const binding = await options.auth.binding(token);
    await options.auth.logout(token);
    if (binding && options.pushPublicKey)
      await fetch(options.apiOrigin + "/v1/push/browser", {
        method: "DELETE",
        headers: {
          Authorization: "Bearer " + options.apiToken,
          "X-Nora-Profile": binding.owner,
          "X-Nora-Browser-Binding": binding.hash,
        },
        redirect: "error",
        signal: AbortSignal.timeout(1500),
      }).catch(() => {});
  };
  const workerRequest = (req: import("fastify").FastifyRequest) => {
    if (
      !options.mcpConnections ||
      req.method !== "POST" ||
      ![
        "/internal/mcp/private/request",
        "/internal/mcp/private/status",
        "/internal/mcp/catalog",
        "/internal/mcp/call",
        "/internal/mcp/data/status",
        "/internal/mcp/data/call",
      ].includes(req.url) ||
      req.headers.origin ||
      req.headers.cookie ||
      !["127.0.0.1", "::1"].includes(req.ip) ||
      !z.uuid().safeParse(req.headers["x-nora-profile"]).success
    )
      return false;
    return timingSafeEqual(
      createHash("sha256")
        .update(req.headers.authorization ?? "")
        .digest(),
      createHash("sha256")
        .update("Bearer " + options.apiToken)
        .digest(),
    );
  };
  const accounts = options.accounts;
  if (options.profiles)
    app.addHook("onRequest", (req, res, done) => {
      void (
        workerRequest(req)
          ? Promise.resolve(String(req.headers["x-nora-profile"]))
          : options.auth.account(options.auth.token(req.headers.cookie))
      )
        .then((id) => options.profiles!.run(id, done))
        .catch(() => {
          res.code(401).send({ error: { code: "UNAUTHENTICATED" } });
        });
    });
  const loginBrowser = (cookie?: string) =>
    /(?:^|;\s*)__Host-nora-login=([a-f0-9]{64})(?:;|$)/.exec(cookie ?? "")?.[1];
  const authenticated = async (cookie?: string) => {
    const token = options.auth.token(cookie);
    if (!(await options.auth.valid(token))) return false;
    if (!accounts) return true;
    const owner = accounts.state().account;
    return !!owner && (await options.auth.account(token)) === owner.id;
  };
  app.addHook("onRequest", async (req, res) => {
    res
      .header("Cache-Control", "no-store")
      .header("X-Content-Type-Options", "nosniff");
    if (req.url.startsWith("/internal/")) {
      if (workerRequest(req)) return;
      return res.code(403).send({ error: { code: "INTERNAL_DENIED" } });
    }
    if (
      options.mcpConnections &&
      req.method === "GET" &&
      req.url.split("?")[0] === "/ui/mcp/oauth/callback"
    )
      return;
    if (req.headers.origin && req.headers.origin !== options.origin)
      return res.code(403).send({ error: { code: "ORIGIN_DENIED" } });
    if (req.method !== "GET" && req.headers.origin !== options.origin)
      return res.code(403).send({ error: { code: "ORIGIN_REQUIRED" } });
    if (
      req.url === "/ui/account/start" ||
      req.url === "/ui/account/connect" ||
      req.url === "/ui/account/cancel" ||
      req.url === "/ui/account/poll" ||
      req.url === "/ui/logout"
    )
      return;
    if (
      req.url === "/ui/session" &&
      (req.method === "GET" || req.method === "POST")
    )
      return;
    if (!(await authenticated(req.headers.cookie)))
      return res.code(401).send({ error: { code: "UNAUTHENTICATED" } });
    const intended = req.headers["x-nora-account"];
    if (
      (options.profiles && req.method !== "GET" && !intended) ||
      (intended && intended !== accounts?.state().account?.id)
    )
      return res.code(409).send({ error: { code: "PROFILE_CHANGED" } });
  });
  app.setErrorHandler((error, _req, res) =>
    res
      .code(
        error instanceof PrivateFailure
          ? {
              INVALID: 400,
              NOT_FOUND: 404,
              EXPIRED: 410,
              CONFLICT: 409,
              REAUTH_REQUIRED: 428,
              AUTH_FAILED: 403,
              CONNECTION_REQUIRED: 412,
              DENIED: 403,
              UNAVAILABLE: 503,
            }[error.code]
          : error instanceof ImportFailure
            ? 409
            : error instanceof WorkspaceFailure
              ? error.code === "WORKSPACE_CONFLICT"
                ? 409
                : 503
              : error instanceof DataFailure
                ? error.code === "DATA_NOT_FOUND"
                  ? 404
                  : error.code === "DATA_CONFLICT"
                    ? 409
                    : error.code === "DATA_CONNECTION_REQUIRED" ||
                        error.code === "DATA_AUTH_REQUIRED"
                      ? 412
                      : 503
                : error instanceof z.ZodError
                  ? 400
                  : error instanceof SetupFailure && error.code === "BUSY_RUNS"
                    ? 409
                    : error instanceof SetupFailure &&
                        error.code === "LOGIN_REQUIRED"
                      ? 401
                      : 503,
      )
      .send({
        error: {
          code:
            error instanceof PrivateFailure
              ? error.code
              : error instanceof ImportFailure
                ? error.code
                : error instanceof WorkspaceFailure
                  ? error.code
                  : error instanceof DataFailure
                    ? error.code
                    : error instanceof SetupFailure
                      ? error.code
                      : error instanceof z.ZodError
                        ? "INVALID"
                        : "UNAVAILABLE",
        },
      }),
  );
  if (options.library) registerAccountLibrary(app, options.library);
  if (options.remoteData)
    void registerRemoteData(app, options.remoteData, options.connectHistory);
  if (options.mcpConnections && options.remoteData) {
    app.post("/internal/mcp/data/status", { bodyLimit: 1024 }, (req) => {
      z.strictObject({}).parse(req.body);
      return options.remoteData!.status();
    });
    app.post("/internal/mcp/data/call", { bodyLimit: 131072 }, (req) => {
      const body = z
        .strictObject({
          method: z.string(),
          arguments: z.record(z.string(), z.unknown()),
        })
        .parse(req.body);
      if (
        !dataMethods.has(
          body.method as import("../../contracts/remote-data.js").DataMethod,
        )
      )
        throw new DataFailure("DATA_INVALID");
      return options.remoteData!.call(
        body.method as import("../../contracts/remote-data.js").DataMethod,
        body.arguments,
      );
    });
  }

  const setup = options.engineSetup;
  if (setup) {
    app.get("/ui/engine", () => setup.status());
    app.get(
      "/ui/telemetry",
      (req) =>
        setup.telemetry?.(
          z
            .strictObject({
              provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
            })
            .parse(req.query).provider,
        ) ?? { available: false, limits: [] },
    );
    app.get("/ui/engine/models", (req) =>
      setup.models(
        z
          .strictObject({
            provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
          })
          .parse(req.query).provider,
      ),
    );
    app.post("/ui/engine/login", (req) => {
      z.strictObject({}).parse(req.body);
      return setup.login();
    });
    app.post("/ui/engine/cancel", (req) => {
      z.strictObject({}).parse(req.body);
      return setup.cancel();
    });
    app.post("/ui/engine/key", { bodyLimit: 16384 }, (req) => {
      const b = z
        .strictObject({
          provider: z.enum(["openai-api", "openrouter"]),
          key: z.string().max(8192).optional(),
        })
        .parse(req.body);
      return setup.key(b.provider, b.key);
    });
    app.post("/ui/engine/save", (req) => {
      const b = z
        .strictObject({
          provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
          model: z.string().max(200),
          effort: z.string().nullable(),
          name: z.string().max(100),
          timezone: z.string().max(100),
        })
        .parse(req.body);
      return setup.save(b);
    });
  }
  app.get("/ui/session", async (req) => {
    const connected = await authenticated(req.headers.cookie);
    const account = accounts?.state();
    return {
      authenticated: connected,
      ...(account
        ? {
            accountRequired: true,
            configured: account.configured,
            server: account.server,
            bootstrapReady:
              !account.configured &&
              (await options.auth.valid(
                options.auth.token(req.headers.cookie),
              )),
            ...(connected
              ? {
                  account: account.account,
                  services: account.services,
                  legacyAccountId: options.profiles?.legacyAccount(),
                  legacyBrowserOwnerId:
                    account.account?.id === options.legacyBrowserOwnerId
                      ? options.legacyBrowserOwnerId
                      : undefined,
                  profileManagement: !!options.profiles,
                  persistentAttachments: !!options.attachments,
                  ...(options.mcpConnections ? { mcpConnections: true } : {}),
                  profilePreferences: !!options.profiles,
                }
              : {}),
          }
        : {}),
    };
  });
  if (accounts) {
    app.post("/ui/account/connect", { bodyLimit: 8192 }, async (req, res) => {
      const input = z
        .strictObject({
          intent: z.enum(["login", "register"]),
          email: z.string().trim().email().max(254),
          password: z.string().min(1).max(1024),
          name: z.string().trim().max(120).optional(),
          consent: z.literal(true),
        })
        .parse(req.body);
      const status = accounts.state();
      if (
        !status.configured &&
        !(await options.auth.valid(options.auth.token(req.headers.cookie)))
      )
        return res
          .code(403)
          .send({ error: { code: "INSTALLATION_LINK_REQUIRED" } });
      if (status.configured && input.intent === "register")
        return res
          .code(409)
          .send({ error: { code: "INSTALLATION_ALREADY_BOUND" } });
      const result = await accounts.connect({
        intent: input.intent,
        email: input.email,
        password: input.password,
        ...(input.name === undefined ? {} : { name: input.name }),
      });
      if (result.status === "connected") {
        if (options.profiles?.legacyAccount() === result.account.id)
          await upstream(
            "POST",
            "/v1/profiles/legacy",
            { accountId: result.account.id },
            undefined,
            { code: () => {} },
          );
        const session = await options.auth.issue(
          result.account.id,
          await options.auth.profiles(options.auth.token(req.headers.cookie)),
        );
        await revokeSession(options.auth.token(req.headers.cookie));
        res.header("Set-Cookie", options.auth.cookie(session));
      }
      return result;
    });

    app.post("/ui/account/cancel", async (req, res) => {
      z.strictObject({}).parse(req.body);
      const browser = loginBrowser(req.headers.cookie);
      if (browser) accounts.cancel(browser);
      res.header(
        "Set-Cookie",
        "__Host-nora-login=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0",
      );
      return { ok: true };
    });
    app.post("/ui/account/start", async (req, res) => {
      const { intent } = z
        .strictObject({ intent: z.enum(["login", "register"]) })
        .parse(req.body);
      const status = accounts.state();
      if (
        !status.configured &&
        !(await options.auth.valid(options.auth.token(req.headers.cookie)))
      )
        return res
          .code(403)
          .send({ error: { code: "INSTALLATION_LINK_REQUIRED" } });
      if (status.configured && intent === "register")
        return res
          .code(409)
          .send({ error: { code: "INSTALLATION_ALREADY_BOUND" } });
      const browser = randomBytes(32).toString("hex");
      const flow = await accounts.start(intent, browser);
      res.header(
        "Set-Cookie",
        `__Host-nora-login=${browser}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=600`,
      );
      return flow;
    });
    app.post("/ui/account/poll", async (req, res) => {
      const { flowId } = z
        .strictObject({ flowId: z.string().regex(/^[a-f0-9]{64}$/) })
        .parse(req.body);
      const browser = loginBrowser(req.headers.cookie);
      if (!browser)
        return res
          .code(401)
          .send({ error: { code: "LOGIN_BROWSER_REQUIRED" } });
      // Before first binding, the operator cookie must still be valid.
      if (
        !accounts.state().configured &&
        !(await options.auth.valid(options.auth.token(req.headers.cookie)))
      )
        return res
          .code(403)
          .send({ error: { code: "INSTALLATION_LINK_REQUIRED" } });
      const result = await accounts.poll(flowId, browser);
      if (result.status === "connected") {
        const previous = options.auth.token(req.headers.cookie);
        const session = await options.auth.issue(
          result.account.id,
          await options.auth.profiles(options.auth.token(req.headers.cookie)),
        );
        await revokeSession(previous);
        if ((await accounts.poll(flowId, browser)).status !== "connected") {
          await revokeSession(session);
          return { status: "expired" };
        }
        res.header("Set-Cookie", options.auth.cookie(session));
      }
      return result;
    });
  }
  if (options.profiles) {
    const profiles = options.profiles;
    app.get("/ui/profiles", async (req) => {
      const list = await profiles.list(),
        known = await options.auth.profiles(
          options.auth.token(req.headers.cookie),
        );
      return { ...list, items: list.items.filter((p) => known.includes(p.id)) };
    });
    app.post("/ui/profiles/connect", { bodyLimit: 8192 }, async (req, res) => {
      const body = z
        .strictObject({
          email: z.string().trim().email().max(254),
          password: z.string().min(1).max(1024),
          consent: z.literal(true),
        })
        .parse(req.body);
      const result = await profiles.change(
        body.email,
        body.password,
        async (activate) => activate(),
      );
      if (result.status === "connected" && result.account) {
        const session = await options.auth.issue(
          result.account.id,
          await options.auth.profiles(options.auth.token(req.headers.cookie)),
        );
        await revokeSession(options.auth.token(req.headers.cookie));
        res.header("Set-Cookie", options.auth.cookie(session));
      }
      return result;
    });
    const service = z.enum([
      "projects",
      "memory",
      "conversations",
      "vault",
      "library",
      "wallets",
    ]);
    app.post("/ui/data/:service/disconnect", async (req, res) => {
      const name = z.object({ service }).parse(req.params).service;
      z.strictObject({ confirm: z.literal(true) }).parse(req.body);
      if (isRequiredMcpService(name))
        return res.code(409).send({ error: { code: "MCP_REQUIRED" } });
      return profiles.disconnectService(name);
    });
    app.post(
      "/ui/data/:service/reconnect",
      { bodyLimit: 4096 },
      async (req) => {
        const name = z.object({ service }).parse(req.params).service;
        const body = z
          .strictObject({
            password: z.string().min(1).max(1024),
            consent: z.literal(true),
          })
          .parse(req.body);
        return profiles.reconnectService(name, body.password);
      },
    );
  }
  app.post("/ui/session", async (req, res) => {
    const { ticket } = z
      .strictObject({ ticket: z.string().regex(/^[a-f0-9]{64}$/) })
      .parse(req.body);
    try {
      const session = await options.auth.claim(ticket);
      res.header("Set-Cookie", options.auth.cookie(session));
      return {
        authenticated: !accounts,
        ...(accounts ? { accountRequired: true } : {}),
      };
    } catch {
      return res
        .code(401)
        .send({ error: { code: "INVALID_OR_EXPIRED_TICKET" } });
    }
  });
  app.post("/ui/logout", async (req, res) => {
    const browser = loginBrowser(req.headers.cookie);
    if (browser) accounts?.cancel(browser);
    await revokeSession(options.auth.token(req.headers.cookie));
    res.header("Set-Cookie", [
      "__Host-nora-session=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0",
      "__Host-nora-login=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0",
    ]);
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
      ...(options.profiles && accounts?.state().account
        ? { "X-Nora-Profile": accounts.state().account!.id }
        : {}),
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
  if (options.privateValues)
    registerPrivateValues(app, {
      current: options.privateValues,
      binding: async (cookie) => {
        const b = await options.auth.binding(options.auth.token(cookie));
        if (!b) throw new PrivateFailure("DENIED");
        return b.hash;
      },
      verify: (password) =>
        accounts?.verifyPassword?.(password) ?? Promise.resolve(false),
      connect: (password) => {
        if (!accounts?.privateVaultConnection)
          throw new PrivateFailure("UNAVAILABLE");
        return accounts.privateVaultConnection(password);
      },
      validate: async (sessionId, projectId) => {
        if (!sessionId) {
          if (projectId) throw new PrivateFailure("INVALID");
          return null;
        }
        let status = 200;
        const s = (await upstream(
          "GET",
          "/v1/sessions/" + sessionId,
          undefined,
          undefined,
          {
            code: (n) => {
              status = n;
            },
          },
        )) as {
          id?: string;
          projectId?: string | null;
          project?: { id: string } | null;
        };
        if (status !== 200 || s.id !== sessionId)
          throw new PrivateFailure("NOT_FOUND");
        const actual = s.projectId ?? s.project?.id ?? null;
        if (projectId && projectId !== actual)
          throw new PrivateFailure("DENIED");
        return actual;
      },
    });
  const resumeGuard =
    options.profiles && options.remoteData
      ? registerResumeConversations(app, {
          data: options.remoteData,
          owner: () => accounts!.state().account!.id,
          ...(options.engineSetup ? { setup: options.engineSetup } : {}),
          ...(options.projectWorkspaces
            ? { workspaces: options.projectWorkspaces }
            : {}),
          personal: async () => {
            if ((await options.profiles!.personalWorkspace()) === "demo")
              return "demo";
            if (!options.projectWorkspaces)
              throw new DataFailure("DATA_UNAVAILABLE");
            const id = accounts!.state().account!.id;
            return (
              await options.projectWorkspaces.prepare({
                id,
                accountId: id,
                name: "Espace personnel",
                objective: "Espace personnel du profil Nora.",
              })
            ).workspace;
          },
          api: async (method, path, body) => {
            let status = 200;
            const value = (await upstream(method, path, body, undefined, {
              code: (n) => {
                status = n;
              },
            })) as { error?: { code?: string } };
            if (status >= 400) {
              if (value?.error?.code === "IMPORT_TRASH")
                throw new ImportFailure("IMPORT_TRASH");
              throw new DataFailure(
                status === 409 ? "DATA_CONFLICT" : "DATA_UNAVAILABLE",
              );
            }
            return value;
          },
        })
      : null;
  app.get("/ui/mcp/local", async (_req, res) => {
    try {
      if (!options.localMcps) throw Error("Local catalogue unavailable");
      return await options.localMcps();
    } catch {
      return res.code(503).send({ error: { code: "LOCAL_MCP_UNAVAILABLE" } });
    }
  });
  if (options.mcpConnections)
    registerMcpConnections(app, options.mcpConnections, async (ids) => {
      if (!options.remoteData) throw Error("Projects unavailable");
      for (let i = 0; i < ids.length; i += 4)
        await Promise.all(
          ids
            .slice(i, i + 4)
            .map((id) =>
              options.remoteData!.call("projects_overview", { id, limit: 1 }),
            ),
        );
    });
  if (options.skills)
    registerSkills(app, options.skills, "/ui/skills", options.skillPackages);
  app.get("/ui/tools", () => ({
    items: options.mcpConnections
      ? noraTools.filter((t) => t.origin === "local")
      : noraTools,
    scope: "interactive",
    nativeToolsEnumerated: false,
  }));
  if (options.mcpPolicy) {
    app.get("/ui/mcp/policy", () => options.mcpPolicy!.status());
    app.post("/ui/mcp/policy", (req) => {
      const policy = z
        .strictObject({
          projectTools: z.boolean().optional(),
          memoryTools: z.boolean().optional(),
        })
        .refine(
          (v) => v.projectTools !== undefined || v.memoryTools !== undefined,
        )
        .parse(req.body);
      return options.mcpPolicy!.save(policy.projectTools, policy.memoryTools);
    });
  }
  if (options.nativeVoice)
    registerNativeVoice(app, options.nativeVoice, "/ui/voice/native");
  if (options.voice) {
    app.get("/ui/voice/status", () => options.voice!.status());
    app.post(
      "/ui/voice/transcribe",
      { bodyLimit: 750000 },
      async (req, res) => {
        try {
          const body = z
            .strictObject({
              audio: z.string().max(700000),
              mime: z.enum([
                "audio/webm",
                "audio/ogg",
                "audio/mp4",
                "audio/wav",
              ]),
            })
            .parse(req.body);
          return await options.voice!.transcribe(body.audio, body.mime);
        } catch (e) {
          if (e instanceof VoiceFailure)
            return res
              .code(
                e.code === "VOICE_BUSY"
                  ? 429
                  : e.code === "VOICE_INVALID"
                    ? 400
                    : 503,
              )
              .send({ error: { code: e.code } });
          throw e;
        }
      },
    );
  }
  const sharedOwner = () => {
    const owner = accounts?.state().account?.id;
    if (!owner) throw new DataFailure("DATA_AUTH_REQUIRED");
    return owner;
  };
  const sharedView = (result: unknown) =>
    result && typeof result === "object"
      ? {
          ...result,
          authorized:
            accounts?.state().services?.includes("conversations") ?? false,
        }
      : result;
  app.get("/ui/conversations/sync", (req, res) => {
    z.strictObject({}).parse(req.query);
    return upstream(
      "GET",
      "/v1/conversations/sync?accountId=" + sharedOwner(),
      undefined,
      undefined,
      res,
    );
  });
  app.get("/ui/sessions/:id/shared", async (req, res) => {
    const id = z.object({ id: z.uuid() }).parse(req.params).id;
    z.strictObject({}).parse(req.query);
    const result = await upstream(
      "GET",
      "/v1/sessions/" + id + "/shared?accountId=" + sharedOwner(),
      undefined,
      undefined,
      res,
    );
    return sharedView(result);
  });
  app.post("/ui/sessions/:id/shared", async (req, res) => {
    const id = z.object({ id: z.uuid() }).parse(req.params).id;
    const body = z
      .strictObject({ enabled: z.boolean(), consent: z.boolean() })
      .refine((v) => !v.enabled || v.consent)
      .parse(req.body);
    const owner = sharedOwner();
    if (body.enabled && !accounts?.state().services?.includes("conversations"))
      throw new DataFailure("DATA_CONNECTION_REQUIRED");
    return sharedView(
      await upstream(
        "POST",
        "/v1/sessions/" + id + "/shared",
        { ...body, accountId: owner },
        undefined,
        res,
      ),
    );
  });
  if (options.profiles) {
    app.get("/ui/preferences", (_req, res) =>
      upstream("GET", "/v1/preferences", undefined, undefined, res),
    );
    app.get("/ui/preferences/operations/:id", (req, res) =>
      upstream(
        "GET",
        "/v1/preferences/operations/" +
          z.object({ id: z.uuid() }).parse(req.params).id,
        undefined,
        undefined,
        res,
      ),
    );
    app.post("/ui/preferences/operations", { bodyLimit: 8388608 }, (req, res) =>
      upstream("POST", "/v1/preferences/operations", req.body, undefined, res),
    );
  }
  app.get("/ui/personas", (req, res) => {
    const query = z
      .strictObject({ sessionId: z.string().uuid().optional() })
      .parse(req.query);
    return upstream(
      "GET",
      "/v1/personas" + (query.sessionId ? "?sessionId=" + query.sessionId : ""),
      undefined,
      undefined,
      res,
    );
  });
  app.post("/ui/personas", { bodyLimit: 80000 }, (req, res) =>
    upstream("POST", "/v1/personas", req.body, undefined, res),
  );
  app.get("/ui/capabilities", async (_req, res) => {
    const capabilities = await upstream(
      "GET",
      "/v1/capabilities",
      undefined,
      undefined,
      res,
    );
    if (!capabilities || typeof capabilities !== "object") return capabilities;
    return {
      ...capabilities,
      voice: options.nativeVoice
        ? (await options.nativeVoice.status()).available
        : options.voice
          ? (await options.voice.status()).available
          : false,
      remoteDataConnections: !!options.remoteData,
    };
  });
  app.get("/ui/receipt", (req, res) =>
    upstream(
      "GET",
      "/v1/receipt",
      undefined,
      z.uuid().parse(req.headers["idempotency-key"]),
      res,
    ),
  );
  app.get("/ui/revision/:id", (req, res) =>
    upstream(
      "GET",
      "/v1/revision/" + z.object({ id: z.uuid() }).parse(req.params).id,
      undefined,
      undefined,
      res,
    ),
  );
  app.get("/ui/diagnostic", (_req, res) =>
    upstream("GET", "/v1/diagnostic", undefined, undefined, res),
  );
  app.post("/ui/lookup", (req, res) =>
    upstream(
      "POST",
      "/v1/lookup",
      lookupSchema.parse(req.body),
      undefined,
      res,
    ),
  );
  app.get("/ui/missions", (req, res) => {
    const q = z
      .strictObject({
        after: z.string().uuid().optional(),
        sessionId: z.string().uuid().optional(),
      })
      .parse(req.query);
    return upstream(
      "GET",
      "/v1/missions?" +
        new URLSearchParams(
          Object.entries(q).filter(
            (entry): entry is [string, string] => entry[1] !== undefined,
          ),
        ).toString(),
      undefined,
      undefined,
      res,
    );
  });
  app.delete("/ui/sessions/:id", (req, res) => {
    z.strictObject({}).parse(req.body ?? {});
    const id = z.object({ id: z.uuid() }).parse(req.params).id;
    return upstream(
      "DELETE",
      "/v1/sessions/" + id,
      { accountId: sharedOwner() },
      undefined,
      res,
    );
  });
  app.post("/ui/sessions/:id/restore", (req, res) => {
    z.strictObject({}).parse(req.body ?? {});
    const id = z.object({ id: z.uuid() }).parse(req.params).id;
    return upstream(
      "POST",
      "/v1/sessions/" + id + "/restore",
      { accountId: sharedOwner() },
      undefined,
      res,
    );
  });
  app.put("/ui/sessions/:id", async (req, res) => {
    const id = z.object({ id: z.string().uuid() }).parse(req.params).id;
    const input = z
      .union([
        z.strictObject({ workspace: z.literal("demo") }),
        z.strictObject({ projectId: z.string().uuid() }),
      ])
      .parse(req.body);
    let body: {
      workspace: string;
      project?: import("../../contracts/project-workspaces.js").ProjectContext;
    } =
      "projectId" in input
        ? await projectConversation(
            input.projectId,
            accounts?.state().account?.id,
            options.remoteData,
            options.projectWorkspaces,
          )
        : input;
    if (
      "workspace" in input &&
      options.profiles &&
      (await options.profiles.personalWorkspace()) !== "demo"
    ) {
      const account = accounts!.state().account!;
      if (!options.projectWorkspaces) throw new DataFailure("DATA_UNAVAILABLE");
      body = await options.projectWorkspaces.prepare({
        id: account.id,
        accountId: account.id,
        name: "Espace personnel",
        objective: "Espace personnel isolé de ce profil Nora.",
      });
    }
    const profile = setup ? (await setup.status()).profile : null;
    return upstream(
      "PUT",
      "/v1/sessions/" + id,
      {
        ...body,
        ...(profile
          ? {
              engine: {
                provider: profile.provider,
                model: profile.model,
                effort: profile.effort,
              },
            }
          : {}),
      },
      undefined,
      res,
    );
  });
  if (options.attachments)
    registerAttachments(
      app,
      options.attachments,
      () => accounts?.state().account?.id,
    );
  if (options.workspaceFiles)
    registerWorkspaceFiles(
      app,
      options.workspaceFiles,
      "/ui",
      () => accounts?.state().account?.id,
    );
  app.get("/ui/sessions/:id", (req, res) =>
    upstream(
      "GET",
      "/v1/sessions/" +
        z.object({ id: z.string().uuid() }).parse(req.params).id,
      undefined,
      undefined,
      res,
    ),
  );
  app.post("/ui/sessions/:id/project", async (req, res) => {
    const id = z.object({ id: z.string().uuid() }).parse(req.params).id;
    const { projectId } = z
      .strictObject({ projectId: z.string().uuid() })
      .parse(req.body);
    const binding = await projectConversation(
      projectId,
      accounts?.state().account?.id,
      options.remoteData,
      options.projectWorkspaces,
    );
    return upstream("PATCH", "/v1/sessions/" + id, { binding }, undefined, res);
  });
  app.patch("/ui/sessions/:id", async (req, res) => {
    const id = z.object({ id: z.string().uuid() }).parse(req.params).id;
    const body = z
      .strictObject({
        policy: executionPolicySchema.nullable().optional(),
        title: z.string().trim().min(1).max(120).optional(),
        engine: z
          .strictObject({
            provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
            model: z.string().max(200),
            effort: z.string().max(30).nullable(),
          })
          .optional(),
      })
      .refine((v) => Object.keys(v).length > 0)
      .parse(req.body);
    if (body.engine && setup) {
      const models = await setup.models(body.engine.provider);
      const model = models.find((m) => m.id === body.engine!.model);
      if (
        !model ||
        (body.engine.effort !== null &&
          !model.efforts.includes(body.engine.effort))
      )
        return res.code(400).send({ error: { code: "MODEL_NOT_AVAILABLE" } });
    }
    return upstream("PATCH", "/v1/sessions/" + id, body, undefined, res);
  });
  app.get("/ui/execution", (_req, res) =>
    upstream("GET", "/v1/execution", undefined, undefined, res),
  );
  app.patch("/ui/execution", (req, res) => {
    const body = z
      .strictObject({ defaultPolicy: executionPolicySchema })
      .parse(req.body);
    return upstream("PATCH", "/v1/execution", body, undefined, res);
  });
  app.get("/ui/push/key", () => ({
    available: !!options.pushPublicKey,
    publicKey: options.pushPublicKey ?? null,
  }));
  app.get("/ui/notifications", (req, res) => {
    const q = z
      .strictObject({
        unread: z.literal("true").optional(),
        before: z
          .string()
          .regex(/^[0-9]{1,18}$/)
          .optional(),
      })
      .parse(req.query);
    return upstream(
      "GET",
      "/v1/notifications?" +
        new URLSearchParams({
          ...(q.before ? { before: q.before } : {}),
          ...(q.unread ? { unread: q.unread } : {}),
        }).toString(),
      undefined,
      undefined,
      res,
    );
  });
  app.get("/ui/notifications/preferences", (_req, res) =>
    upstream("GET", "/v1/notifications/preferences", undefined, undefined, res),
  );
  app.put("/ui/notifications/preferences", (req, res) =>
    upstream("PUT", "/v1/notifications/preferences", req.body, undefined, res),
  );
  app.post("/ui/notifications/read", (req, res) =>
    upstream("POST", "/v1/notifications/read", req.body, undefined, res),
  );
  app.get("/ui/notifications/:id", (req, res) =>
    upstream(
      "GET",
      "/v1/notifications/" +
        z.strictObject({ id: z.uuid() }).parse(req.params).id,
      undefined,
      undefined,
      res,
    ),
  );
  app.post("/ui/notifications/:id/read", (req, res) =>
    upstream(
      "POST",
      "/v1/notifications/" +
        z.strictObject({ id: z.uuid() }).parse(req.params).id +
        "/read",
      req.body,
      undefined,
      res,
    ),
  );
  for (const method of ["GET", "PUT", "DELETE", "POST"] as const) {
    app.route({
      method,
      url: method === "POST" ? "/ui/push/test" : "/ui/push/browser",
      handler: async (req, res) => {
        const binding = await options.auth.binding(
          options.auth.token(req.headers.cookie),
        );
        if (!binding)
          return res.code(401).send({ error: { code: "UNAUTHENTICATED" } });
        const response = await fetch(
          options.apiOrigin +
            (method === "POST" ? "/v1/push/test" : "/v1/push/browser"),
          {
            method,
            headers: {
              Authorization: "Bearer " + options.apiToken,
              "X-Nora-Profile": binding.owner,
              "X-Nora-Browser-Binding": binding.hash,
              ...(method === "PUT" || method === "POST"
                ? { "Content-Type": "application/json" }
                : {}),
            },
            ...(method === "PUT"
              ? {
                  body: JSON.stringify({
                    ...z
                      .strictObject({
                        expectedVersion: z.number().int().nonnegative(),
                        subscription: z.unknown(),
                      })
                      .parse(req.body),
                    expiresAt: binding.expiresAt,
                  }),
                }
              : method === "POST"
                ? {
                    body: JSON.stringify(
                      z.strictObject({ operationId: z.uuid() }).parse(req.body),
                    ),
                  }
                : {}),
            redirect: "error",
            signal: AbortSignal.timeout(15000),
          },
        );
        res.code(response.status);
        return response.json();
      },
    });
  }
  app.get("/ui/webhooks", (_req, res) =>
    upstream("GET", "/v1/webhooks", undefined, undefined, res),
  );
  app.get("/ui/webhooks/:id", (req, res) =>
    upstream(
      "GET",
      "/v1/webhooks/" + z.strictObject({ id: z.uuid() }).parse(req.params).id,
      undefined,
      undefined,
      res,
    ),
  );
  app.put("/ui/webhooks/:id", (req, res) =>
    upstream(
      "PUT",
      "/v1/webhooks/" + z.strictObject({ id: z.uuid() }).parse(req.params).id,
      req.body,
      undefined,
      res,
    ),
  );
  app.post("/ui/webhooks/:id/key", (req, res) =>
    upstream(
      "POST",
      "/v1/webhooks/" +
        z.strictObject({ id: z.uuid() }).parse(req.params).id +
        "/key",
      req.body,
      undefined,
      res,
    ),
  );
  app.get("/ui/event-rules", (_req, res) =>
    upstream("GET", "/v1/event-rules", undefined, undefined, res),
  );
  app.get("/ui/event-rules/:id", (req, res) =>
    upstream(
      "GET",
      "/v1/event-rules/" +
        z.strictObject({ id: z.uuid() }).parse(req.params).id,
      undefined,
      undefined,
      res,
    ),
  );
  app.put("/ui/event-rules/:id", (req, res) =>
    upstream(
      "PUT",
      "/v1/event-rules/" +
        z.strictObject({ id: z.uuid() }).parse(req.params).id,
      req.body,
      undefined,
      res,
    ),
  );
  app.get("/ui/automations", (_req, res) =>
    upstream("GET", "/v1/automations", undefined, undefined, res),
  );
  app.get("/ui/automations/:id", (req, res) =>
    upstream(
      "GET",
      "/v1/automations/" +
        z.strictObject({ id: z.uuid() }).parse(req.params).id +
        ((before) => (before ? "?before=" + before : ""))(
          z.strictObject({ before: z.uuid().optional() }).parse(req.query)
            .before,
        ),
      undefined,
      undefined,
      res,
    ),
  );
  app.put("/ui/automations/:id", (req, res) =>
    upstream(
      "PUT",
      "/v1/automations/" +
        z.strictObject({ id: z.uuid() }).parse(req.params).id,
      req.body,
      undefined,
      res,
    ),
  );
  app.post("/ui/automations/:id/run", (req, res) =>
    upstream(
      "POST",
      "/v1/automations/" +
        z.strictObject({ id: z.uuid() }).parse(req.params).id +
        "/run",
      req.body,
      z.uuid().parse(req.headers["idempotency-key"]),
      res,
    ),
  );
  app.post("/ui/automations/:id/seen", (req, res) =>
    upstream(
      "POST",
      "/v1/automations/" +
        z.strictObject({ id: z.uuid() }).parse(req.params).id +
        "/seen",
      req.body,
      undefined,
      res,
    ),
  );
  app.post("/ui/automation-runs/:id/seen", (req, res) =>
    upstream(
      "POST",
      "/v1/automation-runs/" +
        z.strictObject({ id: z.uuid() }).parse(req.params).id +
        "/seen",
      req.body,
      undefined,
      res,
    ),
  );
  app.get("/ui/routing-limits", (_req, res) =>
    upstream("GET", "/v1/routing-limits", undefined, undefined, res),
  );
  app.patch("/ui/routing-limits", (req, res) =>
    upstream("PATCH", "/v1/routing-limits", req.body, undefined, res),
  );
  app.get("/ui/team", (_req, res) =>
    upstream("GET", "/v1/team", undefined, undefined, res),
  );
  app.get("/ui/team/operations/:id", (req, res) => {
    const id = z.object({ id: z.uuid() }).parse(req.params).id;
    return upstream(
      "GET",
      "/v1/team/operations/" + id,
      undefined,
      undefined,
      res,
    );
  });
  app.post("/ui/team/operations", { bodyLimit: 300000 }, (req, res) =>
    upstream("POST", "/v1/team/operations", req.body, undefined, res),
  );
  app.patch("/ui/team/:id", (req, res) => {
    const id = z
      .object({ id: z.string().regex(/^[a-z][a-z0-9-]{0,40}$/) })
      .parse(req.params).id;
    return upstream("PATCH", "/v1/team/" + id, req.body, undefined, res);
  });
  app.get("/ui/missions/:id", (req, res) => {
    const id = z.object({ id: z.uuid() }).parse(req.params).id;
    return upstream("GET", "/v1/missions/" + id, undefined, undefined, res);
  });
  app.get("/ui/sessions/:id/work-plans", (req, res) => {
    const id = z.object({ id: z.uuid() }).parse(req.params).id;
    const q = z.strictObject({ before: z.uuid().optional() }).parse(req.query);
    return upstream(
      "GET",
      "/v1/sessions/" +
        id +
        "/work-plans" +
        (q.before ? "?before=" + q.before : ""),
      undefined,
      undefined,
      res,
    );
  });
  app.get("/ui/sessions/:id/work-plans/:planId", (req, res) => {
    const p = z.object({ id: z.uuid(), planId: z.uuid() }).parse(req.params);
    const q = z
      .strictObject({ before: z.coerce.number().int().positive().optional() })
      .parse(req.query);
    return upstream(
      "GET",
      "/v1/sessions/" +
        p.id +
        "/work-plans/" +
        p.planId +
        (q.before ? "?before=" + q.before : ""),
      undefined,
      undefined,
      res,
    );
  });
  app.get("/ui/missions/:id/delegation", (req, res) => {
    const id = z.object({ id: z.uuid() }).parse(req.params).id;
    return upstream(
      "GET",
      "/v1/missions/" + id + "/delegation",
      undefined,
      undefined,
      res,
    );
  });
  app.get("/ui/sessions", (req, res) => {
    const q = z
      .strictObject({
        after: z.string().uuid().optional(),
        projectId: z.string().uuid().optional(),
        trash: z.enum(["true", "false"]).optional(),
        archived: z.enum(["true", "false"]).optional(),
      })
      .parse(req.query);
    return upstream(
      "GET",
      "/v1/sessions?" +
        new URLSearchParams(
          Object.entries(q).filter(
            (entry): entry is [string, string] => entry[1] !== undefined,
          ),
        ).toString(),
      undefined,
      undefined,
      res,
    );
  });
  app.get("/ui/missions/:id/events", (req, res) => {
    const id = z.object({ id: z.string().uuid() }).parse(req.params).id;
    const query = z
      .strictObject({ after: z.coerce.number().int().nonnegative().optional() })
      .parse(req.query);
    return upstream(
      "GET",
      "/v1/missions/" +
        id +
        "/events" +
        (query.after !== undefined ? "?after=" + query.after : ""),
      undefined,
      undefined,
      res,
    );
  });
  app.post("/ui/missions", async (req, res) => {
    if (setup) {
      const status = await setup.status();
      if (!status.ready)
        return res.code(409).send({ error: { code: "ENGINE_SETUP_REQUIRED" } });
      if (status.busy || status.login?.status === "pending")
        return res
          .code(409)
          .send({ error: { code: "ENGINE_SETUP_IN_PROGRESS" } });
    }
    if (
      setup &&
      req.body &&
      typeof req.body === "object" &&
      "engine" in req.body
    ) {
      const selection = z
        .strictObject({
          provider: z.enum(["chatgpt", "openai-api", "openrouter"]),
          model: z.string().max(200),
          effort: z.string().max(30).nullable(),
        })
        .parse(req.body.engine);
      const choices = await setup.models(selection.provider);
      const model = choices.find((m) => m.id === selection.model);
      if (
        !model ||
        (selection.effort !== null && !model.efforts.includes(selection.effort))
      )
        return res.code(400).send({ error: { code: "MODEL_NOT_AVAILABLE" } });
    }
    const scope = z
      .object({
        workspace: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/),
        sessionId: z.string().uuid().optional(),
        policy: executionPolicySchema.optional(),
      })
      .passthrough()
      .parse(req.body);
    if (scope.workspace !== "demo" && !scope.sessionId)
      return res.code(400).send({ error: { code: "CONVERSATION_REQUIRED" } });
    if (scope.sessionId && resumeGuard)
      await resumeGuard(
        scope.sessionId,
        z.uuid().parse(req.headers["idempotency-key"]),
      );
    const key = z.uuid().parse(req.headers["idempotency-key"]);
    const body = { ...(req.body as Record<string, unknown>) };
    const ids = z
      .array(z.uuid())
      .max(20)
      .parse(body.attachmentIds ?? []);
    delete body.attachmentIds;
    try {
      if (ids.length) {
        if (!options.attachments || !scope.sessionId)
          throw new AttachmentFailure("ATTACHMENT_UNAVAILABLE");
        body.prompt =
          String(body.prompt ?? "") +
          (await options.attachments.reserve(scope.sessionId, ids, key));
      }
      let status = 200;
      const result = await upstream("POST", "/v1/missions", body, key, {
        code: (n) => {
          status = n;
          res.code(n);
        },
      });
      if (ids.length && options.attachments && scope.sessionId) {
        if (status >= 200 && status < 300) {
          const mission = z.object({ id: z.uuid() }).parse(result);
          await options.attachments.run(scope.sessionId, {
            action: "sent",
            ids,
            key,
            missionId: mission.id,
          });
        } else if (status >= 400 && status < 500)
          await options.attachments.run(scope.sessionId, {
            action: "release",
            ids,
            key,
          });
      }
      return result;
    } catch (e) {
      if (e instanceof AttachmentFailure) return attachmentError(e, res);
      throw e;
    }
  });
  app.post("/ui/missions/:id/continue", (req, res) => {
    const id = z.object({ id: z.uuid() }).parse(req.params).id;
    const body = z
      .strictObject({ expectedVersion: z.number().int().positive() })
      .parse(req.body);
    return upstream(
      "POST",
      "/v1/missions/" + id + "/retry",
      { ...body, resolution: "continue" },
      z.uuid().parse(req.headers["idempotency-key"]),
      res,
    );
  });
  app.post("/ui/missions/:id/reconcile", (req, res) => {
    const id = z.object({ id: z.string().uuid() }).parse(req.params).id;
    const body = z
      .strictObject({
        expectedVersion: z.number().int().positive(),
        effectsVerified: z.literal(true),
      })
      .parse(req.body);
    return upstream(
      "POST",
      "/v1/missions/" + id + "/reconcile",
      {
        expectedVersion: body.expectedVersion,
        outcome: { status: "cancelled" },
      },
      z.string().uuid().parse(req.headers["idempotency-key"]),
      res,
    );
  });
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
