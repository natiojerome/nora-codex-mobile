import type { Mission } from "./mission.js";
export interface Lookup {
  mode: "search" | "today" | "files";
  q?: string | undefined;
  project?: string | undefined;
  status?: string | undefined;
  since?: string | undefined;
  until?: string | undefined;
  file?: string | undefined;
  archive?: string | undefined;
  before?: string | undefined;
}
export interface Overview {
  receipt(key: string): Promise<{
    status: "unknown" | "processing" | "accepted";
    mission?: Mission;
  }>;
  revision(session: string): Promise<{ revision: string }>;
  find(query: Lookup): Promise<unknown>;
  health(): Promise<unknown>;
}
