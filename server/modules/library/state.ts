import {
  mkdir,
  lstat,
  realpath,
  open,
  rename,
  unlink,
  readdir,
} from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  LibraryFailure,
  type LibraryState,
  type LibraryIndex,
  type LibraryPreview,
  type LibraryJob,
} from "../../contracts/library.js";
import { libraryBytes, libraryHash } from "../../core/library.js";
import {
  libraryId,
  libraryIndex,
  libraryPreview,
  libraryJob,
} from "./schemas.js";
export class FileLibraryState implements LibraryState {
  private initial: Promise<void> | undefined;
  private creating: Promise<void> | undefined;
  constructor(private readonly folder: string) {}
  private init() {
    return (this.initial ??= (async () => {
      await mkdir(this.folder, { recursive: true, mode: 0o700 });
      const s = await lstat(this.folder);
      if (
        !s.isDirectory() ||
        s.isSymbolicLink() ||
        s.uid !== process.getuid!() ||
        s.mode & 0o077 ||
        (await realpath(this.folder)) !== path.resolve(this.folder)
      )
        throw new LibraryFailure("INVALID");
    })().catch((e) => {
      this.initial = undefined;
      throw e;
    }));
  }
  private async readFile(name: string, max = 4194304) {
    await this.init();
    const file = await open(
      path.join(this.folder, name),
      constants.O_RDONLY | constants.O_NOFOLLOW,
    );
    try {
      const s = await file.stat();
      if (
        !s.isFile() ||
        s.nlink !== 1 ||
        s.uid !== process.getuid!() ||
        s.mode & 0o077 ||
        s.size > max
      )
        throw new LibraryFailure("INVALID");
      const value = await file.readFile();
      if (value.length > max) throw new LibraryFailure("LIMIT");
      return value;
    } finally {
      await file.close();
    }
  }
  private async writeFile(name: string, bytes: Uint8Array) {
    await this.init();
    const temporary = path.join(this.folder, ".tmp-" + randomUUID()),
      destination = path.join(this.folder, name);
    const file = await open(
      temporary,
      constants.O_WRONLY |
        constants.O_CREAT |
        constants.O_EXCL |
        constants.O_NOFOLLOW,
      0o600,
    );
    try {
      await file.writeFile(bytes);
      await file.sync();
      await file.close();
      await rename(temporary, destination);
      const directory = await open(
        this.folder,
        constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
      );
      try {
        await directory.sync();
      } finally {
        await directory.close();
      }
    } finally {
      await file.close().catch(() => undefined);
      await unlink(temporary).catch((e) => {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      });
    }
  }
  private async json(name: string) {
    return JSON.parse((await this.readFile(name)).toString("utf8")) as unknown;
  }
  private writeJson(name: string, value: unknown) {
    const bytes = Buffer.from(JSON.stringify(value));
    if (bytes.length > 4194304) throw new LibraryFailure("LIMIT");
    return this.writeFile(name, bytes);
  }
  async collect(keep: {
    previews: string[];
    jobs: string[];
    digests: string[];
  }) {
    await this.init();
    const expected = new Set([
      "index.json",
      ...keep.previews.map((id) => "preview-" + libraryId.parse(id) + ".json"),
      ...keep.jobs.map((id) => "job-" + libraryId.parse(id) + ".json"),
      ...keep.digests.map((d) => "blob-" + d),
    ]);
    for (const name of await readdir(this.folder))
      if (
        !expected.has(name) &&
        /^(?:blob-[a-f0-9]{64}|(?:preview|job)-[a-f0-9-]{36}\.json|\.tmp-[a-f0-9-]{36})$/.test(
          name,
        )
      )
        await unlink(path.join(this.folder, name)).catch((e) => {
          if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
        });
  }
  async read(): Promise<LibraryIndex> {
    try {
      return libraryIndex.parse(await this.json("index.json"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      const initial: LibraryIndex = {
        version: 1,
        installationId: randomUUID(),
        identities: {},
        dirty: true,
        previews: [],
        jobs: [],
      };
      this.creating ??= this.write(initial);
      await this.creating;
      return libraryIndex.parse(await this.json("index.json"));
    }
  }
  write(value: LibraryIndex) {
    return this.writeJson("index.json", libraryIndex.parse(value));
  }
  async putBlob(digest: string, base64: string) {
    if (!/^[a-f0-9]{64}$/.test(digest)) throw new LibraryFailure("INVALID");
    const bytes = libraryBytes(base64);
    if (libraryHash(bytes) !== digest) throw new LibraryFailure("INVALID");
    await this.writeFile("blob-" + digest, bytes);
  }
  async getBlob(digest: string) {
    if (!/^[a-f0-9]{64}$/.test(digest)) throw new LibraryFailure("INVALID");
    const bytes = await this.readFile("blob-" + digest, 1048576);
    if (libraryHash(bytes) !== digest) throw new LibraryFailure("INVALID");
    return bytes.toString("base64");
  }
  async readPreview(id: string): Promise<LibraryPreview> {
    return libraryPreview.parse(
      await this.json("preview-" + libraryId.parse(id) + ".json"),
    );
  }
  writePreview(value: LibraryPreview) {
    return this.writeJson(
      "preview-" + libraryId.parse(value.id) + ".json",
      libraryPreview.parse(value),
    );
  }
  async readJob(id: string): Promise<LibraryJob> {
    return libraryJob.parse(
      await this.json("job-" + libraryId.parse(id) + ".json"),
    );
  }
  writeJob(value: LibraryJob) {
    return this.writeJson(
      "job-" + libraryId.parse(value.id) + ".json",
      libraryJob.parse(value),
    );
  }
}
