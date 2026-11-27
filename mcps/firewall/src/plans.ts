import { z } from "zod";
import { preview } from "@nora/admin-core";
import { firewallSnapshot } from "./observer.js";
export const firewallChange = z.strictObject({
  action: z
    .enum(["allow", "deny"])
    .describe("Preview an inbound rule; no changes are applied."),
  port: z.number().int().min(1).max(65535),
  protocol: z.enum(["tcp", "udp"]),
});
export function plan(snapshot: unknown, change: unknown) {
  const state = firewallSnapshot.parse(snapshot),
    input = firewallChange.parse(change);
  return preview(
    "firewall",
    state.revision,
    {
      ...input,
      direction: "in",
      source: "any",
      argvPreview: [
        "/usr/sbin/ufw",
        input.action,
        "in",
        "proto",
        input.protocol,
        "to",
        "any",
        "port",
        String(input.port),
      ],
    },
    [
      ...state.warnings,
      "This draft does not resolve UFW rule precedence, SSH protection or connectivity. Apply is unavailable.",
      ...(!state.active
        ? ["UFW is inactive; this preview does not enable it."]
        : []),
    ],
  );
}
