import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { readProfile, privateText } from "../modules/engines/codex/profile.js";
import { z } from "zod";
const positive = (fallback: number) =>
  z.coerce.number().int().positive().default(fallback);
const optionalInt = z.coerce.number().int().nonnegative().optional();
const envSchema = z.object({
  NORA_WEBHOOK_KEY_FILE: z.string().optional(),
  NORA_PERSONAS_ROOT: z.string().default("/var/lib/nora/personas"),
  NORA_DATABASE_URL: z.string().url(),
  NORA_API_HOST: z.string().default("127.0.0.1"),
  NORA_API_PORT: positive(8787),
  NORA_API_TOKEN_FILE: z.string().default("./state/secrets/api-token"),
  NORA_WEB_TOKEN_FILE: z.string().default("/etc/nora/web-api-token"),
  NORA_WORKSPACES_ROOT: z.string().default("./workspaces"),
  NORA_CODEX_HOME: z.string().default("./state/codex"),
  NORA_CODEX_BIN: z.string().default("codex"),
  NORA_CODEX_MODEL: z.string().optional(),
  NORA_ENGINE_PROFILE_FILE: z.string().default("/etc/nora/engine/runtime.json"),
  NORA_CODEX_PROVIDER: z.string().optional(),
  NORA_CODEX_EFFORT: z.string().optional(),
  NORA_CODEX_UID: optionalInt,
  NORA_CODEX_GID: optionalInt,
  NORA_CODEX_PROVIDER_KEY_FILE: z.string().optional(),
  NORA_CODEX_PROVIDER_ENV: z
    .string()
    .regex(/^[A-Z][A-Z0-9_]*$/)
    .optional(),
  NORA_INSTRUCTIONS_FILE: z.string().default("./profile/instructions.md"),
  NORA_CAPACITY: positive(2),
  NORA_MAX_ATTEMPTS: positive(3),
  NORA_ALLOW_WORKSPACE_WRITE: z.enum(["true", "false"]).default("false"),
  NORA_LEASE_SECONDS: positive(30),
  NORA_HEARTBEAT_MS: positive(5000),
  NORA_POLL_MS: positive(500),
  NORA_MISSION_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(0)
    .max(2147483647)
    .default(0),
  NORA_RPC_TIMEOUT_MS: positive(30000),
  NORA_MAX_FRAME_BYTES: positive(8388608),
  NORA_API_BODY_BYTES: positive(1048576),
  NORA_PAGE_SIZE: positive(100),
  NORA_RETRY_DELAY_MS: positive(3000),
  NORA_DB_POOL_SIZE: positive(8),
});
export type Config = z.infer<typeof envSchema>;
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success)
    throw new Error(
      "Invalid configuration: " +
        parsed.error.issues.map((i) => i.path.join(".")).join(", "),
    );
  const config = parsed.data;
  if (config.NORA_HEARTBEAT_MS * 2 >= config.NORA_LEASE_SECONDS * 1000)
    throw new Error("Heartbeat must run more than twice per lease");
  if (
    (config.NORA_CODEX_PROVIDER_KEY_FILE === undefined) !==
    (config.NORA_CODEX_PROVIDER_ENV === undefined)
  )
    throw new Error(
      "Provider key file and environment variable must be configured together",
    );
  if (config.NORA_CODEX_UID === 0 || config.NORA_CODEX_GID === 0)
    throw new Error("Codex child must not run as root");
  return config;
}
export async function readPrivate(file: string): Promise<string> {
  const s = await stat(file);
  if (!s.isFile() || (s.mode & 0o077) !== 0)
    throw new Error("Credential file must be private (0600 or 0400)");
  return (await readFile(file, "utf8")).trim();
}
export function redactor(secrets: readonly string[]) {
  return (text: string) => {
    let clean = text;
    for (const value of secrets)
      if (value) clean = clean.replaceAll(value, "[REDACTED]");
    return clean
      .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
      .replace(
        /\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9_]{20,})\b/g,
        "[REDACTED]",
      );
  };
}
export async function engineOptions(
  config: Config,
  selection?: import("../contracts/mission.js").EngineSelection,
  instructionsOverride?: string,
) {
  const saved = await readProfile(config.NORA_ENGINE_PROFILE_FILE);
  const profile = selection ? { ...saved, ...selection } : saved;
  const provider = profile
    ? profile.provider === "openrouter"
      ? "openrouter"
      : profile.provider === "openai-api"
        ? "nora-openai-api"
        : "openai"
    : config.NORA_CODEX_PROVIDER;
  const model = profile?.model ?? config.NORA_CODEX_MODEL;
  const effort = profile ? profile.effort : config.NORA_CODEX_EFFORT;
  const home = path.resolve(config.NORA_CODEX_HOME);
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    LANG: "C.UTF-8",
    HOME: path.dirname(home),
    CODEX_HOME: home,
  };
  const secrets: string[] = [];
  if (profile?.provider === "openrouter") {
    const managed = await privateText(
      path.join(
        path.dirname(config.NORA_ENGINE_PROFILE_FILE),
        "openrouter.key",
      ),
    );
    const secret =
      managed?.trim() ??
      (config.NORA_CODEX_PROVIDER_KEY_FILE
        ? await readPrivate(config.NORA_CODEX_PROVIDER_KEY_FILE)
        : null);
    if (!secret) throw Error("OpenRouter credential missing");
    secrets.push(secret);
    env.NORA_PROVIDER_KEY = secret;
  } else if (
    !profile &&
    config.NORA_CODEX_PROVIDER_KEY_FILE &&
    config.NORA_CODEX_PROVIDER_ENV
  ) {
    const secret = await readPrivate(config.NORA_CODEX_PROVIDER_KEY_FILE);
    secrets.push(secret);
    env[config.NORA_CODEX_PROVIDER_ENV] = secret;
  }
  if (profile?.provider === "openai-api") {
    const key = await privateText(
      path.join(path.dirname(config.NORA_ENGINE_PROFILE_FILE), "openai.key"),
    );
    if (!key) throw Error("OpenAI API credential missing");
    secrets.push(key.trim());
    env.NORA_OPENAI_KEY = key.trim();
  }
  return {
    command: config.NORA_CODEX_BIN,
    protectedHome: home,
    env,
    timeoutMs: config.NORA_RPC_TIMEOUT_MS,
    maxFrameBytes: config.NORA_MAX_FRAME_BYTES,
    instructions:
      instructionsOverride ??
      (await readFile(config.NORA_INSTRUCTIONS_FILE, "utf8")),
    redact: redactor(secrets),
    ...(model ? { model } : {}),
    ...(profile
      ? {
          extraArgs: [
            "-c",
            'cli_auth_credentials_store="file"',
            "-c",
            "model_provider=" + JSON.stringify(provider),
            "-c",
            "model=" + JSON.stringify(model),
            ...(profile.provider === "openrouter"
              ? [
                  "-c",
                  'model_providers.openrouter={name="OpenRouter",base_url="https://openrouter.ai/api/v1",wire_api="responses",env_key="NORA_PROVIDER_KEY",request_max_retries=0,stream_max_retries=0}',
                ]
              : profile.provider === "openai-api"
                ? [
                    "-c",
                    'model_providers.nora-openai-api={name="OpenAI API",base_url="https://api.openai.com/v1",wire_api="responses",env_key="NORA_OPENAI_KEY",request_max_retries=0,stream_max_retries=0}',
                  ]
                : []),
          ],
        }
      : {}),
    ...(provider ? { provider } : {}),
    ...(config.NORA_CODEX_PROVIDER
      ? { legacyProvider: config.NORA_CODEX_PROVIDER }
      : {}),
    ...(effort ? { effort } : {}),
    ...(config.NORA_CODEX_UID === undefined
      ? {}
      : { uid: config.NORA_CODEX_UID }),
    ...(config.NORA_CODEX_GID === undefined
      ? {}
      : { gid: config.NORA_CODEX_GID }),
  };
}
