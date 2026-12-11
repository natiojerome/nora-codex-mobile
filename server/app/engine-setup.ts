import { LocalAttachments } from "../modules/storage/attachments.js";
import { LocalWorkspaceFiles } from "../modules/storage/workspace-files.js";
import Fastify from "fastify";
import { z } from "zod";
import { lstat, chmod, mkdtemp, chown, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Pool } from "pg";
import { loadConfig } from "./config.js";
import { CodexSetup } from "../modules/engines/codex/setup.js";
import { CodexVoice } from "../modules/engines/codex/voice.js";
import { ProfileLayouts } from "../modules/engines/codex/profile-layout.js";
import { DeviceAccount } from "../modules/accounts/device-account.js";
import { LocalWorkspaces } from "../modules/storage/workspaces.js";
import { LocalProjectWorkspaces } from "../modules/storage/project-workspaces.js";
import { ProfileWorkspaces } from "../modules/storage/profile-workspaces.js";
import { LocalSkillArchive } from "../modules/skills/archive.js";
import { LocalSkillPackages } from "../modules/skills/packages.js";
import { reserveVoice } from "../modules/storage/postgres/voice-lease.js";
import { buildEngineSetup } from "../interfaces/http/engine-setup.js";
async function main() {
  const config = loadConfig();
  if (
    process.getuid?.() !== 0 ||
    config.NORA_CODEX_UID === undefined ||
    config.NORA_CODEX_GID === undefined
  )
    throw Error("Root supervisor and engine identity required");
  const socket =
    process.env.NORA_ENGINE_SETUP_SOCKET ??
    "/run/nora-engine-setup/control.sock";
  const parent = await lstat(path.dirname(socket));
  if (
    !parent.isDirectory() ||
    parent.isSymbolicLink() ||
    parent.mode & 0o022 ||
    parent.uid !== 0
  )
    throw Error("Private socket required");
  const pool = new Pool({
    connectionString: config.NORA_DATABASE_URL,
    max: 2,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
  });
  pool.on("error", () => {});
  const accounts = path.join(
    process.env.NORA_WEB_STATE ?? "/var/lib/nora/web",
    "account",
  );
  const layouts = new ProfileLayouts({
    home: config.NORA_CODEX_HOME,
    profileFile: config.NORA_ENGINE_PROFILE_FILE,
    uid: config.NORA_CODEX_UID,
    gid: config.NORA_CODEX_GID,
    homesRoot:
      process.env.NORA_ENGINE_PROFILES_ROOT ?? "/var/lib/nora/engine-profiles",
    baseUid: Number(process.env.NORA_PROFILE_UID_MIN ?? 200000),
  });
  async function create(id: string | undefined, legacyId: string | undefined) {
    const layout =
      id && legacyId
        ? await layouts.ensure(id, legacyId)
        : {
            home: config.NORA_CODEX_HOME,
            profileFile: config.NORA_ENGINE_PROFILE_FILE,
            uid: config.NORA_CODEX_UID!,
            gid: config.NORA_CODEX_GID!,
            legacy: true,
          };
    let voice: CodexVoice | undefined;
    const engine = new CodexSetup({
      command: config.NORA_CODEX_BIN,
      cwd: layout.home,
      env: {
        PATH: process.env.PATH,
        HOME: path.dirname(layout.home),
        CODEX_HOME: layout.home,
        LANG: "C.UTF-8",
      },
      uid: layout.uid,
      gid: layout.gid,
      timeoutMs: 20000,
      maxFrameBytes: 8388608,
      profileFile: layout.profileFile,
      ...(layout.legacy && config.NORA_CODEX_PROVIDER_KEY_FILE
        ? { legacyKeyFile: config.NORA_CODEX_PROVIDER_KEY_FILE }
        : {}),
      ...(layout.legacy && config.NORA_CODEX_MODEL
        ? { legacyModel: config.NORA_CODEX_MODEL }
        : {}),
      idle: async () => {
        if (voice?.active) return false;
        await voice?.cool();
        return !(
          await pool.query(
            "SELECT EXISTS(SELECT 1 FROM nora_runtime.missions m JOIN nora_runtime.sessions s ON s.id=m.session_id WHERE m.status IN ('queued','running') AND ($1::uuid IS NULL OR COALESCE(s.profile_id,(SELECT account_id FROM nora_runtime.profile_legacy WHERE singleton))=$1)) AS active",
            [id ?? null],
          )
        ).rows[0].active;
      },
    });
    const projects = new LocalProjectWorkspaces(
        config.NORA_WORKSPACES_ROOT,
        layout.gid,
        layout.legacy ? undefined : layout.uid,
        config.NORA_CODEX_UID,
      ),
      base = new LocalWorkspaces(config.NORA_WORKSPACES_ROOT);
    const workspaces = id
      ? new ProfileWorkspaces(base, projects, id, layout.legacy)
      : base;
    const skills = engine.skills(workspaces, [
      layout.home,
      config.NORA_WORKSPACES_ROOT,
    ]);
    const packages = new LocalSkillPackages({
      home: layout.home,
      state: path.join(path.dirname(layout.profileFile), "skill-installations"),
      workspaces,
      catalog: skills,
      group: layout.gid,
      ...(layout.legacy ? {} : { uid: layout.uid }),
      mutate: (work) => engine.skillMutation(work),
    });
    const directory = await mkdtemp(
      path.join(os.tmpdir(), "nora-native-voice-"),
    );
    await chown(directory, 0, layout.gid);
    await chmod(directory, 0o750);
    voice = new CodexVoice({
      command: config.NORA_CODEX_BIN,
      cwd: directory,
      env: {
        PATH: process.env.PATH,
        HOME: path.dirname(layout.home),
        CODEX_HOME: layout.home,
        LANG: "C.UTF-8",
      },
      uid: layout.uid,
      gid: layout.gid,
      timeoutMs: 20000,
      maxFrameBytes: 8388608,
      reserve: () => reserveVoice(pool),
      account: () => engine.voiceAccount(),
      timing: (data) =>
        console.info(JSON.stringify({ event: "native_voice_start", ...data })),
    });
    const archive = id
      ? new LocalSkillArchive({
          home: layout.home,
          state: path.join(
            path.dirname(layout.profileFile),
            "skill-restorations",
          ),
          workspaces,
          owned: () => projects.owned(id),
          accountId: id,
          catalog: skills,
          uid: layout.uid,
          gid: layout.gid,
          publish: (workspace, canonical, enabled, change) =>
            skills.restorePackage(workspace, canonical, enabled, change),
        })
      : undefined;
    const editableSkills = archive
      ? {
          list: (workspace: string) => skills.list(workspace),
          set: (input: Parameters<typeof skills.set>[0]) => skills.set(input),
          content: (workspace: string, id: string) =>
            archive.editContent(workspace, id),
          update: (input: Parameters<typeof archive.updateContent>[0]) =>
            archive.updateContent(input),
        }
      : skills;
    const app = buildEngineSetup(
      engine,
      editableSkills,
      projects,
      packages,
      voice,
      new LocalWorkspaceFiles(workspaces),
      new LocalAttachments(workspaces, layout.gid),
      archive,
    );
    app.get("/profile/layout", async () => layout);
    await app.ready();
    return {
      app,
      engine,
      voice,
      at: Date.now(),
      inflight: 0,
      close: async () => {
        await app.close();
        await voice!.close();
        await engine.close();
        await rm(directory, { recursive: true, force: true });
      },
    };
  }
  type Resource = Awaited<ReturnType<typeof create>>;
  const resources = new Map<string, Promise<Resource>>();
  const app = Fastify({ logger: false, bodyLimit: 800000 });
  app.all("/*", async (req, res) => {
    res.header("Cache-Control", "no-store");
    if (req.headers.origin)
      return res.code(403).send({ error: { code: "ORIGIN_DENIED" } });
    try {
      const known = await DeviceAccount.accounts(accounts).catch((e) => {
          if (e.code === "ENOENT") return [];
          throw e;
        }),
        legacy = known[0]?.id;
      const supplied = req.headers["x-nora-profile"],
        id = supplied === undefined ? legacy : z.uuid().parse(supplied);
      if (id && !known.some((a) => a.id === id))
        return res.code(401).send({ error: { code: "PROFILE_REQUIRED" } });
      if (
        req.url === "/workspaces/project" &&
        id &&
        (!req.body ||
          typeof req.body !== "object" ||
          !("accountId" in req.body) ||
          req.body.accountId !== id)
      )
        return res.code(403).send({ error: { code: "PROFILE_REQUIRED" } });
      const key = id ?? "legacy";
      let resource = resources.get(key);
      if (!resource) {
        resource = create(id, legacy);
        resources.set(key, resource);
        void resource.catch(() => resources.delete(key));
      }
      const r = await resource;
      r.inflight++;
      r.at = Date.now();
      try {
        const response = await r.app.inject({
          method: req.method as "GET" | "POST",
          url: req.url,
          ...(req.body === undefined ? {} : { payload: req.body as object }),
        });
        res
          .code(response.statusCode)
          .header("Content-Type", "application/json");
        return response.body;
      } finally {
        r.inflight--;
        r.at = Date.now();
      }
    } catch {
      return res.code(503).send({ error: { code: "UNAVAILABLE" } });
    }
  });
  const retire = setInterval(() => {
    for (const [id, p] of resources) {
      void p
        .then(async (r) => {
          if (
            r.inflight === 0 &&
            Date.now() - r.at > 180000 &&
            !r.voice.active &&
            r.engine.canRetire
          ) {
            resources.delete(id);
            await r.close();
          }
        })
        .catch(() => {});
    }
  }, 30000);
  retire.unref();
  await app.listen({ path: socket });
  await chmod(socket, 0o660);
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => {
      clearInterval(retire);
      void app.close().finally(async () => {
        for (const p of resources.values()) await (await p).close();
        await pool.end();
      });
    });
}
main().catch(() => {
  console.error('{"event":"engine_setup_startup_failed"}');
  process.exitCode = 1;
});
