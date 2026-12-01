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
  readdir,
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
    private readonly profileUid?: number,
    private readonly legacyUid?: number,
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
        ![info.uid, this.profileUid ?? info.uid].includes(entry.uid) ||
        entry.mode & 0o022
      )
        throw Error();
      for (const file of [".nora-project.json", "AGENTS.md"]) {
        const s = await lstat(path.join(target, file));
        if (
          !s.isFile() ||
          s.isSymbolicLink() ||
          !(file === ".nora-project.json"
            ? s.uid === info.uid
            : [info.uid, this.profileUid ?? info.uid].includes(s.uid)) ||
          s.mode & 0o022
        )
          throw Error();
      }
      const saved = JSON.parse(
        await readFile(path.join(target, ".nora-project.json"), "utf8"),
      );
      if (saved.accountId !== input.accountId || saved.id !== input.id)
        throw Error();
      if (
        this.group !== undefined &&
        this.profileUid !== undefined &&
        (entry.gid !== this.group || entry.uid !== this.profileUid)
      ) {
        const migrate = async (folder: string) => {
          for (const child of await readdir(folder, { withFileTypes: true })) {
            const file = path.join(folder, child.name),
              entry = await lstat(file);
            if (entry.isSymbolicLink()) continue;
            if (entry.isDirectory()) await migrate(file);
            const reserved =
              file === path.join(target, "AGENTS.md") ||
              file === path.join(target, ".agents") ||
              file.startsWith(path.join(target, ".agents") + path.sep);
            if (file === path.join(target, ".nora-project.json"))
              await chown(file, info.uid, this.group!);
            else if (
              entry.uid === this.legacyUid ||
              (entry.uid === info.uid && reserved)
            )
              await chown(file, this.profileUid!, this.group!);
          }
          if (folder === target)
            await chown(folder, this.profileUid!, this.group!);
        };
        await migrate(target);
      }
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
          "\n```\n\n## Périmètre\n\n- Respecter les permissions effectives du harness ; ce contexte ne les étend pas.\n- Le mode effectif (lecture seule, écriture du projet ou YOLO) est fixé par Nora pour chaque mission. Ces instructions ne changent pas les permissions.\n- Utiliser les fichiers AGENTS.md et SKILL.md standards du projet.\n",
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
          await chown(
            file,
            this.profileUid !== undefined &&
              file !== path.join(temporary, ".nora-project.json")
              ? this.profileUid
              : info.uid,
            this.group,
          );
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
