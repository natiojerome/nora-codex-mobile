import {
  mkdir,
  lstat,
  realpath,
  readdir,
  open,
  rename,
  chmod,
  chown,
  rm,
} from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { SkillFailure, type NativeSkills } from "../../contracts/skills.js";
import type {
  SkillArchive,
  SkillArchiveContent,
  SkillArchiveItem,
  SkillArchiveLocation,
  SkillArchivePublication,
} from "../../contracts/skill-archive.js";
import type { WorkspaceResolver } from "../../contracts/ports.js";
import { libraryCanonical, libraryHash } from "../../core/library.js";
import { validatePackage, hash } from "./validate.js";
const absent = libraryHash("null");
type Context = SkillArchiveLocation & { workspace: string; root: string };
const receiptSchema = z.strictObject({
  fingerprint: z.string(),
  previous: z.string(),
  phase: z.enum(["started", "done"]),
});
export class LocalSkillArchive implements SkillArchive {
  constructor(
    private readonly options: {
      home: string;
      state: string;
      workspaces: WorkspaceResolver;
      owned: () => Promise<{ workspace: string; projectId: string }[]>;
      accountId: string;
      catalog: NativeSkills;
      uid: number;
      gid: number;
      publish: (
        workspace: string,
        canonical: string,
        enabled: boolean,
        change: () => Promise<SkillArchivePublication>,
      ) => Promise<void>;
    },
  ) {}
  private async editContext(workspace: string, id: string) {
    const item = (await this.options.catalog.list(workspace)).items.find(
      (i) => i.id === id,
    );
    if (!item || !["user", "repo"].includes(item.scope))
      throw new SkillFailure("UNSUPPORTED");
    const contexts = await this.contexts();
    const c = contexts.find(
      (c) =>
        (c.placement === "installation" || c.workspace === workspace) &&
        hash(path.join(c.root, item.name, "SKILL.md")) === id,
    );
    if (!c) throw new SkillFailure("UNSUPPORTED");
    return { ...c, name: item.name };
  }
  async editContent(workspace: string, id: string) {
    const content = await this.options.catalog.content!(workspace, id);
    let c: Context;
    try {
      c = await this.editContext(workspace, id);
    } catch (e) {
      if (e instanceof SkillFailure && e.code === "UNSUPPORTED")
        return { ...content, editable: false };
      throw e;
    }
    const current = await this.capture(c);
    if (!current) throw new SkillFailure("NOT_FOUND");
    if (
      Buffer.from(
        current.files.find((f) => f.path === "SKILL.md")!.base64,
        "base64",
      ).toString("utf8") !== content.markdown
    )
      throw new SkillFailure("CONFLICT");
    return { ...content, editable: true, revision: current.fingerprint };
  }
  async updateContent(input: {
    workspace: string;
    id: string;
    markdown: string;
    revision: string;
    operationId: string;
  }) {
    const c = await this.editContext(input.workspace, input.id),
      current = await this.capture(c);
    if (!current) throw new SkillFailure("NOT_FOUND");
    const files = current.files.map((f) =>
      f.path === "SKILL.md"
        ? { ...f, base64: Buffer.from(input.markdown).toString("base64") }
        : f,
    );
    await this.restore({
      ...current,
      files,
      operationId: input.operationId,
      expectedFingerprint: input.revision,
    });
    return this.editContent(input.workspace, input.id);
  }
  workspaces() {
    return this.options.owned();
  }
  private key(c: SkillArchiveLocation) {
    return c.placement + ":" + (c.projectId ? c.projectId + ":" : "") + c.name;
  }
  private async directory(folder: string) {
    const s = await lstat(folder);
    if (
      !s.isDirectory() ||
      s.isSymbolicLink() ||
      s.mode & 0o022 ||
      (await realpath(folder)) !== folder
    )
      throw new SkillFailure("INVALID");
    return s;
  }
  private async contexts(): Promise<Context[]> {
    const personal = await this.options.workspaces.resolve("demo"),
      home = await realpath(this.options.home);
    if (home !== this.options.home) throw new SkillFailure("INVALID");
    const result: Context[] = [
      {
        placement: "installation",
        name: "",
        workspace: "demo",
        root: path.join(home, "skills"),
      },
      {
        placement: "personal",
        name: "",
        workspace: "demo",
        root: path.join(personal, ".agents", "skills"),
      },
    ];
    for (const p of await this.options.owned()) {
      if (p.projectId === this.options.accountId) continue;
      const cwd = await this.options.workspaces.resolve(p.workspace);
      result.push({
        placement: "project",
        projectId: p.projectId,
        name: "",
        workspace: p.workspace,
        root: path.join(cwd, ".agents", "skills"),
      });
    }
    return result;
  }
  private async context(input: SkillArchiveLocation) {
    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.name) ||
      input.name.length > 64 ||
      (input.placement !== "project" && input.projectId)
    )
      throw new SkillFailure("INVALID");
    const c = (await this.contexts()).find(
      (c) => c.placement === input.placement && c.projectId === input.projectId,
    );
    if (!c) throw new SkillFailure("NOT_FOUND");
    return { ...c, name: input.name };
  }
  private async bytes(filename: string, max: number) {
    const fd = await open(filename, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      const before = await fd.stat({ bigint: true });
      if (
        !before.isFile() ||
        before.nlink !== 1n ||
        before.size > BigInt(max) ||
        (await realpath("/proc/self/fd/" + fd.fd)) !== filename
      )
        throw new SkillFailure("INVALID");
      const bytes = await fd.readFile();
      const after = await fd.stat({ bigint: true });
      if (
        bytes.length > max ||
        before.ino !== after.ino ||
        before.mtimeNs !== after.mtimeNs ||
        before.ctimeNs !== after.ctimeNs
      )
        throw new SkillFailure("CONFLICT");
      return { bytes, executable: !!(Number(before.mode) & 0o111) };
    } finally {
      await fd.close();
    }
  }
  private async content(folder: string) {
    const files: { path: string; base64: string }[] = [],
      executablePaths: string[] = [];
    let total = 0;
    const walk = async (dir: string, prefix = "") => {
      const stamp = await this.directory(dir);
      const names = (await readdir(dir)).sort();
      for (const name of names) {
        if (
          !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name) ||
          name === "." ||
          name === ".."
        )
          throw new SkillFailure("INVALID");
        const relative = prefix + name;
        if (relative.length > 240) throw new SkillFailure("INVALID");
        const filename = path.join(dir, name),
          s = await lstat(filename);
        if (s.isSymbolicLink()) throw new SkillFailure("INVALID");
        if (s.isDirectory()) await walk(filename, relative + "/");
        else {
          const read = await this.bytes(filename, 262144);
          total += read.bytes.length;
          if (total > 524288 || files.length >= 32)
            throw new SkillFailure("UNSUPPORTED");
          files.push({ path: relative, base64: read.bytes.toString("base64") });
          if (read.executable) executablePaths.push(relative);
        }
      }
      const after = await lstat(dir);
      if (
        after.ino !== stamp.ino ||
        after.mtimeMs !== stamp.mtimeMs ||
        after.ctimeMs !== stamp.ctimeMs
      )
        throw new SkillFailure("CONFLICT");
    };
    await walk(folder);
    files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    executablePaths.sort();
    return { files, executablePaths };
  }
  private async capture(c: Context): Promise<SkillArchiveContent | null> {
    try {
      await this.directory(path.dirname(c.root));
      await this.directory(c.root);
      await this.directory(path.join(c.root, c.name));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
    const catalog = await this.options.catalog.list(c.workspace);
    if (catalog.truncated) throw new SkillFailure("UNSUPPORTED");
    const current = catalog.items.find(
      (i) => i.id === hash(path.join(c.root, c.name, "SKILL.md")),
    );
    if (!current) throw new SkillFailure("UNAVAILABLE");
    const content = await this.content(path.join(c.root, c.name));
    const validated = validatePackage({
      workspace: c.workspace,
      scope: c.placement === "installation" ? "installation" : "project",
      files: content.files,
    });
    if (validated.preview.name !== c.name) throw new SkillFailure("INVALID");
    const enabled = (await this.options.catalog.list(c.workspace)).items.find(
      (i) => i.id === current.id,
    )?.enabled;
    if (enabled !== current.enabled) throw new SkillFailure("CONFLICT");
    const value = {
      placement: c.placement,
      ...(c.projectId ? { projectId: c.projectId } : {}),
      name: c.name,
      key: this.key(c),
      enabled,
      ...content,
    };
    return { ...value, fingerprint: libraryHash(libraryCanonical(value)) };
  }
  async inventory() {
    const result: SkillArchiveItem[] = [];
    for (const c of await this.contexts()) {
      let names: string[];
      try {
        await this.directory(c.root);
        names = await readdir(c.root);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") continue;
        throw e;
      }
      for (const name of names.sort()) {
        // Engine-owned bundled skills remain installed by their package, not copied from the account.
        if (c.placement === "installation" && name === ".system") continue;
        const current = await this.capture({ ...c, name });
        if (!current) throw new SkillFailure("CONFLICT");
        const { files: _, ...item } = current;
        void _;
        result.push(item);
        if (result.length > 256) throw new SkillFailure("UNSUPPORTED");
      }
    }
    return result;
  }
  async export(key: string) {
    const parts = key.split(":");
    const placement = z
      .enum(["installation", "personal", "project"])
      .parse(parts[0]);
    if (parts.length !== (placement === "project" ? 3 : 2))
      throw new SkillFailure("INVALID");
    const projectId =
      placement === "project" ? z.uuid().parse(parts[1]) : undefined;
    const name = parts.at(-1)!;
    const current = await this.capture(
      await this.context({ placement, projectId, name }),
    );
    if (!current) throw new SkillFailure("NOT_FOUND");
    return current;
  }
  private validate(input: Parameters<SkillArchive["inspect"]>[0], c: Context) {
    const validated = validatePackage({
      workspace: c.workspace,
      scope: c.placement === "installation" ? "installation" : "project",
      files: input.files,
    });
    if (
      validated.preview.name !== input.name ||
      input.executablePaths.some(
        (p) => !input.files.some((f) => f.path === p),
      ) ||
      new Set(input.executablePaths).size !== input.executablePaths.length
    )
      throw new SkillFailure("INVALID");
    const sorted = validated.files.sort((a, b) =>
      a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
    );
    const files = sorted.map((f) => ({
      path: f.path,
      base64: f.bytes.toString("base64"),
    }));
    const value = {
      placement: c.placement,
      ...(c.projectId ? { projectId: c.projectId } : {}),
      name: c.name,
      key: this.key(c),
      enabled: input.enabled,
      files,
      executablePaths: [...input.executablePaths].sort(),
    };
    return {
      files: validated.files,
      fingerprint: libraryHash(libraryCanonical(value)),
    };
  }
  async inspect(input: Parameters<SkillArchive["inspect"]>[0]) {
    const c = await this.context(input),
      desired = this.validate(input, c),
      current = await this.capture(c);
    return {
      fingerprint: current?.fingerprint ?? absent,
      action: !current
        ? ("create" as const)
        : current.fingerprint === desired.fingerprint
          ? ("same" as const)
          : ("conflict" as const),
    };
  }
  private async save(filename: string, value: unknown) {
    const temporary = filename + ".tmp-" + randomUUID(),
      fd = await open(
        temporary,
        constants.O_WRONLY |
          constants.O_CREAT |
          constants.O_EXCL |
          constants.O_NOFOLLOW,
        0o600,
      );
    try {
      await fd.writeFile(JSON.stringify(value));
      await fd.sync();
    } finally {
      await fd.close();
    }
    await rename(temporary, filename);
    const dir = await open(
      path.dirname(filename),
      constants.O_RDONLY | constants.O_DIRECTORY,
    );
    try {
      await dir.sync();
    } finally {
      await dir.close();
    }
  }
  async restore(input: Parameters<SkillArchive["restore"]>[0]) {
    z.uuid().parse(input.operationId);
    const c = await this.context(input),
      desired = this.validate(input, c),
      target = path.join(c.root, c.name);
    await this.options.publish(
      c.workspace,
      path.join(target, "SKILL.md"),
      input.enabled,
      async () => {
        await mkdir(this.options.state, { recursive: true, mode: 0o700 });
        const state = await this.directory(this.options.state);
        if (state.uid !== process.getuid!() || state.mode & 0o077)
          throw new SkillFailure("INVALID");
        const receiptFile = path.join(
          this.options.state,
          input.operationId + ".json",
        );
        const requestHash = libraryHash(
          libraryCanonical({
            placement: c.placement,
            projectId: c.projectId ?? null,
            name: c.name,
            desired: desired.fingerprint,
            previous: input.expectedFingerprint,
          }),
        );
        let receipt: z.infer<typeof receiptSchema> | undefined;
        try {
          receipt = receiptSchema.parse(
            JSON.parse(
              (await this.bytes(receiptFile, 16384)).bytes.toString("utf8"),
            ),
          );
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
        }
        if (receipt && receipt.fingerprint !== requestHash)
          throw new SkillFailure("CONFLICT");
        const current = await this.capture(c);
        if (receipt?.phase === "done") {
          if (current?.fingerprint !== desired.fingerprint)
            throw new SkillFailure("CONFLICT");
          return {
            rollback: async () => undefined,
            commit: async () => undefined,
          };
        }
        if (
          !receipt &&
          (current?.fingerprint ?? absent) !== input.expectedFingerprint
        )
          throw new SkillFailure("CONFLICT");
        if (!receipt) {
          receipt = {
            fingerprint: requestHash,
            previous: input.expectedFingerprint,
            phase: "started",
          };
          await this.save(receiptFile, receipt);
        }
        // Staging is a sibling of skills, so incomplete files never enter discovery.
        const parent = path.dirname(c.root);
        if (c.placement !== "installation") {
          try {
            await this.directory(parent);
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
            await this.directory(path.dirname(parent));
            await mkdir(parent, { mode: 0o750 });
            await chown(parent, this.options.uid, this.options.gid);
            await chmod(parent, 0o750);
          }
        }
        await this.directory(parent);
        const stage = path.join(parent, ".library-stage-" + input.operationId),
          backup = path.join(parent, ".library-before-" + input.operationId);
        const exists = async (p: string) => {
          try {
            await this.directory(p);
            return true;
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code === "ENOENT") return false;
            throw e;
          }
        };
        const matches = async (p: string) => {
          const contents = await this.content(p);
          return (
            libraryCanonical(contents.files) ===
              libraryCanonical(
                desired.files.map((f) => ({
                  path: f.path,
                  base64: f.bytes.toString("base64"),
                })),
              ) &&
            libraryCanonical(contents.executablePaths.sort()) ===
              libraryCanonical([...input.executablePaths].sort())
          );
        };
        const targetExists = await exists(target),
          alreadyPublished = targetExists && (await matches(target));
        if (!alreadyPublished) {
          if (current && current.fingerprint !== receipt.previous)
            throw new SkillFailure("CONFLICT");
          if (
            !targetExists &&
            receipt.previous !== absent &&
            !(await exists(backup))
          )
            throw new SkillFailure("OUTCOME_UNKNOWN");
          if (await exists(stage)) {
            if (!(await matches(stage))) {
              await rm(stage, { recursive: true });
            }
          }
          if (!(await exists(stage))) {
            await mkdir(stage, { mode: 0o700 });
            for (const f of desired.files) {
              let dir = stage;
              for (const segment of f.path.split("/").slice(0, -1)) {
                dir = path.join(dir, segment);
                await mkdir(dir, { recursive: true, mode: 0o750 });
                await chown(dir, this.options.uid, this.options.gid);
                await chmod(dir, 0o750);
              }
              const fd = await open(
                path.join(stage, f.path),
                constants.O_WRONLY |
                  constants.O_CREAT |
                  constants.O_EXCL |
                  constants.O_NOFOLLOW,
                0o600,
              );
              try {
                await fd.writeFile(f.bytes);
                await fd.chown(this.options.uid, this.options.gid);
                await fd.chmod(
                  input.executablePaths.includes(f.path) ? 0o750 : 0o640,
                );
                await fd.sync();
              } finally {
                await fd.close();
              }
            }
            await chown(stage, this.options.uid, this.options.gid);
            await chmod(stage, 0o750);
          }
          if (!(await exists(c.root))) {
            await mkdir(c.root, { mode: 0o750 });
            await chown(c.root, this.options.uid, this.options.gid);
            await chmod(c.root, 0o750);
          }
          if (targetExists) {
            if (await exists(backup)) throw new SkillFailure("OUTCOME_UNKNOWN");
            await rename(target, backup);
          }
          await rename(stage, target);
        }
        return {
          rollback: async () => {
            if (await exists(target)) {
              if (!(await matches(target)))
                throw new SkillFailure("OUTCOME_UNKNOWN");
              await rename(target, stage);
            }
            if (await exists(backup)) await rename(backup, target);
          },
          commit: async () => {
            await this.save(receiptFile, { ...receipt!, phase: "done" });
          },
        };
      },
    );
    return { key: this.key(c) };
  }
}
