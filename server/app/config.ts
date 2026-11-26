import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
const positive = (fallback: number) =>
  z.coerce.number().int().positive().default(fallback);
const optionalInt = z.coerce.number().int().nonnegative().optional();
const envSchema = z.object({
  NORA_DATABASE_URL: z.string().url(),
  NORA_API_HOST: z.string().default("127.0.0.1"),
  NORA_API_PORT: positive(8787),
  NORA_API_TOKEN_FILE: z.string().default("./state/secrets/api-token"),
  NORA_WORKSPACES_ROOT: z.string().default("./workspaces"),
  NORA_CODEX_HOME: z.string().default("./state/codex"),
  NORA_CODEX_BIN: z.string().default("codex"),
  NORA_CODEX_MODEL: z.string().optional(),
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
  NORA_MISSION_TIMEOUT_MS: positive(300000),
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
export async function engineOptions(config: Config) {
  const home = path.resolve(config.NORA_CODEX_HOME);
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    LANG: "C.UTF-8",
    HOME: path.dirname(home),
    CODEX_HOME: home,
  };
  const secrets: string[] = [];
  if (config.NORA_CODEX_PROVIDER_KEY_FILE && config.NORA_CODEX_PROVIDER_ENV) {
    const secret = await readPrivate(config.NORA_CODEX_PROVIDER_KEY_FILE);
    secrets.push(secret);
    env[config.NORA_CODEX_PROVIDER_ENV] = secret;
  }
  return {
    command: config.NORA_CODEX_BIN,
    env,
    timeoutMs: config.NORA_RPC_TIMEOUT_MS,
    maxFrameBytes: config.NORA_MAX_FRAME_BYTES,
    instructions: await readFile(config.NORA_INSTRUCTIONS_FILE, "utf8"),
    redact: redactor(secrets),
    ...(config.NORA_CODEX_MODEL ? { model: config.NORA_CODEX_MODEL } : {}),
    ...(config.NORA_CODEX_PROVIDER
      ? { provider: config.NORA_CODEX_PROVIDER }
      : {}),
    ...(config.NORA_CODEX_EFFORT ? { effort: config.NORA_CODEX_EFFORT } : {}),
    ...(config.NORA_CODEX_UID === undefined
      ? {}
      : { uid: config.NORA_CODEX_UID }),
    ...(config.NORA_CODEX_GID === undefined
      ? {}
      : { gid: config.NORA_CODEX_GID }),
  };
}
