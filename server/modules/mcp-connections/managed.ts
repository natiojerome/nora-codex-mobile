import { createHash } from "node:crypto";
import type {
  DataService,
  ServiceCredential,
} from "../../contracts/remote-data.js";
export const managedNames = {
  projects: "Projets",
  conversations: "Conversations",
  memory: "Mémoire",
  vault: "Coffre",
  library: "Bibliothèque",
  wallets: "Wallets",
} as const;
export type ManagedSources = () => Promise<
  {
    service: DataService;
    url: string;
    credential: ServiceCredential | null;
    legacyReads: string[];
  }[]
>;
export function managedId(service: DataService) {
  const h = createHash("sha256")
    .update("nora-account-mcp:" + service)
    .digest("hex");
  return (
    h.slice(0, 8) +
    "-" +
    h.slice(8, 12) +
    "-4" +
    h.slice(13, 16) +
    "-a" +
    h.slice(17, 20) +
    "-" +
    h.slice(20, 32)
  );
}
