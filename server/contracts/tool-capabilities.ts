import type { McpContext } from "./mcp-connections.js";
export const specialistServices = [
  "billing",
  "mail",
  "github",
  "hetzner",
  "ovhcloud",
  "search",
  "memory",
  "projects",
  "library",
  "wallets",
  "conversations",
  "vault",
  "whatsapp",
  "caddy",
  "ufw",
  "automations",
] as const;
export interface ToolGrant {
  access: "read" | "write";
  name: string;
  revision: string;
  service: string;
}
export type ResolveToolGrants = (
  owner: string,
  context: McpContext,
  historicalOnly: boolean,
) => Promise<ToolGrant[]>;
export type ValidateToolArguments = (
  schema: Record<string, unknown>,
  input: Record<string, unknown>,
) => { valid: boolean; errors: string[] };
