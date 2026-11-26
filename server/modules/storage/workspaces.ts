import { realpath, stat } from "node:fs/promises";
import path from "node:path";
import { DomainError } from "../../contracts/mission.js";
import type { WorkspaceResolver } from "../../contracts/ports.js";
export class LocalWorkspaces implements WorkspaceResolver {
  constructor(private readonly root: string) {}
  async resolve(name: string) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(name))
      throw new DomainError("INVALID", "Identifiant de workspace invalide.");
    const root = await realpath(this.root);
    let target: string;
    try {
      target = await realpath(path.join(root, name));
      if (!(await stat(target)).isDirectory()) throw Error();
    } catch {
      throw new DomainError("NOT_FOUND", "Workspace introuvable.");
    }
    if (!target.startsWith(root + path.sep))
      throw new DomainError(
        "INVALID",
        "Le workspace doit rester dans le répertoire autorisé.",
      );
    return target;
  }
}
