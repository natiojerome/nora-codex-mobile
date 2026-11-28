export interface McpPolicyState {
  projectTools: boolean;
  memoryTools: boolean;
}
export interface McpPolicy {
  status(): Promise<McpPolicyState>;
  save(projectTools?: boolean, memoryTools?: boolean): Promise<McpPolicyState>;
}
