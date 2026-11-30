import { executionPermissions } from "./permissions.js";
/** Voice backing turns can generate text; they cannot inspect projects or credentials. */
export function voicePermissions(home: string, cwd: string) {
  const base = executionPermissions(home, "read-only");
  const name = "nora_voice";
  const definition = {
    extends: ":read-only",
    filesystem: { "/": "deny", [cwd]: "read", [home]: "deny" },
    network: { enabled: false },
  };
  const entries = Object.entries(definition.filesystem)
    .map(([key, value]) => JSON.stringify(key) + "=" + JSON.stringify(value))
    .join(",");
  return {
    name,
    definition,
    args: [
      "-c",
      'default_permissions="nora_voice"',
      "-c",
      `permissions.${name}={extends=":read-only",filesystem={${entries}},network={enabled=false}}`,
      ...base.args.slice(4),
    ],
  };
}
