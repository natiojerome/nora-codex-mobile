import { z } from "zod";
import { preview } from "@nora/admin-core";
import { proxySnapshot } from "./observer.js";
export const proxyChange = z.strictObject({
  domain: z
    .string()
    .max(253)
    .toLowerCase()
    .regex(
      /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/,
    )
    .describe("Exact hostname, without scheme, path, wildcard or port."),
  upstreamPort: z
    .number()
    .int()
    .min(1024)
    .max(65535)
    .describe("Local application port on 127.0.0.1."),
});
export function plan(snapshot: unknown, change: unknown) {
  const state = proxySnapshot.parse(snapshot),
    input = proxyChange.parse(change);
  return preview(
    "reverse-proxy",
    state.revision,
    {
      action: "upsert",
      ...input,
      upstream: `127.0.0.1:${input.upstreamPort}`,
      caddyfilePreview: `${input.domain} {\n  reverse_proxy 127.0.0.1:${input.upstreamPort}\n}\n`,
    },
    [
      ...state.warnings,
      "Draft only: conflicts, reserved ports, DNS, ownership and full Caddy validation must be checked before any future application.",
      ...(state.domains.includes(input.domain)
        ? ["Hostname is already present in the disk configuration."]
        : []),
    ],
  );
}
