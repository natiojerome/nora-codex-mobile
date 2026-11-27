import { lstat, readFile, open, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { McpPolicy } from "../../contracts/mcp-policy.js";
export class LocalMcpPolicy implements McpPolicy {
  constructor(private readonly file: string) {}
  async status() {
    try {
      const directory = await lstat(path.dirname(this.file));
      const info = await lstat(this.file);
      if (
        !directory.isDirectory() ||
        directory.isSymbolicLink() ||
        directory.mode & 0o077 ||
        !info.isFile() ||
        info.isSymbolicLink() ||
        info.mode & 0o077 ||
        info.uid !== directory.uid
      )
        throw Error("Private MCP policy required");
      const value: unknown = JSON.parse(await readFile(this.file, "utf8"));
      if (
        !value ||
        typeof value !== "object" ||
        !("projectTools" in value) ||
        typeof value.projectTools !== "boolean"
      )
        throw Error("Invalid MCP policy");
      return { projectTools: value.projectTools };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT")
        return { projectTools: false };
      throw e;
    }
  }
  async save(projectTools: boolean) {
    await this.status();
    const temporary = this.file + "." + randomUUID();
    const file = await open(temporary, "wx", 0o600);
    try {
      await file.writeFile(JSON.stringify({ version: 1, projectTools }));
      await file.sync();
      await file.close();
      await rename(temporary, this.file);
    } finally {
      await file.close().catch(() => {});
      await unlink(temporary).catch(() => {});
    }
    return { projectTools };
  }
}
