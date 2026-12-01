import { opendir } from "node:fs/promises";
import type { Engine } from "../../contracts/ports.js";
import { DomainError } from "../../contracts/mission.js";
// Closed, shipped script catalogue. No user command/path/environment or file content.
export const executeAutomationScript = async (
  input: Pick<
    Parameters<Engine["execute"]>[0],
    "directory" | "signal" | "onEvent"
  > & {
    mission: Pick<
      Parameters<Engine["execute"]>[0]["mission"],
      "scriptId" | "policy"
    >;
  },
): Promise<string> => {
  if (
    input.mission.scriptId !== "workspace-summary" ||
    input.mission.policy !== "read-only"
  )
    throw new DomainError("UNSUPPORTED", "Script non autorisé.");
  input.signal.throwIfAborted();
  const dir = await opendir(input.directory);
  let files = 0,
    folders = 0,
    links = 0,
    other = 0,
    scanned = 0,
    truncated = false;
  try {
    for await (const entry of dir) {
      input.signal.throwIfAborted();
      if (scanned >= 1000) {
        truncated = true;
        break;
      }
      scanned++;
      if (entry.isSymbolicLink()) links++;
      else if (entry.isDirectory()) folders++;
      else if (entry.isFile()) files++;
      else other++;
    }
  } finally {
    await dir.close().catch(() => {});
  }
  const result = {
    script: "workspace-summary",
    scanned,
    files,
    folders,
    links,
    other,
    truncated,
    recursive: false,
  };
  input.signal.throwIfAborted();
  await input.onEvent("script.completed", result);
  return (
    "Résumé du dossier : " +
    files +
    " fichier" +
    (files > 1 ? "s" : "") +
    ", " +
    folders +
    " dossier" +
    (folders > 1 ? "s" : "") +
    ", " +
    links +
    " lien" +
    (links > 1 ? "s" : "") +
    " non suivi" +
    (links > 1 ? "s" : "") +
    "." +
    (other ? " " + other + " autre(s) entrée(s)." : "") +
    (truncated
      ? " Comptage limité aux 1 000 premières entrées."
      : " Premier niveau uniquement.")
  );
};
