import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { open, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { DomainError } from "../../../contracts/mission.js";
import { SetupFailure } from "../../../contracts/engine-setup.js";
import {
  SkillFailure,
  type NativeSkills,
  type SkillCatalog,
  type SkillItem,
} from "../../../contracts/skills.js";
import type { WorkspaceResolver } from "../../../contracts/ports.js";
import type { CodexRpc } from "./rpc.js";
const response = z.object({
  data: z
    .array(
      z.object({
        cwd: z.string(),
        skills: z
          .array(
            z.object({
              name: z.string().min(1).max(256),
              description: z.string().max(32768),
              path: z.string().max(4096),
              scope: z.string().max(32),
              enabled: z.boolean(),
            }),
          )
          .max(2000),
        errors: z.array(z.unknown()).max(2000),
      }),
    )
    .max(64),
});
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const inside = (file: string, root: string) => file.startsWith(root + path.sep);
export class CodexSkills implements NativeSkills {
  constructor(
    private readonly native: () => Promise<Pick<CodexRpc, "call">>,
    private readonly workspaces: WorkspaceResolver,
    private readonly roots: readonly string[],
    private readonly configFile: string,
    private readonly mutate: <T>(work: () => Promise<T>) => Promise<T>,
  ) {}
  private fail(error: unknown): never {
    if (error instanceof SkillFailure) throw error;
    if (error instanceof SetupFailure && error.code === "BUSY_RUNS")
      throw new SkillFailure("BUSY_RUNS");
    if (
      error instanceof DomainError &&
      (error.code === "INVALID" || error.code === "NOT_FOUND")
    )
      throw new SkillFailure(error.code);
    throw new SkillFailure("UNAVAILABLE");
  }
  private async stamp() {
    try {
      const value = await stat(this.configFile, { bigint: true });
      return [value.ino, value.size, value.mtimeNs, value.ctimeNs]
        .map(String)
        .join(":");
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return "absent";
      throw e;
    }
  }
  private async read(
    workspace: string,
    retried = false,
  ): Promise<{
    records: { path: string; canonical: string; item: SkillItem }[];
    catalog: SkillCatalog;
  }> {
    const beforeStamp = await this.stamp();
    const cwd = await this.workspaces.resolve(workspace),
      roots = await Promise.all(this.roots.map((root) => realpath(root)));
    const result = response.parse(
      await (
        await this.native()
      ).call("skills/list", { cwds: [cwd], forceReload: true }),
    );
    const entry = result.data.find((item) => item.cwd === cwd);
    if (!entry) throw new SkillFailure("UNAVAILABLE");
    const records: { path: string; canonical: string; item: SkillItem }[] = [];
    let warnings = entry.errors.length;
    for (const skill of entry.skills) {
      try {
        if (
          !path.isAbsolute(skill.path) ||
          path.basename(skill.path) !== "SKILL.md"
        )
          throw Error();
        const canonical = await realpath(skill.path),
          file = await stat(canonical);
        if (!file.isFile() || !roots.some((root) => inside(canonical, root)))
          throw Error();
        const scope = ["system", "user", "repo", "admin"].includes(skill.scope)
          ? (skill.scope as SkillItem["scope"])
          : "unknown";
        records.push({
          path: skill.path,
          canonical,
          item: {
            id: hash(skill.path),
            name: skill.name,
            description: skill.description.slice(0, 4096),
            scope,
            enabled: skill.enabled,
          },
        });
      } catch {
        warnings++;
      }
    }
    records.sort((a, b) => a.path.localeCompare(b.path));
    const afterStamp = await this.stamp();
    if (beforeStamp !== afterStamp) {
      if (!retried) return this.read(workspace, true);
      throw new SkillFailure("CONFLICT");
    }
    const revision = hash(JSON.stringify({ records, stamp: afterStamp }));
    const catalog: SkillCatalog = {
      workspace,
      revision,
      items: records
        .slice(0, 300)
        .map((record) => record.item)
        .sort((a, b) => a.name.localeCompare(b.name)),
      warnings,
      truncated: records.length > 300,
    };
    return { records, catalog };
  }
  async list(workspace: string) {
    try {
      return (await this.read(workspace)).catalog;
    } catch (error) {
      return this.fail(error);
    }
  }
  async content(workspace: string, id: string) {
    try {
      const { records, catalog } = await this.read(workspace);
      const record = records.find(
        (r) => r.item.id === id && catalog.items.some((i) => i.id === id),
      );
      if (!record) throw new SkillFailure("NOT_FOUND");
      const cwd = await realpath(await this.workspaces.resolve(workspace));
      const roots = (
        await Promise.all(this.roots.map((root) => realpath(root)))
      ).map((root) => (cwd === root || inside(cwd, root) ? cwd : root));
      if (!roots.some((root) => inside(record.canonical, root)))
        throw new SkillFailure("NOT_FOUND");
      const fd = await open(
        record.canonical,
        constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
      );
      try {
        const before = await fd.stat({ bigint: true });
        if (
          !before.isFile() ||
          before.nlink !== 1n ||
          (await realpath("/proc/self/fd/" + fd.fd)) !== record.canonical
        )
          throw new SkillFailure("NOT_FOUND");
        const max = 256 * 1024;
        if (before.size > BigInt(max)) throw new SkillFailure("UNSUPPORTED");
        const buffer = Buffer.alloc(max + 1);
        let length = 0;
        while (length < buffer.length) {
          const part = await fd.read(
            buffer,
            length,
            buffer.length - length,
            length,
          );
          if (!part.bytesRead) break;
          length += part.bytesRead;
        }
        const after = await fd.stat({ bigint: true });
        if (
          before.size !== after.size ||
          before.mtimeNs !== after.mtimeNs ||
          before.ctimeNs !== after.ctimeNs
        )
          throw new SkillFailure("CONFLICT");
        if (length > max) throw new SkillFailure("UNSUPPORTED");
        let markdown: string;
        try {
          markdown = new TextDecoder("utf-8", { fatal: true }).decode(
            buffer.subarray(0, length),
          );
        } catch {
          throw new SkillFailure("UNSUPPORTED");
        }
        return { item: record.item, markdown };
      } finally {
        await fd.close();
      }
    } catch (error) {
      return this.fail(error);
    }
  }
  // Archive publication and activation share the same idle/admission gate.
  async restorePackage(
    workspace: string,
    canonicalPath: string,
    enabled: boolean,
    publish: () => Promise<
      import("../../../contracts/skill-archive.js").SkillArchivePublication
    >,
  ) {
    try {
      await this.mutate(async () => {
        const before = await this.read(workspace);
        const prior = before.records.find((r) => r.canonical === canonicalPath);
        const publication = await publish();
        try {
          const after = await this.read(workspace),
            record = after.records.find((r) => r.canonical === canonicalPath);
          if (!record) throw new SkillFailure("NOT_FOUND");
          if (record.item.enabled !== enabled)
            await this.change(workspace, record, enabled);
          await publication.commit();
        } catch (e) {
          await publication.rollback();
          if (prior) await this.change(workspace, prior, prior.item.enabled);
          throw e;
        }
      });
    } catch (e) {
      return this.fail(e);
    }
  }
  private async change(
    workspace: string,
    record: { path: string; item: SkillItem },
    enabled: boolean,
  ) {
    try {
      await (
        await this.native()
      ).call("skills/config/write", { path: record.path, enabled });
      const after = await this.read(workspace);
      if (
        after.records.find((r) => r.path === record.path)?.item.enabled !==
        enabled
      )
        throw Error();
      return after.catalog;
    } catch {
      throw new SkillFailure("OUTCOME_UNKNOWN");
    }
  }
  async set(input: {
    workspace: string;
    id: string;
    enabled: boolean;
    revision: string;
  }) {
    try {
      return await this.mutate(async () => {
        const before = await this.read(input.workspace);
        if (before.catalog.revision !== input.revision)
          throw new SkillFailure("CONFLICT");
        if (!before.catalog.items.some((item) => item.id === input.id))
          throw new SkillFailure("NOT_FOUND");
        const record = before.records.find((item) => item.item.id === input.id);
        if (!record) throw new SkillFailure("NOT_FOUND");
        if (record.item.enabled === input.enabled) return before.catalog;
        return this.change(input.workspace, record, input.enabled);
      });
    } catch (error) {
      return this.fail(error);
    }
  }
}
