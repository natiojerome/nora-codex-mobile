import { z } from "zod";
import type { ExecutionPolicy } from "../../../contracts/mission.js";
import { DomainError } from "../../../contracts/mission.js";
function normalized(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalized);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== null && v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, normalized(v)]),
    );
  return value;
}
export function executionPermissions(home: string, policy: ExecutionPolicy) {
  const name =
    policy === "yolo"
      ? "nora_yolo"
      : policy === "read-only"
        ? "nora_read_only"
        : "nora_workspace";
  const parent = policy === "workspace-write" ? ":workspace" : ":read-only";
  const filesystem: Record<string, string> = {
    // Codex otherwise makes metadata under the broad write root read-only and
    // bubblewrap would try creating /.git as the unprivileged engine identity.
    ...(policy === "yolo"
      ? {
          "/": "write",
          "/.git": "write",
          "/.agents": "write",
          "/.codex": "write",
          "/.aws": "write",
        }
      : {}),
    [home]: "deny",
    ...(policy === "workspace-write"
      ? { ":slash_tmp": "read", ":tmpdir": "read" }
      : {}),
  };
  const definition = {
    extends: parent,
    filesystem,
    network: { enabled: policy === "yolo" },
  };
  const entries = Object.entries(filesystem)
    .map(([k, v]) => JSON.stringify(k) + "=" + JSON.stringify(v))
    .join(",");
  const toml = `permissions.${name}={extends=${JSON.stringify(parent)},filesystem={${entries}},network={enabled=${policy === "yolo"}}}`;
  return {
    name,
    definition,
    args: [
      "-c",
      "default_permissions=" + JSON.stringify(name),
      "-c",
      toml,
      "-c",
      'shell_environment_policy.inherit="core"',
      "-c",
      'shell_environment_policy.exclude=["NORA_PROVIDER_KEY","NORA_OPENAI_KEY","OPENAI_API_KEY","OPENROUTER_API_KEY"]',
    ],
  };
}
export function checkExecutionPermissions(
  value: unknown,
  expected: ReturnType<typeof executionPermissions>,
) {
  const parsed = z
    .object({
      config: z.object({
        default_permissions: z.string(),
        sandbox_mode: z.unknown().optional(),
        sandbox_workspace_write: z.unknown().optional(),
        permissions: z.record(z.string(), z.unknown()),
        shell_environment_policy: z.record(z.string(), z.unknown()).optional(),
      }),
    })
    .safeParse(value);
  const c = parsed.success ? parsed.data.config : null;
  const shell = c?.shell_environment_policy;
  const badShell =
    !shell ||
    shell.inherit !== "core" ||
    shell.ignore_default_excludes === true ||
    ["set", "set_env"].some(
      (k) => shell[k] && Object.keys(shell[k] as object).length > 0,
    );
  if (
    !c ||
    c.default_permissions !== expected.name ||
    c.sandbox_mode != null ||
    c.sandbox_workspace_write != null ||
    badShell ||
    JSON.stringify(normalized(c.permissions[expected.name])) !==
      JSON.stringify(normalized(expected.definition))
  )
    throw new DomainError(
      "UNSUPPORTED",
      "Une configuration locale incompatible empêche d’appliquer la protection des identifiants.",
    );
}
