import type { AgentTool } from "../../contracts/agent-tool.js";
import { ToolOutcomeUnknown } from "../../contracts/agent-tool.js";
import { DomainError } from "../../contracts/mission.js";
import type {
  McpContext,
  McpRuntimeTool,
} from "../../contracts/mcp-connections.js";
export class McpRuntimeClient {
  constructor(
    private readonly token: string,
    private readonly origin = "http://127.0.0.1:8788",
    private readonly transport: typeof fetch = fetch,
  ) {}
  private async request<T>(
    owner: string,
    path: string,
    body: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    const response = await this.transport(
      this.origin + "/internal/mcp/" + path,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + this.token,
          "X-Nora-Profile": owner,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.any([
          AbortSignal.timeout(24000),
          ...(signal ? [signal] : []),
        ]),
      },
    );
    const text = await response.text();
    if (text.length > 1100000) throw Error("MCP broker reply too large");
    const value = JSON.parse(text) as T & { error?: { code?: string } };
    if (!response.ok) throw Error(value.error?.code ?? "MCP_UNAVAILABLE");
    return value;
  }
  async tools(owner: string, context: McpContext): Promise<AgentTool[]> {
    let tools: McpRuntimeTool[];
    try {
      tools = (
        await this.request<{ items: McpRuntimeTool[] }>(owner, "catalog", {
          context,
        })
      ).items;
    } catch {
      throw new DomainError(
        "CONFLICT",
        "Les connexions MCP sont indisponibles. Vérifie leurs accès avant de relancer.",
      );
    }
    return tools.map((tool) => ({
      name: tool.name,
      displayName: tool.remoteName,
      connectionId: tool.connectionId,
      readOnly: tool.access === "read",
      description: tool.description,
      inputSchema: tool.inputSchema,
      call: async (args, execution) => {
        if (!execution) throw Error("Execution context required");
        try {
          return await this.request<Record<string, unknown>>(
            owner,
            "call",
            {
              connectionId: tool.connectionId,
              remoteName: tool.remoteName,
              digest: tool.digest,
              version: tool.version,
              context,
              arguments: args,
              callId: execution.callId,
            },
            execution.signal,
          );
        } catch (e) {
          if (
            tool.access === "write" &&
            (!(e instanceof Error) ||
              ![
                "MCP_DENIED",
                "MCP_CONFLICT",
                "MCP_NOT_FOUND",
                "MCP_INVALID",
                "MCP_AUTH_REQUIRED",
                "MCP_LIMIT",
                "MCP_UNAVAILABLE",
              ].includes(e.message))
          )
            throw new ToolOutcomeUnknown();
          return {
            isError: true,
            retryable: false,
            code: "MCP_UNAVAILABLE",
            message:
              "Outil MCP indisponible ou accès modifié. Ne pas répéter automatiquement cet appel.",
          };
        }
      },
    }));
  }
}
