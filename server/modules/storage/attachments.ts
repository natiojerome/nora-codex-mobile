import { constants } from "node:fs";
import {
  open,
  mkdir,
  rename,
  readdir,
  unlink,
  rmdir,
  chmod,
  type FileHandle,
} from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  attachmentLimits as limits,
  AttachmentFailure,
  type AttachmentStorage,
  type AttachmentCommand,
  type AttachmentRecord,
} from "../../contracts/attachments.js";
import type { WorkspaceResolver } from "../../contracts/ports.js";
let tail: Promise<unknown> = Promise.resolve(),
  pending = 0;
const uuid = (s: string) =>
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const fail = (
  code: ConstructorParameters<typeof AttachmentFailure>[0],
): never => {
  throw new AttachmentFailure(code);
};
const fdpath = (h: FileHandle) => `/proc/self/fd/${h.fd}`;
async function directory(
  parent: string,
  name: string,
  gid: number,
  create = true,
) {
  const p = path.join(parent, name);
  let created = false;
  try {
    if (create) await mkdir(p, { mode: 0o750 });
    created = create;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  const h = await open(
    p,
    constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
  );
  if (created) {
    await h.chown(process.getuid!(), gid);
    await h.chmod(0o750);
  }
  const s = await h.stat();
  if (s.uid !== process.getuid!() || s.mode & 0o022) {
    await h.close();
    fail("ATTACHMENT_INVALID");
  }
  return h;
}
async function readRecord(folder: string): Promise<AttachmentRecord> {
  const h = await open(
    folder + "/.metadata.json",
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const s = await h.stat();
    if (
      !s.isFile() ||
      s.nlink !== 1 ||
      s.size > 16000 ||
      s.uid !== process.getuid!() ||
      s.mode & 0o022
    )
      fail("ATTACHMENT_INVALID");
    const r = JSON.parse(await h.readFile("utf8")) as AttachmentRecord;
    if (
      r.version !== 1 ||
      !uuid(r.id) ||
      typeof r.name !== "string" ||
      r.name.length > 240 ||
      typeof r.ready !== "boolean" ||
      !Number.isSafeInteger(r.size) ||
      r.size < 0 ||
      r.size > limits.file ||
      !Number.isSafeInteger(r.offset) ||
      r.offset < 0 ||
      r.offset > r.size ||
      typeof r.path !== "string" ||
      !/^attachments\/[a-f0-9-]{36}\/[a-f0-9-]{36}\/original\.[a-z0-9]{1,10}$/i.test(
        r.path,
      ) ||
      (r.textPath !== undefined &&
        r.textPath !== path.posix.dirname(r.path) + "/extracted.txt") ||
      (r.reservedBy !== undefined && !uuid(r.reservedBy)) ||
      (r.missionId !== undefined && !uuid(r.missionId))
    )
      fail("ATTACHMENT_INVALID");
    return r;
  } finally {
    await h.close();
  }
}
async function writeRecord(folder: string, r: AttachmentRecord) {
  const temp = folder + "/.metadata-" + crypto.randomUUID();
  await (await open(temp, "wx", 0o600)).close();
  const h = await open(temp, "w");
  try {
    await h.writeFile(JSON.stringify(r));
    await h.sync();
  } finally {
    await h.close();
  }
  await rename(temp, folder + "/.metadata.json");
  const parent = await open(folder, constants.O_RDONLY | constants.O_DIRECTORY);
  try {
    await parent.sync();
  } finally {
    await parent.close();
  }
}
function extract(
  file: FileHandle,
  name: string,
): Promise<{ text?: string; note: string }> {
  return new Promise((resolve) => {
    const args = [
      "--max-old-space-size=128",
      fileURLToPath(
        new URL("./attachment-extractor-worker.js", import.meta.url),
      ),
      name,
    ];
    const root = process.getuid?.() === 0;
    const child = spawn(
      root ? "/usr/bin/setpriv" : process.execPath,
      root
        ? [
            "--reuid=65534",
            "--regid=65534",
            "--clear-groups",
            "--no-new-privs",
            "--",
            process.execPath,
            ...args,
          ]
        : args,
      {
        cwd: "/",
        env: { LANG: "C.UTF-8" },
        stdio: ["ignore", "pipe", "pipe", file.fd],
      },
    );
    let done = false,
      output = "";
    const unavailable = {
      note: "Extraction indisponible ; original conservé.",
    };
    const finish = (v: { text?: string; note: string }) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      child.kill("SIGKILL");
      resolve(v);
    };
    const timer = setTimeout(
      () => finish({ note: "Extraction trop longue ; original conservé." }),
      18000,
    );
    child.stderr?.resume();
    child.stdout?.setEncoding("utf8");
    child.stdout?.on("data", (part: string) => {
      output += part;
      if (Buffer.byteLength(output) > 2_000_000) finish(unavailable);
    });
    child.on("error", () => finish(unavailable));
    child.on("close", () => {
      try {
        const value = JSON.parse(output) as { text?: string; note: string };
        if (
          typeof value.note !== "string" ||
          value.note.length > 1000 ||
          (value.text !== undefined &&
            (typeof value.text !== "string" || value.text.length > 200000))
        )
          throw Error();
        finish(value);
      } catch {
        finish(unavailable);
      }
    });
  });
}

