/** Required application services; model tool grants remain independently configurable. */
export const requiredMcpServices = [
  "projects",
  "memory",
  "conversations",
] as const;
export const isRequiredMcpService = (service: string | undefined): boolean =>
  requiredMcpServices.some((name) => name === service);
