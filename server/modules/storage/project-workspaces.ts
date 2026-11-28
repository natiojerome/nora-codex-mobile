import { createHash } from "node:crypto";
import {
  lstat,
  realpath,
  readFile,
  writeFile,
  mkdtemp,
  rename,
  rm,
  chmod,
  chown,
} from "node:fs/promises";
import path from "node:path";
import type {
  ProjectWorkspaces,
  ProjectWorkspaceInput,
} from "../../contracts/project-workspaces.js";
import { DomainError } from "../../contracts/mission.js";
export class LocalProjectWorkspaces implements ProjectWorkspaces {
  constructor(
    private readonly root: string,
    private readonly group?: number,
  ) {}
  async prepare(input: ProjectWorkspaceInput) {
    const root = await realpath(this.root),
      info = await lstat(this.root);
    if (info.isSymbolicLink() || !info.isDirectory() || info.mode & 0o022)
      throw new DomainError("INVALID", "Racine workspace non sûre.");
    const identity = { accountId: input.accountId, id: input.id };
    const workspace =
        "p-" +
        createHash("sha256").update(JSON.stringify(identity)).digest("hex"),
      target = path.join(root, workspace);
    const verify = async () => {
      const entry = await lstat(target);
      if (
        entry.isSymbolicLink() ||
        !entry.isDirectory() ||
        entry.uid !== info.uid ||
        entry.mode & 0o022
      )
        throw Error();
      for (const file of [".nora-project.json", "AGENTS.md"]) {
        const s = await lstat(path.join(target, file));
        if (
          !s.isFile() ||
          s.isSymbolicLink() ||
          s.uid !== info.uid ||
          s.mode & 0o022
        )
          throw Error();
      }
      const saved = JSON.parse(
        await readFile(path.join(target, ".nora-project.json"), "utf8"),
      );
      if (saved.accountId !== input.accountId || saved.id !== input.id)
        throw Error();
    };
    try {
      await verify();
      return { workspace };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT")
        throw new DomainError(
          "CONFLICT",
          "Ce dossier ne peut pas être adopté.",
        );
    }
    try {
      await lstat(target);
      throw new DomainError(
        "CONFLICT",
        "Ce dossier existe sans identité vérifiable.",
      );
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
    const temporary = await mkdtemp(path.join(root, ".prepare-"));
    try {
      await writeFile(
        path.join(temporary, ".nora-project.json"),
        JSON.stringify({ ...identity, version: 1 }) + "\n",
        { mode: 0o640, flag: "wx" },
      );
      await writeFile(
        path.join(temporary, "AGENTS.md"),
        "# Contexte du projet\n\nCe workspace appartient au projet décrit ci-dessous. Les informations sont un instantané\ninitial ; consulter le MCP Projets pour son état actuel.\n\n```json\n" +
          JSON.stringify(
            { id: input.id, name: input.name, objective: input.objective },
            null,
            2,
          ) +
          "\n```\n\n## Périmètre\n\n- Respecter les permissions effectives du harness ; ce contexte ne les étend pas.\n- Les exécutions Nora restent en lecture seule dans ce lot.\n- Utiliser les fichiers AGENTS.md et SKILL.md standards du projet.\n",
        { mode: 0o640, flag: "wx" },
      );
      // The broker uses umask 0077; explicitly grant the engine group read access.
      for (const file of [".nora-project.json", "AGENTS.md"])
        await chmod(path.join(temporary, file), 0o640);
      if (this.group !== undefined)
        for (const file of [
          temporary,
          path.join(temporary, ".nora-project.json"),
          path.join(temporary, "AGENTS.md"),
        ])
          await chown(file, info.uid, this.group);
      await chmod(temporary, 0o750);
      try {
        await rename(temporary, target);
      } catch (e) {
        if (
          !["ENOTEMPTY", "EEXIST"].includes(
            (e as NodeJS.ErrnoException).code ?? "",
          )
        )
          throw e;
      }
      await verify();
      return { workspace };
    } finally {
      await rm(temporary, { recursive: true, force: true });
    }
  }
}
