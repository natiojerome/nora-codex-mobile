export interface AgentTool {
  name: string;
  displayName?: string;
  connectionId?: string;
  service?: string;
  revision?: string;
  readOnly?: boolean;
  externalEffects?: boolean;
  /** Application control only; never included in the model-facing schema. */
  handoff?(result: Record<string, unknown>): boolean;
  auditTarget?(
    args: Record<string, unknown>,
  ): { connectionId?: string; tool: string } | undefined;
  description: string;
  inputSchema: Record<string, unknown>;
  call(
    args: Record<string, unknown>,
    context?: { callId: string; signal?: AbortSignal },
  ): Promise<Record<string, unknown>>;
}

export class ToolOutcomeUnknown extends Error {
  constructor() {
    super("EXTERNAL_TOOL_OUTCOME_UNKNOWN");
  }
}
