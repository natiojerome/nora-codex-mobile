import { mkdir, lstat, readFile, chown, chmod } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { privateText, writePrivate } from "./profile.js";
const identity = z.strictObject({
  uid: z.number().int().min(1),
  gid: z.number().int().min(1),
});
export interface EngineLayout {
  home: string;
  profileFile: string;
  uid: number;
  gid: number;
  legacy: boolean;
}
export class ProfileLayouts {
  private tail: Promise<unknown> = Promise.resolve();
  constructor(
    private readonly base: {
      home: string;
      profileFile: string;
      uid: number;
      gid: number;
      homesRoot: string;
      baseUid?: number;
    },
  ) {}
  private state(id: string) {
    z.uuid().parse(id);
    return path.join(path.dirname(this.base.profileFile), "profiles", id);
  }
  async read(id: string, legacyId: string): Promise<EngineLayout> {
    if (id === legacyId) return { ...this.base, legacy: true };
    const state = this.state(id),
      text = await privateText(path.join(state, "identity.json"));
    if (!text) throw Error("Profile engine not provisioned");
    const parsed = identity.parse(JSON.parse(text));
    return {
      ...parsed,
      home: path.join(this.base.homesRoot, id, "codex"),
      profileFile: path.join(state, "runtime.json"),
      legacy: false,
    };
  }
  ensure(id: string, legacyId: string): Promise<EngineLayout> {
    const work = this.tail.then(() => this.provision(id, legacyId));
    this.tail = work.catch(() => {});
    return work;
  }
  private async provision(id: string, legacyId: string) {
    if (id === legacyId) return this.read(id, legacyId);
    const state = this.state(id);
    if (await privateText(path.join(state, "identity.json")))
      return this.read(id, legacyId);
    const indexFile = path.join(
      path.dirname(this.base.profileFile),
      "identities.json",
    );
    const text = await privateText(indexFile);
    const index = z
      .record(z.uuid(), identity)
      .parse(text ? JSON.parse(text) : {});
    let item = index[id];
    if (!item) {
      const used = new Set(Object.values(index).flatMap((v) => [v.uid, v.gid]));
      const ranges: { start: number; end: number }[] = [];
      for (const name of ["passwd", "group"]) {
        for (const line of (await readFile("/etc/" + name, "utf8")).split(
          "\n",
        )) {
          const id = Number(line.split(":")[2]);
          if (Number.isInteger(id)) used.add(id);
        }
      }
      for (const name of ["subuid", "subgid"]) {
        try {
          for (const line of (await readFile("/etc/" + name, "utf8")).split(
            "\n",
          )) {
            const p = line.split(":"),
              start = Number(p[1]),
              size = Number(p[2]);
            if (size > 0) ranges.push({ start, end: start + size });
          }
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
        }
      }
      let uid = this.base.baseUid ?? 200000;
      while (used.has(uid) || ranges.some((r) => uid >= r.start && uid < r.end))
        uid++;
      item = { uid, gid: uid };
      index[id] = item;
      await writePrivate(indexFile, JSON.stringify(index));
    }
    await mkdir(this.base.homesRoot, { recursive: true, mode: 0o755 });
    const parent = await lstat(this.base.homesRoot);
    if (
      parent.isSymbolicLink() ||
      parent.uid !== process.getuid?.() ||
      parent.mode & 0o022
    )
      throw Error("Private engine namespace required");
    await chmod(this.base.homesRoot, 0o755);
    const directory = path.join(this.base.homesRoot, id);
    await mkdir(directory, { mode: 0o711 }).catch((e) => {
      if (e.code !== "EEXIST") throw e;
    });
    const d = await lstat(directory);
    if (d.isSymbolicLink() || d.uid !== process.getuid?.() || d.mode & 0o022)
      throw Error("Unsafe profile directory");
    await chmod(directory, 0o711);
    const home = path.join(directory, "codex");
    await mkdir(home, { mode: 0o700 }).catch((e) => {
      if (e.code !== "EEXIST") throw e;
    });
    const h = await lstat(home);
    if (h.isSymbolicLink() || ![process.getuid?.(), item.uid].includes(h.uid))
      throw Error("Unsafe profile home");
    await chown(home, item.uid, item.gid);
    await chmod(home, 0o700);
    await writePrivate(path.join(state, "identity.json"), JSON.stringify(item));
    return this.read(id, legacyId);
  }
}
