export interface LocalMcpModule {
  id: string;
  name: string;
  serverName: string;
  version: string;
  transport: "stdio";
  status: "not_exposed";
  exposed: false;
  description: string;
  toolDetails: { name: string; description: string; readOnly: boolean }[];
}
export interface LocalMcpCatalog {
  format: 1;
  discovery: "build-tools-list";
  items: LocalMcpModule[];
}
