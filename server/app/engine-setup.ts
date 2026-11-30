import { CodexVoice } from "../modules/engines/codex/voice.js";
import { reserveVoice } from "../modules/storage/postgres/voice-lease.js";
import { mkdtemp, chown, chmod as setMode, rm } from "node:fs/promises";
import os from "node:os";
import { LocalSkillPackages } from "../modules/skills/packages.js";
import { LocalProjectWorkspaces } from "../modules/storage/project-workspaces.js";
import { LocalWorkspaces } from "../modules/storage/workspaces.js";
import { lstat, chmod } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { loadConfig } from "./config.js";
import { CodexSetup } from "../modules/engines/codex/setup.js";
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
    throw Error("Private runtime directory required");
  const pool = new Pool({
    connectionString: config.NORA_DATABASE_URL,
    max: 2,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
  });
  pool.on("error", () => {});
  let voice: CodexVoice | undefined;
  const engine = new CodexSetup({
    command: config.NORA_CODEX_BIN,
    cwd: config.NORA_CODEX_HOME,
    env: {
      PATH: process.env.PATH,
      HOME: path.dirname(config.NORA_CODEX_HOME),
      CODEX_HOME: config.NORA_CODEX_HOME,
      LANG: "C.UTF-8",
    },
    uid: config.NORA_CODEX_UID,
    gid: config.NORA_CODEX_GID,
    timeoutMs: 20000,
    maxFrameBytes: 8388608,
    profileFile: config.NORA_ENGINE_PROFILE_FILE,
    ...(config.NORA_CODEX_PROVIDER_KEY_FILE
      ? { legacyKeyFile: config.NORA_CODEX_PROVIDER_KEY_FILE }
      : {}),
    ...(config.NORA_CODEX_MODEL
      ? { legacyModel: config.NORA_CODEX_MODEL }
      : {}),
    idle: async () => {
      if (voice?.active) return false;
      await voice?.cool();
      return !(
        await pool.query(
          "SELECT EXISTS(SELECT 1 FROM nora_runtime.missions WHERE status IN ('queued','running')) AS active",
        )
      ).rows[0].active;
    },
  });
  const skills = engine.skills(
    new LocalWorkspaces(config.NORA_WORKSPACES_ROOT),
    [config.NORA_CODEX_HOME, config.NORA_WORKSPACES_ROOT],
  );
  const state = path.join(
    path.dirname(config.NORA_ENGINE_PROFILE_FILE),
    "skill-installations",
  );
  const packages = new LocalSkillPackages({
    home: config.NORA_CODEX_HOME,
    state,
    workspaces: new LocalWorkspaces(config.NORA_WORKSPACES_ROOT),
    catalog: skills,
    group: config.NORA_CODEX_GID,
    mutate: (work) => engine.skillMutation(work),
  });
  const voiceDirectory = await mkdtemp(
    path.join(os.tmpdir(), "nora-native-voice-"),
  );
  await chown(voiceDirectory, 0, config.NORA_CODEX_GID);
  await setMode(voiceDirectory, 0o750);
  voice = new CodexVoice({
    command: config.NORA_CODEX_BIN,
    cwd: voiceDirectory,
    env: {
      PATH: process.env.PATH,
      HOME: path.dirname(config.NORA_CODEX_HOME),
      CODEX_HOME: config.NORA_CODEX_HOME,
      LANG: "C.UTF-8",
    },
    uid: config.NORA_CODEX_UID,
    gid: config.NORA_CODEX_GID,
    timeoutMs: 20000,
    maxFrameBytes: 8388608,
    reserve: () => reserveVoice(pool),
    account: () => engine.voiceAccount(),
    timing: (data) =>
      console.info(JSON.stringify({ event: "native_voice_start", ...data })),
  });
  const app = buildEngineSetup(
    engine,
    skills,
    new LocalProjectWorkspaces(
      config.NORA_WORKSPACES_ROOT,
      config.NORA_CODEX_GID,
    ),
    packages,
    voice,
  );
  await app.listen({ path: socket });
  await chmod(socket, 0o660);
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => {
      void app.close().finally(async () => {
        await voice?.close();
        await engine.close();
        await rm(voiceDirectory, { recursive: true, force: true });
        await pool.end();
      });
    });
}
main().catch(() => {
  console.error('{"event":"engine_setup_startup_failed"}');
  process.exitCode = 1;
});