export class LocalAttachments implements AttachmentStorage {
  // The storage service serializes all mutations via tail. Invalidate before any size change.
  // A restart, directory replacement or interrupted begin/remove forces a new inventory.
  private readonly totals = new Map<
    string,
    { device: number; inode: number; used: number; count: number }
  >();
  constructor(
    private readonly workspaces: WorkspaceResolver,
    private readonly gid: number,
  ) {}
  async run(workspace: string, session: string, command: AttachmentCommand) {
    if (pending >= 8) fail("ATTACHMENT_BUSY");
    pending++;
    const work = tail
      .catch(() => {})
      .then(() => this.execute(workspace, session, command));
    tail = work;
    try {
      return await work;
    } catch (e) {
      if (e instanceof AttachmentFailure) throw e;
      throw new AttachmentFailure(
        (e as NodeJS.ErrnoException).code === "ENOENT"
          ? "ATTACHMENT_NOT_FOUND"
          : "ATTACHMENT_UNAVAILABLE",
      );
    } finally {
      pending--;
    }
  }
  private async execute(
    workspace: string,
    session: string,
    c: AttachmentCommand,
  ) {
    if (!uuid(session) || ("id" in c && !uuid(c.id)))
      fail("ATTACHMENT_INVALID");
    const root = await open(
      await this.workspaces.resolve(workspace),
      constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW,
    );
    let base: FileHandle | undefined,
      scope: FileHandle | undefined,
      item: FileHandle | undefined;
    try {
      base = await directory(fdpath(root), "attachments", this.gid);
      scope = await directory(fdpath(base), session, this.gid);
      const records: AttachmentRecord[] = [];
      if (["list", "begin", "reserve", "release", "sent"].includes(c.action))
        for (const name of await readdir(fdpath(scope)))
          if (uuid(name)) {
            const h = await directory(fdpath(scope), name, this.gid);
            try {
              records.push(await readRecord(fdpath(h)));
            } catch (e) {
              if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
            } finally {
              await h.close();
            }
          }
      if (c.action === "list")
        return { items: records.filter((r) => !r.missionId) };
      if (
        c.action === "reserve" ||
        c.action === "sent" ||
        c.action === "release"
      ) {
        if (
          !uuid(c.key) ||
          new Set(c.ids).size !== c.ids.length ||
          c.ids.length > limits.count ||
          c.ids.some((id) => !uuid(id))
        )
          fail("ATTACHMENT_INVALID");
        const selected = c.ids.map(
          (id) =>
            records.find((r) => r.id === id) ?? fail("ATTACHMENT_NOT_FOUND"),
        );
        if (
          selected.some(
            (r) => !r.ready || (r.reservedBy && r.reservedBy !== c.key),
          )
        )
          fail("ATTACHMENT_CONFLICT");
        if (selected.reduce((n, r) => n + r.size, 0) > limits.total)
          fail("ATTACHMENT_LIMIT");
        for (const r of selected) {
          if (
            c.action === "sent" &&
            (!uuid(c.missionId) ||
              r.reservedBy !== c.key ||
              (r.missionId && r.missionId !== c.missionId))
          )
            fail("ATTACHMENT_CONFLICT");
          const h = await directory(fdpath(scope), r.id, this.gid);
          try {
            if (c.action === "release") {
              if (r.missionId) fail("ATTACHMENT_CONFLICT");
              delete r.reservedBy;
            } else r.reservedBy = c.key;
            if (c.action === "sent") r.missionId = c.missionId;
            await writeRecord(fdpath(h), r);
          } finally {
            await h.close();
          }
        }
        return { items: selected };
      }
      if (!("id" in c)) throw new AttachmentFailure("ATTACHMENT_INVALID");
      let found = records.find((r) => r.id === c.id);
      if (c.action !== "begin") {
        item = await directory(fdpath(scope), c.id, this.gid, false);
        found = await readRecord(fdpath(item));
      }

      if (c.action === "begin") {
        if (
          !c.name ||
          c.name.length > 240 ||
          /[\x00-\x1f/\\]/.test(c.name) ||
          !Number.isSafeInteger(c.size) ||
          c.size < 0
        )
          fail("ATTACHMENT_INVALID");
        if (c.size > limits.file) fail("ATTACHMENT_LIMIT");
        if (found) {
          if (found.name !== c.name || found.size !== c.size)
            fail("ATTACHMENT_CONFLICT");
          return { items: [found] };
        }
        const drafts = records.filter((r) => !r.missionId);
        if (
          drafts.length >= limits.count ||
          drafts.reduce((n, r) => n + r.size, 0) + c.size > limits.total
        )
          fail("ATTACHMENT_LIMIT");
        const stat = await base.stat(),
          cached = this.totals.get(workspace);
        let used = 0,
          count = 0;
        if (cached && cached.device === stat.dev && cached.inode === stat.ino) {
          used = cached.used;
          count = cached.count;
        } else
          for (const s of await readdir(fdpath(base)))
            if (uuid(s)) {
              const sh = await directory(fdpath(base), s, this.gid);
              try {
                for (const id of await readdir(fdpath(sh)))
                  if (uuid(id)) {
                    const ih = await directory(fdpath(sh), id, this.gid);
                    try {
                      used += (await readRecord(fdpath(ih))).size;
                      count++;
                    } catch (e) {
                      if ((e as NodeJS.ErrnoException).code !== "ENOENT")
                        throw e;
                    } finally {
                      await ih.close();
                    }
                  }
              } finally {
                await sh.close();
              }
            }
        if (used + c.size > limits.workspace || count >= 2000)
          fail("ATTACHMENT_LIMIT");
        this.totals.delete(workspace);
        item = await directory(fdpath(scope), c.id, this.gid);
        const ext = /^\.[a-z0-9]{1,10}$/i.test(path.extname(c.name))
          ? path.extname(c.name).toLowerCase()
          : ".bin";
        const relative = `attachments/${session}/${c.id}/original${ext}`;
        const file = await open(fdpath(item) + "/original" + ext, "wx", 0o640);
        await file.chown(process.getuid!(), this.gid);
        await file.chmod(0o640);
        await file.close();
        const r: AttachmentRecord = {
          version: 1,
          id: c.id,
          name: c.name,
          size: c.size,
          offset: 0,
          ready: false,
          path: relative,
          mime: "application/octet-stream",
        };
        await writeRecord(fdpath(item), r);
        this.totals.set(workspace, {
          device: stat.dev,
          inode: stat.ino,
          used: used + c.size,
          count: count + 1,
        });
        return { items: [r] };
      }
      const r = found ?? fail("ATTACHMENT_NOT_FOUND");
      item ??= await directory(fdpath(scope), r.id, this.gid, false);
      const folder = fdpath(item),
        filename = path.basename(r.path);
      if (c.action === "info") return { items: [r] };
      if (c.action === "remove") {
        if (r.reservedBy) fail("ATTACHMENT_CONFLICT");
        this.totals.delete(workspace);
        for (const n of [filename, "extracted.txt", ".metadata.json"])
          await unlink(folder + "/" + n).catch((e) => {
            if (e.code !== "ENOENT") throw e;
          });
        await rmdir(fdpath(scope) + "/" + r.id);
        return { items: [] };
      }
      if (c.action === "chunk" && (r.ready || r.reservedBy))
        throw new AttachmentFailure("ATTACHMENT_INVALID");
      const h = await open(
        folder + "/" + filename,
        (c.action === "chunk" ? constants.O_RDWR : constants.O_RDONLY) |
          constants.O_NOFOLLOW |
          constants.O_NONBLOCK,
      );
      try {
        const st = await h.stat();
        if (
          !st.isFile() ||
          st.nlink !== 1 ||
          st.uid !== process.getuid!() ||
          st.mode & 0o022
        )
          fail("ATTACHMENT_INVALID");
        if (c.action === "chunk") {
          if (
            r.ready ||
            r.reservedBy ||
            !Number.isSafeInteger(c.offset) ||
            c.offset < 0 ||
            !c.data ||
            c.data.length > Math.ceil(limits.chunk / 3) * 4 ||
            !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
              c.data,
            )
          )
            fail("ATTACHMENT_INVALID");
          const bytes = Buffer.from(c.data, "base64");
          if (bytes.length > limits.chunk || c.offset + bytes.length > r.size)
            fail("ATTACHMENT_LIMIT");
          if (c.offset < st.size) {
            const old = Buffer.alloc(bytes.length);
            const read = await h.read(old, 0, old.length, c.offset);
            if (read.bytesRead !== bytes.length || !old.equals(bytes))
              fail("ATTACHMENT_CONFLICT");
          } else {
            if (c.offset !== st.size) fail("ATTACHMENT_CONFLICT");
            let written = 0;
            while (written < bytes.length) {
              const n = (
                await h.write(
                  bytes,
                  written,
                  bytes.length - written,
                  c.offset + written,
                )
              ).bytesWritten;
              if (!n) fail("ATTACHMENT_UNAVAILABLE");
              written += n;
            }
          }
          r.offset = (await h.stat()).size;
          await h.sync();
          await writeRecord(folder, r);
          return { items: [r] };
        }
        if (c.action === "read") {
          if (
            !r.ready ||
            !Number.isSafeInteger(c.offset) ||
            c.offset < 0 ||
            c.offset > r.size
          )
            fail("ATTACHMENT_INVALID");
          const bytes = Buffer.alloc(Math.min(limits.chunk, r.size - c.offset));
          const read = await h.read(bytes, 0, bytes.length, c.offset);
          return {
            items: [r],
            data: bytes.subarray(0, read.bytesRead).toString("base64"),
          };
        }
        if (st.size !== r.size) fail("ATTACHMENT_CONFLICT");
        if (r.ready) return { items: [r] };
        const sha = createHash("sha256"),
          buffer = Buffer.alloc(limits.chunk);
        let offset = 0;
        while (offset < r.size) {
          const n = (
            await h.read(
              buffer,
              0,
              Math.min(buffer.length, r.size - offset),
              offset,
            )
          ).bytesRead;
          if (!n) fail("ATTACHMENT_CONFLICT");
          sha.update(buffer.subarray(0, n));
          offset += n;
        }
        const magic = Buffer.alloc(16);
        await h.read(magic, 0, 16, 0);
        r.mime =
          magic.subarray(0, 5).toString() === "%PDF-"
            ? "application/pdf"
            : magic
                  .subarray(0, 8)
                  .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
              ? "image/png"
              : magic[0] === 255 && magic[1] === 216
                ? "image/jpeg"
                : magic.toString("ascii", 0, 4) === "RIFF" &&
                    magic.toString("ascii", 8, 12) === "WEBP"
                  ? "image/webp"
                  : /^GIF8[79]a/.test(magic.toString("ascii"))
                    ? "image/gif"
                    : "application/octet-stream";
        const extracted = await extract(h, r.name);
        r.extraction = extracted.note;
        if (extracted.text?.trim()) {
          const extractionTemp = folder + "/.extracted-" + crypto.randomUUID();
          const out = await open(extractionTemp, "wx", 0o640);
          try {
            await out.chown(process.getuid!(), this.gid);
            await out.chmod(0o440);
            await out.writeFile(extracted.text);
            await out.sync();
          } finally {
            await out.close();
          }
          await rename(extractionTemp, folder + "/extracted.txt");
          r.textPath = path.posix.dirname(r.path) + "/extracted.txt";
        }
        r.sha256 = sha.digest("hex");
        r.offset = r.size;
        r.ready = true;
        await chmod(folder + "/" + filename, 0o440);
        await writeRecord(folder, r);
        return { items: [r] };
      } finally {
        await h.close();
      }
    } finally {
      await item?.close();
      await scope?.close();
      await base?.close();
      await root.close();
    }
  }
}
