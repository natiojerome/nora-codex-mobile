import { z } from "zod";
import {
  AdminError,
  command,
  fingerprint,
  type Command,
} from "@nora/admin-core";
const route: z.ZodType<Route> = z.lazy(() =>
  z.object({
    match: z
      .array(z.object({ host: z.array(z.string()).optional() }))
      .optional(),
    handle: z.array(z.object({ routes: z.array(route).optional() })).optional(),
  }),
);
interface Route {
  match?: { host?: string[] | undefined }[] | undefined;
  handle?: { routes?: Route[] | undefined }[] | undefined;
}
export const proxySnapshot = z.strictObject({
  schemaVersion: z.literal(1),
  source: z.literal("caddyfile-on-disk"),
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  domains: z.array(z.string().max(253)).max(10000),
  runtimeVerified: z.literal(false),
  certificateVerified: z.literal(false),
  warnings: z.array(z.string()),
});
export function observer(run: Command = command) {
  return {
    snapshot: async () => {
      const raw = await run("/usr/bin/caddy", [
        "adapt",
        "--config",
        "/etc/caddy/Caddyfile",
        "--adapter",
        "caddyfile",
      ]);
      let config: unknown;
      try {
        config = JSON.parse(raw);
      } catch {
        throw new AdminError(
          "UNAVAILABLE",
          "Caddy returned an invalid configuration.",
        );
      }
      const parsed = z
        .object({
          apps: z
            .object({
              http: z
                .object({
                  servers: z
                    .record(
                      z.string(),
                      z.object({ routes: z.array(route).optional() }),
                    )
                    .optional(),
                })
                .optional(),
            })
            .optional(),
        })
        .parse(config);
      const domains = new Set<string>();
      const walk = (routes: Route[], depth = 0) => {
        if (depth > 32)
          throw new AdminError(
            "LIMIT_EXCEEDED",
            "Caddy routing tree is too deep.",
          );
        for (const r of routes) {
          for (const match of r.match ?? [])
            for (const host of match.host ?? []) domains.add(host);
          for (const handler of r.handle ?? [])
            if (handler.routes) walk(handler.routes, depth + 1);
        }
      };
      for (const server of Object.values(parsed.apps?.http?.servers ?? {}))
        walk(server.routes ?? []);
      return proxySnapshot.parse({
        schemaVersion: 1,
        source: "caddyfile-on-disk",
        revision: fingerprint(config),
        domains: [...domains].sort(),
        runtimeVerified: false,
        certificateVerified: false,
        warnings: [
          "Disk configuration only: running configuration, backend health and HTTPS certificates are not verified. Raw configuration is never returned.",
        ],
      });
    },
  };
}
