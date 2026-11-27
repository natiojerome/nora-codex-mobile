import { z } from "zod";
import {
  AdminError,
  command,
  fingerprint,
  type Command,
} from "@nora/admin-core";
export const firewallSnapshot = z.strictObject({
  schemaVersion: z.literal(1),
  source: z.literal("ufw-cli"),
  active: z.boolean(),
  numberedRules: z.string().max(1_048_576),
  configuredRules: z.string().max(1_048_576),
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  exposureVerified: z.literal(false),
  warnings: z.array(z.string()),
});
export function observer(run: Command = command) {
  return {
    snapshot: async () => {
      const numberedRules = await run("/usr/sbin/ufw", ["status", "numbered"]);
      if (!/^Status: (active|inactive)\s*$/m.test(numberedRules))
        throw new AdminError(
          "UNAVAILABLE",
          "Unrecognized UFW status; no state inferred.",
        );
      const configuredRules = await run("/usr/sbin/ufw", ["show", "added"]);
      return firewallSnapshot.parse({
        schemaVersion: 1,
        source: "ufw-cli",
        active: /^Status: active\s*$/m.test(numberedRules),
        numberedRules,
        configuredRules,
        revision: fingerprint({ numberedRules, configuredRules }),
        exposureVerified: false,
        warnings: [
          "UFW state does not establish complete host exposure. Docker publications and other firewall rules are not inspected in this release.",
        ],
      });
    },
  };
}
