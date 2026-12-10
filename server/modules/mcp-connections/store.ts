import { lstat, mkdir, readFile, open, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { McpConnectionFailure } from "../../contracts/mcp-connections.js";
const tool = z.object({
  name: z.string().max(200),
  description: z.string().max(2000),
  inputSchema: z.record(z.string(), z.unknown()),
  readOnly: z.boolean().nullable(),
  digest: z.string(),
  alias: z.string(),
});
const oauth = z.object({
  client: z.record(z.string(), z.unknown()).optional(),
  tokens: z.record(z.string(), z.unknown()).optional(),
  discovery: z.record(z.string(), z.unknown()).optional(),
  verifier: z.string().optional(),
  state: z.string().optional(),
  expires: z.number().optional(),
  authorizationUrl: z.string().optional(),
  consumed: z.boolean().optional(),
});
export const recordSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(80),
  url: z.string().max(2048),
  auth: z.enum(["none", "bearer", "oauth"]),
  version: z.number().int().positive(),
  authVersion: z.number().int().nonnegative(),
  enabled: z.boolean(),
  projectIds: z.array(z.uuid()).max(100).nullable(),
  status: z.enum(["disconnected", "connected", "auth_required", "error"]),
  error: z.string().nullable(),
  checkedAt: z.string().nullable(),
  tools: z.array(tool).max(300),
  truncated: z.boolean(),
  grants: z
    .array(
      z.object({
        name: z.string(),
        digest: z.string(),
        access: z.enum(["read", "write"]),
      }),
    )
    .max(300),
  token: z.string().max(8192).optional(),
  secretRef: z.uuid().optional(),
  clientId: z.string().max(500).optional(),
  oauth: oauth.optional(),
  creationHash: z.string(),
  managedService: z
    .enum([
      "projects",
      "conversations",
      "memory",
      "vault",
      "library",
      "wallets",
    ])
    .optional(),
  sourceHash: z.string().optional(),
  legacyReads: z.array(z.string()).max(2).optional(),
});
export type ConnectionRecord = z.infer<typeof recordSchema>;
const stateSchema = z.object({
  version: z.literal(1),
  items: z.array(recordSchema).max(28),
});
export class ConnectionFiles {
  private pending: Promise<unknown> = Promise.resolve();
  constructor(readonly folder: string) {}
  async read() {
    try {
      const dir = await lstat(this.folder),
        file = path.join(this.folder, "connections.json"),
        info = await lstat(file);
      if (
        !dir.isDirectory() ||
        dir.isSymbolicLink() ||
        dir.mode & 0o077 ||
        !info.isFile() ||
        info.isSymbolicLink() ||
        info.mode & 0o077 ||
        info.uid !== dir.uid ||
        info.size > 32 * 1024 * 1024
      )
        throw new McpConnectionFailure("UNAVAILABLE");
      return stateSchema.parse(JSON.parse(await readFile(file, "utf8")));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT")
        return { version: 1 as const, items: [] };
      throw e;
    }
  }
  async writePrivate(file: string, value: string, exclusive = false) {
    await mkdir(this.folder, { recursive: true, mode: 0o700 });
    const dir = await lstat(this.folder);
    if (
      !dir.isDirectory() ||
      dir.isSymbolicLink() ||
      dir.mode & 0o077 ||
      dir.uid !== process.getuid?.()
    )
      throw new McpConnectionFailure("UNAVAILABLE");
    const destination = path.join(this.folder, file),
      temporary = exclusive ? destination : destination + "." + randomUUID();
    const handle = await open(temporary, "wx", 0o600);
    try {
      await handle.writeFile(value);
      await handle.sync();
      await handle.close();
      if (!exclusive) await rename(temporary, destination);
      const directory = await open(this.folder, "r");
      try {
        await directory.sync();
      } finally {
        await directory.close();
      }
    } finally {
      await handle.close().catch(() => {});
      if (!exclusive) await unlink(temporary).catch(() => {});
    }
  }
  update<T>(work: (items: ConnectionRecord[]) => T): Promise<T> {
    const task = this.pending.then(async () => {
      const state = await this.read(),
        result = work(state.items);
      const serialized = JSON.stringify(stateSchema.parse(state));
      if (Buffer.byteLength(serialized) > 32 * 1024 * 1024)
        throw new McpConnectionFailure("LIMIT");
      await this.writePrivate("connections.json", serialized);
      return result;
    });
    this.pending = task.catch(() => {});
    return task;
  }
  async receipt(name: string) {
    const file = path.join(this.folder, name);
    try {
      const info = await lstat(file);
      if (
        !info.isFile() ||
        info.isSymbolicLink() ||
        info.mode & 0o077 ||
        info.size > 110000
      )
        throw new McpConnectionFailure("UNAVAILABLE");
      return JSON.parse(await readFile(file, "utf8")) as {
        status: string;
        fingerprint?: string;
        result?: Record<string, unknown>;
      };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }
}
