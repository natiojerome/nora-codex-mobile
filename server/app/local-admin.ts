import { readFile, mkdir } from "node:fs/promises";
import { z } from "zod";
import {
  AdminTransactions,
  adminClientConfig,
  serveAdminSocket,
  AdminFailure,
} from "@nora/admin-core";
import { CaddyAdminDriver } from "@nora/reverse-proxy/administration";
import { UfwAdminDriver } from "@nora/firewall/administration";
import { TaskAdminDriver } from "@nora/automations/administration";
const schema = z.strictObject({
  format: z.literal(1),
  clientFile: z.string(),
  stateDirectory: z.string(),
  caddy: z.strictObject({
    socket: z.string(),
    serverId: z.string(),
    directory: z.string(),
    allowedUpstreamPorts: z.array(z.number().int().min(1024).max(65535)),
  }),
  ufw: z.strictObject({
    protectedPorts: z.array(z.number().int()),
    ipv6: z.boolean(),
  }),
  apiOrigin: z.literal("http://127.0.0.1:8787"),
  apiTokenFile: z.string(),
});
async function main() {
  const config = schema.parse(
      JSON.parse(
        await readFile(
          process.env.NORA_LOCAL_ADMIN_CONFIG ?? "/etc/nora/local-admin.json",
          "utf8",
        ),
      ),
    ),
    client = await adminClientConfig(config.clientFile),
    apiToken = (await readFile(config.apiTokenFile, "utf8")).trim();
  await mkdir(config.stateDirectory, { recursive: true, mode: 0o700 });
  const transactions = new AdminTransactions(config.stateDirectory),
    drivers = {
      caddy: new CaddyAdminDriver(config.caddy),
      ufw: new UfwAdminDriver(config.ufw),
      automations: new TaskAdminDriver(async (method, path, body, key) => {
        const r = await fetch(config.apiOrigin + path, {
          method,
          headers: {
            Authorization: "Bearer " + apiToken,
            "X-Nora-Profile": client.owner,
            ...(body === undefined
              ? {}
              : { "Content-Type": "application/json" }),
            ...(key ? { "Idempotency-Key": key } : {}),
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          redirect: "error",
          signal: AbortSignal.timeout(12000),
        });
        if (!r.ok)
          throw new AdminFailure(
            r.status === 409
              ? "CONFLICT"
              : r.status === 400
                ? "INVALID"
                : "UNAVAILABLE",
          );
        return r.json();
      }),
    };
  const server = await serveAdminSocket(
    client.socket,
    client.token,
    (resource, method, args) =>
      transactions.execute(
        client.owner,
        resource,
        drivers[resource],
        method,
        args,
      ),
    async () => {
      const resources: Record<string, boolean> = {};
      await Promise.all(
        (["caddy", "ufw", "automations"] as const).map(async (resource) => {
          try {
            await transactions.execute(
              client.owner,
              resource,
              drivers[resource],
              "admin_read",
              {},
            );
            resources[resource] = true;
          } catch {
            resources[resource] = false;
          }
        }),
      );
      return { ready: true, resources };
    },
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => server.close());
}
main().catch(() => {
  console.error('{"event":"local_admin_start_failed"}');
  process.exitCode = 1;
});
