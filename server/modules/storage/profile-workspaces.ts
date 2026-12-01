import type { WorkspaceResolver } from "../../contracts/ports.js";
import type { ProjectWorkspaces } from "../../contracts/project-workspaces.js";
import { readFile, lstat } from "node:fs/promises";
import path from "node:path";
export class ProfileWorkspaces implements WorkspaceResolver {
  constructor(
    private readonly base: WorkspaceResolver,
    private readonly projects: ProjectWorkspaces,
    private readonly accountId: string,
    private readonly legacy: boolean,
  ) {}
  async resolve(name: string) {
    if (name === "demo") {
      if (this.legacy) return this.base.resolve(name);
      const p = await this.projects.prepare({
        id: this.accountId,
        accountId: this.accountId,
        name: "Espace personnel",
        objective: "Espace personnel du profil Nora.",
      });
      return this.base.resolve(p.workspace);
    }
    const folder = await this.base.resolve(name),
      file = path.join(folder, ".nora-project.json"),
      info = await lstat(file);
    if (
      !info.isFile() ||
      info.isSymbolicLink() ||
      info.mode & 0o022 ||
      info.uid !== process.getuid?.()
    )
      throw Error("Invalid workspace identity");
    const marker = JSON.parse(await readFile(file, "utf8"));
    if (marker.accountId !== this.accountId) throw Error("Foreign workspace");
    return folder;
  }
}
