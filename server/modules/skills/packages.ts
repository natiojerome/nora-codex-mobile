import {
  mkdir,
  lstat,
  realpath,
  readFile,
  writeFile,
  rename,
  chmod,
  chown,
  readdir,
} from "node:fs/promises";
import path from "node:path";
import type { WorkspaceResolver } from "../../contracts/ports.js";
import type { NativeSkills } from "../../contracts/skills.js";
import { SkillFailure } from "../../contracts/skills.js";
import { SetupFailure } from "../../contracts/engine-setup.js";
import type {
  SkillPackages,
  SkillPackageInput,
} from "../../contracts/skill-packages.js";
import { validatePackage, hash } from "./validate.js";
interface Receipt {
  digest: string;
  workspace: string;
  scope: string;
  name: string;
  inode: string | null;
  complete: boolean;
}
export class LocalSkillPackages implements SkillPackages {
  constructor(
    private readonly options: {
      home: string;
      state: string;
      workspaces: WorkspaceResolver;
      catalog: NativeSkills;
      mutate: <T>(work: () => Promise<T>) => Promise<T>;
      group?: number;
      uid?: number;
    },
  ) {}
  private async directory(
    directory: string,
    mode = 0o750,
    privateOwner?: number,
  ) {
    try {
      await mkdir(directory, { mode });
      await chmod(directory, mode);
      if (mode !== 0o700 && this.options.group !== undefined)
        await chown(
          directory,
          this.options.uid ?? process.getuid!(),
          this.options.group,
        );
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }
    const s = await lstat(directory);
    if (
      !s.isDirectory() ||
      s.isSymbolicLink() ||
      s.mode & 0o002 ||
      (s.mode & 0o020 && s.uid !== privateOwner)
    )
      throw new SkillFailure("INVALID");
  }
  private async destination(input: SkillPackageInput) {
    const cwd = await this.options.workspaces.resolve(input.workspace);
    if (input.scope === "installation") {
      const home = await realpath(this.options.home);
      if ((await lstat(this.options.home)).isSymbolicLink())
        throw new SkillFailure("INVALID");
      return path.join(home, "skills");
    }
    if (!/^p-[a-f0-9]{64}$/.test(input.workspace))
      throw new SkillFailure("INVALID");
    const marker = path.join(cwd, ".nora-project.json"),
      s = await lstat(marker);
    if (!s.isFile() || s.isSymbolicLink() || s.mode & 0o022)
      throw new SkillFailure("INVALID");
    const data = JSON.parse(await readFile(marker, "utf8"));
    if (!data.id || !data.accountId) throw new SkillFailure("INVALID");
    return path.join(cwd, ".agents", "skills");
  }
  async preview(input: SkillPackageInput) {
    try {
      await this.destination(input);
      return validatePackage(input).preview;
    } catch (e) {
      if (e instanceof SkillFailure) throw e;
      throw new SkillFailure("UNAVAILABLE");
    }
  }
  async install(
    input: SkillPackageInput & { operationId: string; digest: string },
  ) {
    if (
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
        input.operationId,
      )
    )
      throw new SkillFailure("INVALID");
    try {
      return await this.options.mutate(async () => {
        const { preview, files } = validatePackage(input);
        if (input.digest !== preview.digest) throw new SkillFailure("CONFLICT");
        const destination = await this.destination(input),
          target = path.join(destination, preview.name);
        await this.directory(this.options.state, 0o700);
        const stateInfo = await lstat(this.options.state);
        if (stateInfo.uid !== process.getuid?.() || stateInfo.mode & 0o077)
          throw new SkillFailure("INVALID");
        const receiptFile = path.join(
          this.options.state,
          input.operationId + ".json",
        );
        let receipt: Receipt | null = null;
        try {
          const s = await lstat(receiptFile);
          if (
            !s.isFile() ||
            s.isSymbolicLink() ||
            s.uid !== stateInfo.uid ||
            s.mode & 0o077
          )
            throw Error();
          receipt = JSON.parse(await readFile(receiptFile, "utf8")) as Receipt;
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code !== "ENOENT")
            throw new SkillFailure("OUTCOME_UNKNOWN");
        }
        if (
          receipt &&
          (receipt.digest !== preview.digest ||
            receipt.workspace !== input.workspace ||
            receipt.scope !== input.scope ||
            receipt.name !== preview.name)
        )
          throw new SkillFailure("CONFLICT");
        const save = async (value: Receipt) => {
          const tmp = receiptFile + ".tmp";
          await writeFile(tmp, JSON.stringify(value) + "\n", {
            mode: 0o600,
            flag: "w",
          });
          await rename(tmp, receiptFile);
          receipt = value;
        };
        if (!receipt) {
          const listed = await this.options.catalog.list(input.workspace);
          if (listed.truncated)
            throw new SkillFailure("UNSUPPORTED", [
              "Le catalogue est trop volumineux pour vérifier tous les noms existants.",
            ]);
          if (listed.items.some((s) => s.name === preview.name))
            throw new SkillFailure("ALREADY_EXISTS");
          // Parent directories are fixed by the harness, never by imported paths.
          if (input.scope === "project")
            await this.directory(path.dirname(destination));
          const homeInfo =
            input.scope === "installation"
              ? await lstat(this.options.home)
              : null;
          await this.directory(
            destination,
            0o750,
            homeInfo && !(homeInfo.mode & 0o077) ? homeInfo.uid : undefined,
          );
          try {
            await lstat(target);
            throw new SkillFailure("ALREADY_EXISTS");
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
          }
          await save({
            digest: preview.digest,
            workspace: input.workspace,
            scope: input.scope,
            name: preview.name,
            inode: null,
            complete: false,
          });
        }
        if (!receipt!.inode) {
          // Only an absent target may be reserved after an interrupted intent write.
          try {
            await mkdir(target, { mode: 0o700 });
          } catch {
            throw new SkillFailure("OUTCOME_UNKNOWN");
          }
          await save({ ...receipt!, inode: String((await lstat(target)).ino) });
        }
        const entry = await lstat(target);
        if (
          entry.isSymbolicLink() ||
          !entry.isDirectory() ||
          String(entry.ino) !== receipt!.inode
        )
          throw new SkillFailure("OUTCOME_UNKNOWN");
        // Refuse unexpected entries or changed bytes before completing an interrupted reservation.
        const expected = new Set(files.map((f) => f.path));
        const walk = async (dir: string, prefix = "") => {
          for (const name of await readdir(dir)) {
            const relative = prefix + name,
              absolute = path.join(dir, name),
              s = await lstat(absolute);
            if (s.isSymbolicLink()) throw new SkillFailure("OUTCOME_UNKNOWN");
            if (s.isDirectory()) {
              if (![...expected].some((p) => p.startsWith(relative + "/")))
                throw new SkillFailure("OUTCOME_UNKNOWN");
              await walk(absolute, relative + "/");
            } else if (!s.isFile() || !expected.has(relative))
              throw new SkillFailure("OUTCOME_UNKNOWN");
          }
        };
        await walk(target);
        for (const file of files) {
          try {
            const found = await readFile(path.join(target, file.path));
            if (!found.equals(file.bytes))
              throw new SkillFailure("OUTCOME_UNKNOWN");
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
            if (receipt!.complete) throw new SkillFailure("OUTCOME_UNKNOWN");
          }
        }
        // SKILL.md is published last, after all resources have been verified/written.
        for (const file of [
          ...files.filter((f) => f.path !== "SKILL.md"),
          ...files.filter((f) => f.path === "SKILL.md"),
        ]) {
          const segments = file.path.split("/");
          let dir = target;
          for (const segment of segments.slice(0, -1)) {
            dir = path.join(dir, segment);
            await this.directory(dir, 0o750);
          }
          const filename = path.join(target, file.path);
          try {
            await writeFile(filename, file.bytes, { mode: 0o640, flag: "wx" });
            await chmod(filename, 0o640);
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
          }
        }
        const permissions = async (dir: string) => {
          for (const name of await readdir(dir)) {
            const f = path.join(dir, name),
              s = await lstat(f);
            if (s.isSymbolicLink()) throw new SkillFailure("OUTCOME_UNKNOWN");
            if (s.isDirectory()) await permissions(f);
            if (this.options.group !== undefined)
              await chown(f, this.options.uid ?? entry.uid, this.options.group);
            await chmod(f, s.isDirectory() ? 0o750 : 0o640);
          }
          if (this.options.group !== undefined)
            await chown(dir, this.options.uid ?? entry.uid, this.options.group);
          await chmod(dir, 0o750);
        };
        if (!receipt!.complete) {
          await permissions(target);
          await save({ ...receipt!, complete: true });
        }
        let listed;
        try {
          listed = await this.options.catalog.list(input.workspace);
        } catch {
          throw new SkillFailure("OUTCOME_UNKNOWN");
        }
        if (
          !listed.items.some(
            (s) =>
              s.name === preview.name &&
              s.id === hash(path.join(target, "SKILL.md")),
          )
        )
          throw new SkillFailure("OUTCOME_UNKNOWN");
        return {
          name: preview.name,
          digest: preview.digest,
          installed: true as const,
        };
      });
    } catch (e) {
      if (e instanceof SkillFailure) throw e;
      if (e instanceof SetupFailure && e.code === "BUSY_RUNS")
        throw new SkillFailure("BUSY_RUNS");
      throw new SkillFailure("OUTCOME_UNKNOWN");
    }
  }
}
