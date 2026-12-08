import { constants } from "node:fs";
import { open, opendir, lstat } from "node:fs/promises";
import path from "node:path";
import type { WorkspaceResolver } from "../../contracts/ports.js";
import {
  FileFailure,
  type WorkspaceFileReader,
} from "../../contracts/workspace-files.js";
let activeReads = 0;
const limit = 8 * 1024 * 1024;
const allowed = (name: string) =>
  !!name &&
  !name.startsWith(".") &&
  !/[\\\x00-\x1f]/.test(name) &&
  !/^(node_modules|credentials?|secrets?|tokens?|passwords?|auth|id_rsa|id_ed25519)(?:[._-]|$)/i.test(
    name,
  ) &&
  !/\.(pem|key|p12|pfx)$/i.test(name);
const mimes: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".pdf": "application/pdf",
  ".txt": "text/plain",
  ".md": "text/plain",
  ".csv": "text/plain",
  ".json": "text/plain",
  ".ts": "text/plain",
  ".js": "text/plain",
  ".py": "text/plain",
  ".sh": "text/plain",
  ".yaml": "text/plain",
  ".yml": "text/plain",
  ".log": "text/plain",
};
export class LocalWorkspaceFiles implements WorkspaceFileReader {
  constructor(private readonly workspaces: WorkspaceResolver) {}
  async read(workspace: string, requested: string) {
    if (activeReads >= 2) throw new FileFailure("FILE_BUSY");
    activeReads++;
    try {
      const root = await this.workspaces.resolve(workspace);
      if (
        requested.length > 4096 ||
        requested.includes("\0") ||
        requested.includes("\\")
      )
        throw new FileFailure("FILE_DENIED");
      const relative = path.isAbsolute(requested)
        ? path.relative(root, requested)
        : requested;
      const parts =
        relative === "" || relative === "." ? [] : relative.split("/");
      if (parts.some((p) => p === ".." || !allowed(p)))
        throw new FileFailure("FILE_DENIED");
      // Hold every directory descriptor while opening its child. A rename or symlink
      // swap cannot redirect a previously validated component outside this tree.
      const handles = [
        await open(
          root,
          constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
        ),
      ];
      try {
        for (let i = 0; i < parts.length; i++)
          handles.push(
            await open(
              `/proc/self/fd/${handles.at(-1)!.fd}/${parts[i]}`,
              constants.O_RDONLY |
                constants.O_NOFOLLOW |
                constants.O_NONBLOCK |
                (i < parts.length - 1 ? constants.O_DIRECTORY : 0),
            ),
          );
        const handle = handles.at(-1)!,
          info = await handle.stat();
        const current = parts.join("/"),
          parent = parts.slice(0, -1).join("/");
        if (info.isDirectory()) {
          const entries: import("../../contracts/workspace-files.js").WorkspaceEntry[] =
            [];
          const dir = await opendir(`/proc/self/fd/${handle.fd}`);
          let truncated = false,
            scanned = 0;
          for await (const entry of dir) {
            if (++scanned > 2000) {
              truncated = true;
              break;
            }
            if (
              !allowed(entry.name) ||
              (!entry.isFile() && !entry.isDirectory())
            )
              continue;
            if (entries.length === 500) {
              truncated = true;
              break;
            }
            let metadata;
            try {
              metadata = await lstat(
                `/proc/self/fd/${handle.fd}/${entry.name}`,
              );
            } catch {
              continue;
            }
            if (
              metadata.isSymbolicLink() ||
              (!metadata.isFile() && !metadata.isDirectory())
            )
              continue;
            entries.push({
              ...(metadata.isFile() ? { bytes: metadata.size } : {}),
              modifiedAt: metadata.mtime.toISOString(),
              name: entry.name,
              path: [current, entry.name].filter(Boolean).join("/"),
              kind: entry.isDirectory() ? "directory" : "file",
            });
          }
          entries.sort((a, b) =>
            a.kind === b.kind
              ? a.name.localeCompare(b.name)
              : a.kind === "directory"
                ? -1
                : 1,
          );
          return {
            kind: "directory" as const,
            path: current,
            parent: parts.length ? parent : null,
            entries,
            truncated,
          };
        }
        if (!info.isFile() || info.nlink !== 1)
          throw new FileFailure("FILE_DENIED");
        if (info.size > limit) throw new FileFailure("FILE_TOO_LARGE");
        const buffer = Buffer.alloc(Math.min(info.size + 1, limit + 1));
        let bytes = 0;
        while (bytes < buffer.length) {
          const chunk = await handle.read(
            buffer,
            bytes,
            buffer.length - bytes,
            bytes,
          );
          if (!chunk.bytesRead) break;
          bytes += chunk.bytesRead;
        }
        const after = await handle.stat();
        if (bytes > limit || after.size > limit)
          throw new FileFailure("FILE_TOO_LARGE");
        if (
          after.size !== info.size ||
          after.mtimeMs !== info.mtimeMs ||
          bytes !== info.size
        )
          throw new FileFailure("FILE_UNAVAILABLE");
        return {
          kind: "file" as const,
          path: current,
          parent,
          name: parts.at(-1)!,
          mime:
            mimes[path.extname(current).toLowerCase()] ??
            "application/octet-stream",
          bytes,
          modifiedAt: after.mtime.toISOString(),
          base64: buffer.subarray(0, bytes).toString("base64"),
        };
      } finally {
        await Promise.all(handles.map((h) => h.close()));
      }
    } catch (e) {
      if (e instanceof FileFailure) throw e;
      const code = (e as NodeJS.ErrnoException).code;
      throw new FileFailure(
        code === "ENOENT" || code === "NOT_FOUND"
          ? "FILE_NOT_FOUND"
          : ["ELOOP", "ENOTDIR", "EACCES", "EPERM"].includes(code ?? "")
            ? "FILE_DENIED"
            : "FILE_UNAVAILABLE",
      );
    } finally {
      activeReads--;
    }
  }
}
