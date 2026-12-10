import type { ExecutionPolicy } from "./mission.js";
export interface McpToolInfo {
  name: string;
  description: string;
  readOnly: boolean | null;
  digest: string;
  access: "read" | "write" | null;
  alias: string;
}
export interface McpConnectionView {
  required?: boolean;
  managedService?: import("./remote-data.js").DataService;
  configured?: boolean;
  id: string;
  name: string;
  url: string;
  auth: "none" | "bearer" | "oauth";
  clientId: string | null;
  version: number;
  enabled: boolean;
  projectIds: string[] | null;
  status: "disconnected" | "connected" | "auth_required" | "error";
  error: string | null;
  tools: number;
  allowedTools: number;
  truncated: boolean;
  checkedAt: string | null;
}
export interface McpConnectionDetail extends McpConnectionView {
  toolDetails: McpToolInfo[];
}
export interface McpCreate {
  operationId: string;
  name: string;
  url: string;
  auth: "none" | "bearer" | "oauth";
  token?: string | undefined;
  clientId?: string | undefined;
}
export interface McpEdit {
  expectedVersion: number;
  auth?: "none" | "bearer" | "oauth" | undefined;
  clientId?: string | null | undefined;
  name?: string | undefined;
  enabled?: boolean | undefined;
  projectIds?: string[] | null | undefined;
  token?: string | undefined;
  grants?:
    { name: string; digest: string; access: "read" | "write" }[] | undefined;
}
export interface McpContext {
  projectId: string | null;
  policy: ExecutionPolicy;
}
export interface McpRuntimeTool {
  service?: string;
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  connectionId: string;
  remoteName: string;
  digest: string;
  version: number;
  access: "read" | "write";
  managedService?: import("./remote-data.js").DataService;
}
export interface McpConnections {
  bindSecret?(
    id: string,
    expectedVersion: number,
    reference: string,
    projectId: string | null,
  ): Promise<void>;
  list(catalog?: boolean): Promise<{
    items: (McpConnectionView | McpConnectionDetail)[];
    truncated: boolean;
  }>;
  read(id: string): Promise<McpConnectionDetail>;
  create(input: McpCreate): Promise<McpConnectionDetail>;
  edit(id: string, input: McpEdit): Promise<McpConnectionDetail>;
  remove(id: string, version: number): Promise<{ status: "deleted" }>;
  refresh(
    id: string,
    version: number,
    authorize?: boolean,
  ): Promise<McpConnectionDetail & { authorizationUrl?: string }>;
  finish(input: {
    state: string;
    code?: string | undefined;
    error?: string | undefined;
    iss?: string | undefined;
  }): Promise<{ connectionId: string }>;
  catalog(context: McpContext): Promise<McpRuntimeTool[]>;
  call(input: {
    signal?: AbortSignal | undefined;
    connectionId: string;
    remoteName: string;
    digest: string;
    version: number;
    context: McpContext;
    callId: string;
    arguments: Record<string, unknown>;
  }): Promise<Record<string, unknown>>;
}
export class McpConnectionFailure extends Error {
  constructor(
    readonly code:
      | "INVALID"
      | "NOT_FOUND"
      | "CONFLICT"
      | "AUTH_REQUIRED"
      | "UNAVAILABLE"
      | "OUTCOME_UNKNOWN"
      | "LIMIT"
      | "DENIED"
      | "REQUIRED"
      | "OAUTH_EXPIRED",
  ) {
    super(code);
  }
}
