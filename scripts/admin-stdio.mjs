import { caddyAdminChange } from "@nora/reverse-proxy/administration";
import { ufwAdminChange } from "@nora/firewall/administration";
import { taskAdminChange } from "@nora/automations/administration";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import {
  adminResource,
  adminClientConfig,
  adminRequest,
  createAdminMcp,
  AdminFailure,
} from "@nora/admin-core";
const resource = adminResource.parse(process.env.NORA_ADMIN_RESOURCE),
  catalog = process.argv.includes("--catalog");
const client = catalog
  ? null
  : await adminClientConfig(
      process.env.NORA_ADMIN_CLIENT_FILE ?? "/etc/nora/local-admin-client.json",
    );
serveStdio(() =>
  createAdminMcp(
    resource,
    (method, args) => {
      if (!client) throw new AdminFailure("DENIED");
      return adminRequest(client, resource, method, args);
    },
    {
      caddy: caddyAdminChange,
      ufw: ufwAdminChange,
      automations: taskAdminChange,
    }[resource],
  ),
);
