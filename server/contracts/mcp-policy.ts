export interface McpPolicy {
  status(): Promise<{ projectTools: boolean }>;
  save(projectTools: boolean): Promise<{ projectTools: boolean }>;
}
