export interface LocalMcpModule {
  id: string;
  resource: "caddy" | "ufw" | "automations";
  name: string;
  serverName: string;
  version: string;
  transport: "stdio";
  status:
    "not_exposed" | "connected" | "degraded" | "not_authorized" | "unavailable";
  exposed: boolean;
  description: string;
  toolDetails: {
    name: string;
    description: string;
    readOnly: boolean;
    inputSchema: Record<string, unknown>;
    digest: string;
    access?: "read" | "write" | null;
  }[];
}
export interface LocalMcpCatalog {
  format: 1;
  discovery: "build-tools-list";
  items: LocalMcpModule[];
}
