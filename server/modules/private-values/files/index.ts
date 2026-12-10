import { lstat, mkdir, readFile, open, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type {
  PrivateMetadata,
  PrivateMetadataStore,
} from "../../../contracts/private-values.js";
/** Only form descriptions/statuses and the vault bridge credential, never business values. */
export class PrivateFiles implements PrivateMetadataStore {
  private pending: Promise<unknown> = Promise.resolve();
  constructor(private readonly folder: string) {}
  private async directory() {
    await mkdir(this.folder, { recursive: true, mode: 0o700 });
    const s = await lstat(this.folder);
    if (
      !s.isDirectory() ||
      s.isSymbolicLink() ||
      s.mode & 0o077 ||
      s.uid !== process.getuid?.()
    )
      throw Error("Private metadata directory required");
  }
  private async json(name: string) {
    await this.directory();
    try {
      const p = path.join(this.folder, name),
        s = await lstat(p);
      if (
        !s.isFile() ||
        s.isSymbolicLink() ||
        s.mode & 0o077 ||
        s.uid !== process.getuid?.()
      )
        throw Error("Private metadata file required");
      return JSON.parse(await readFile(p, "utf8"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }
  private async write(name: string, value: unknown) {
    await this.directory();
    const file = path.join(this.folder, name),
      tmp = file + "." + randomUUID();
    const h = await open(tmp, "wx", 0o600);
    try {
      await h.writeFile(JSON.stringify(value));
      await h.sync();
    } finally {
      await h.close();
    }
    try {
      await rename(tmp, file);
      const d = await open(this.folder, "r");
      try {
        await d.sync();
      } finally {
        await d.close();
      }
    } finally {
      await unlink(tmp).catch(() => {});
    }
  }
  async read(): Promise<PrivateMetadata> {
    const d = await this.json("forms.json");
    if (
      d &&
      (d.version !== 1 ||
        !Array.isArray(d.forms) ||
        Object.keys(d).some((k) => k !== "forms" && k !== "version"))
    )
      throw Error("Invalid private metadata");
    return d ?? { version: 1, forms: [] };
  }
  update<T>(work: (data: PrivateMetadata) => T | Promise<T>): Promise<T> {
    const task = this.pending
      .catch(() => {})
      .then(async () => {
        const d = await this.read(),
          r = await work(d);
        await this.write("forms.json", d);
        return r;
      });
    this.pending = task;
    return task;
  }
  credential() {
    return this.json("vault-bridge.json") as Promise<{
      url: string;
      token: string;
    } | null>;
  }
  saveCredential(c: { url: string; token: string }) {
    return this.write("vault-bridge.json", c);
  }
}
