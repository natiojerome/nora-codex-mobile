import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import type { AccountAccess } from "../server/contracts/account.js";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, symlink, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { AccountLibrary } from "../server/application/library.js";
import { FileLibraryState } from "../server/modules/library/state.js";
import {
  libraryCanonical,
  libraryHash,
  validateLibrary,
} from "../server/core/library.js";
import {
  LibraryFailure,
  type LibraryLocalEntry,
  type LibraryRemote,
  type LibraryLocal,
  type LibraryArtifact,
  type LibrarySnapshot,
  type LibraryManifest,
} from "../server/contracts/library.js";
const file = (path: string, value: string | Uint8Array) => ({
  path,
  base64: Buffer.from(value).toString("base64"),
});
const entry = (): LibraryLocalEntry => ({
  key: "private/source/example",
  kind: "skill",
  name: "example",
  scope: "profile",
  metadata: { enabled: true },
  dependencies: [],
  files: [
    file("SKILL.md", "---\nname: example\ndescription: Check\n---\nCheck\n"),
    file("assets/data.bin", new Uint8Array([0, 255, 1])),
  ],
});
const fingerprint = (e: LibraryLocalEntry | undefined) =>
  libraryHash(libraryCanonical(e ?? null));
function fixture() {
  let entries = [entry()],
    online = true,
    loseReply = false,
    failRestore = false;
  const snapshots = new Map<
      string,
      LibrarySnapshot & { manifest: LibraryManifest }
    >(),
    receipts = new Map<string, LibrarySnapshot>(),
    blobs = new Map<string, string>(),
    restored = new Map<string, { key: string }>();
  let commits = 0,
    localWrites = 0;
  const remote: LibraryRemote = {
    available: () => online,
    putBlob: async (d, b) => {
      if (!online) throw new LibraryFailure("UNAVAILABLE");
      blobs.set(d, b);
    },
    getBlob: async (d) => ({
      base64: blobs.get(d)!,
      size: Buffer.from(blobs.get(d)!, "base64").length,
    }),
    head: async (i) =>
      [...snapshots.values()].filter((s) => s.installationId === i).at(-1) ??
      null,
    commit: async (input) => {
      commits++;
      validateLibrary(input.manifest);
      const previous = receipts.get(input.operationId);
      if (previous) return previous;
      const head = await remote.head(input.installationId);
      if ((head?.revision ?? 0) !== input.expectedRevision)
        throw new LibraryFailure("CONFLICT");
      const snapshot = {
        id: randomUUID(),
        installationId: input.installationId,
        sourceLabel: input.sourceLabel,
        revision: input.expectedRevision + 1,
        version: 1,
        digest: libraryHash(libraryCanonical(input.manifest)),
        createdAt: new Date().toISOString(),
        archived: false,
        artifactCount: input.manifest.artifacts.length,
        byteCount: input.manifest.artifacts
          .flatMap((a) => a.files)
          .reduce((sum, f) => sum + f.size, 0),
      };
      receipts.set(input.operationId, snapshot);
      snapshots.set(snapshot.id, {
        ...snapshot,
        manifest: structuredClone(input.manifest),
      });
      if (loseReply) {
        loseReply = false;
        throw new LibraryFailure("OUTCOME_UNKNOWN");
      }
      return snapshot;
    },
    receipt: async (id) => {
      if (!online) throw new LibraryFailure("UNAVAILABLE");
      return receipts.get(id) ?? null;
    },
    list: async () => ({ items: [...snapshots.values()], nextCursor: null }),
    get: async (id) => snapshots.get(id)!,
  };
  const match = (a: LibraryArtifact) =>
    entries.find((e) => e.kind === a.kind && e.name === a.name);
  const local: LibraryLocal = {
    capture: async () => structuredClone(entries),
    inspect: async (a, files) => {
      const e = match(a);
      return {
        action: !e
          ? "create"
          : libraryCanonical(e.files) === libraryCanonical(files) &&
              libraryCanonical(e.metadata) === libraryCanonical(a.metadata)
            ? "same"
            : "conflict",
        fingerprint: fingerprint(e),
      };
    },
    restore: async (a, files, input) => {
      const replay = restored.get(input.operationId);
      if (replay) return replay;
      if (failRestore) {
        failRestore = false;
        throw new LibraryFailure("UNAVAILABLE");
      }
      const existing = match(a);
      if (fingerprint(existing) !== input.expectedFingerprint)
        throw new LibraryFailure("CONFLICT");
      const e: LibraryLocalEntry = {
        key: existing?.key ?? "restored/" + a.name,
        kind: a.kind,
        name: a.name,
        scope: a.scope,
        metadata: a.metadata,
        dependencies: [],
        files,
      };
      entries = entries.filter((item) => item !== existing);
      entries.push(e);
      localWrites++;
      const result = { key: e.key };
      restored.set(input.operationId, result);
      return result;
    },
  };
  return {
    remote,
    local,
    snapshots,
    blobs,
    get commits() {
      return commits;
    },
    get localWrites() {
      return localWrites;
    },
    get entries() {
      return entries;
    },
    set entries(e: LibraryLocalEntry[]) {
      entries = e;
    },
    set online(v: boolean) {
      online = v;
    },
    set loseReply(v: boolean) {
      loseReply = v;
    },
    set failRestore(v: boolean) {
      failRestore = v;
    },
  };
}
async function using(work: (folder: string) => Promise<void>) {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-library-"));
  try {
    await work(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
test("Library outbox survives offline and lost acknowledgments, retaining operation and exact bytes", () =>
  using(async (folder) => {
    const f = fixture(),
      state = new FileLibraryState(folder);
    f.online = false;
    const app = new AccountLibrary(state, f.local, f.remote);
    await assert.rejects(app.sync());
    const pending = (await state.read()).pending!;
    assert.ok(pending);
    assert.equal((await app.status()).state, "not_connected");
    f.online = true;
    f.loseReply = true;
    await assert.rejects(new AccountLibrary(state, f.local, f.remote).sync());
    assert.equal(
      (await state.read()).pending!.operationId,
      pending.operationId,
    );
    await new AccountLibrary(
      new FileLibraryState(folder),
      f.local,
      f.remote,
    ).sync();
    assert.equal(f.snapshots.size, 1);
    assert.equal(f.commits, 1);
    assert.equal((await app.status()).state, "saved");
    const binary = pending.manifest.artifacts[0]!.files.find((f) =>
      f.path.endsWith(".bin"),
    )!;
    assert.deepEqual(
      Buffer.from(f.blobs.get(binary.digest)!, "base64"),
      Buffer.from([0, 255, 1]),
    );
  }));
test("Concurrent captures serialize, preserve identity and save external edits without duplicate snapshots", () =>
  using(async (folder) => {
    const f = fixture(),
      state = new FileLibraryState(folder),
      app = new AccountLibrary(state, f.local, f.remote);
    await Promise.all([app.sync(), app.sync(), app.sync()]);
    assert.equal(f.snapshots.size, 1);
    const id = (await state.read()).identities[f.entries[0]!.key];
    f.entries[0]!.files[0] = file("SKILL.md", "Changed direct file");
    await app.sync();
    assert.equal(f.snapshots.size, 2);
    assert.equal((await state.read()).identities[f.entries[0]!.key], id);
  }));
test("Restore requires explicit replacements and detects modifications since preview", () =>
  using(async (folder) => {
    const f = fixture(),
      app = new AccountLibrary(new FileLibraryState(folder), f.local, f.remote);
    const snapshot = (await app.sync())!;
    f.entries[0]!.files[0] = file("SKILL.md", "Changed");
    const preview = await app.preview(snapshot.id),
      selected = [preview.items[0]!.id];
    assert.equal(preview.items[0]!.action, "conflict");
    await assert.rejects(
      app.restore({
        id: randomUUID(),
        previewId: preview.id,
        selected,
        replacements: [],
      }),
      (e) => e instanceof LibraryFailure && e.code === "CONFLICT",
    );
    f.entries[0]!.files[0] = file("SKILL.md", "Changed after preview");
    const job = await app.restore({
      id: randomUUID(),
      previewId: preview.id,
      selected,
      replacements: selected,
    });
    assert.equal(job.status, "failed");
    assert.equal(job.error, "CONFLICT");
    assert.ok(job.checkpointId);
    assert.equal(f.localWrites, 0);
  }));
test("Clean restore preserves bytes, checkpoints first and resumes journal without applying twice", () =>
  using(async (folder) => {
    const f = fixture(),
      state = new FileLibraryState(folder),
      app = new AccountLibrary(state, f.local, f.remote);
    const snapshot = (await app.sync())!;
    const original = structuredClone(f.entries[0]!.files);
    f.entries = [];
    const preview = await app.preview(snapshot.id),
      selected = [preview.items[0]!.id],
      input = {
        id: randomUUID(),
        previewId: preview.id,
        selected,
        replacements: [],
      };
    f.failRestore = true;
    const failed = await app.restore(input);
    assert.equal(failed.status, "failed");
    assert.ok(failed.checkpointId);
    assert.equal(f.snapshots.get(failed.checkpointId!)!.artifactCount, 0);
    const completed = await new AccountLibrary(
      new FileLibraryState(folder),
      f.local,
      f.remote,
    ).restore(input);
    assert.equal(completed.status, "completed");
    assert.deepEqual(
      f.entries[0]!.files,
      original.sort((a, b) => (a.path < b.path ? -1 : 1)),
    );
    assert.equal(f.localWrites, 1);
    await app.restore(input);
    assert.equal(f.localWrites, 1);
    await app.sync();
    assert.equal(
      (await state.read()).identities[f.entries[0]!.key],
      selected[0],
    );
  }));
test("Tampered remote files fail preview before any local restore", () =>
  using(async (folder) => {
    const f = fixture(),
      app = new AccountLibrary(
        new FileLibraryState(path.join(folder, "source")),
        f.local,
        f.remote,
      ),
      snapshot = (await app.sync())!;
    const digest = f.snapshots.get(snapshot.id)!.manifest.artifacts[0]!
      .files[0]!.digest;
    f.blobs.set(digest, Buffer.from("corrupt").toString("base64"));
    const clean = new AccountLibrary(
      new FileLibraryState(path.join(folder, "clean")),
      f.local,
      f.remote,
    );
    await assert.rejects(clean.preview(snapshot.id));
    assert.equal(f.localWrites, 0);
  }));
test("Private state rejects symbolic links, unsafe permissions and corrupt blobs", () =>
  using(async (folder) => {
    const state = new FileLibraryState(folder);
    await Promise.all([state.read(), state.read()]);
    assert.equal(
      (await stat(path.join(folder, "index.json"))).mode & 0o777,
      0o600,
    );
    const bytes = Buffer.from("test"),
      digest = libraryHash(bytes);
    await state.putBlob(digest, bytes.toString("base64"));
    await writeFile(path.join(folder, "blob-" + digest), "corrupt");
    await assert.rejects(state.getBlob(digest));
    await rm(path.join(folder, "index.json"));
    await symlink("/etc/passwd", path.join(folder, "index.json"));
    await assert.rejects(state.read());
  }));

test("Library browser routes enforce account cookies, origin, profile binding and closed restore inputs", () =>
  using(async (folder) => {
    const owner = randomUUID(),
      other = randomUUID(),
      auth = new BrowserAuth(path.join(folder, "auth"));
    await auth.init();
    const f = fixture(),
      library = new AccountLibrary(
        new FileLibraryState(path.join(folder, "library")),
        f.local,
        f.remote,
      );
    const accounts: AccountAccess = {
      state: () => ({
        required: true,
        configured: true,
        server: "https://mcps.example.test",
        account: { id: owner, email: "fixture@example.test" },
        services: [],
      }),
      connect: async () => ({ status: "unavailable" }),
      cancel: () => undefined,
      start: async () => {
        throw Error("unused");
      },
      poll: async () => ({ status: "expired" }),
    };
    let calls = 0;
    const app = buildBrowser({
      origin: "https://dev.natio.re",
      auth,
      accounts,
      library: () => {
        calls++;
        return library;
      },
      apiOrigin: "http://127.0.0.1:1",
      apiToken: "synthetic-unused",
    });
    const token = await auth.issue(owner),
      foreign = await auth.issue(other),
      headers = {
        cookie: auth.cookie(token),
        origin: "https://dev.natio.re",
        "x-nora-account": owner,
      };
    try {
      assert.equal(
        (await app.inject({ url: "/ui/library/status" })).statusCode,
        401,
      );
      assert.equal(
        (
          await app.inject({
            url: "/ui/library/status",
            headers: { cookie: auth.cookie(foreign) },
          })
        ).statusCode,
        401,
      );
      assert.equal(
        (
          await app.inject({
            url: "/ui/library/status",
            headers: { ...headers, origin: "https://evil.test" },
          })
        ).statusCode,
        403,
      );
      assert.equal(
        (
          await app.inject({
            method: "POST",
            url: "/ui/library/sync",
            headers: { cookie: headers.cookie },
            payload: {},
          })
        ).statusCode,
        403,
      );
      assert.equal(
        (
          await app.inject({
            method: "POST",
            url: "/ui/library/sync",
            headers: { ...headers, "x-nora-account": other },
            payload: {},
          })
        ).statusCode,
        409,
      );
      assert.equal(calls, 0);
      assert.equal(
        (await app.inject({ url: "/ui/library/status", headers })).statusCode,
        200,
      );
      assert.equal(
        (
          await app.inject({
            method: "POST",
            url: "/ui/library/restore",
            headers,
            payload: {
              id: randomUUID(),
              previewId: randomUUID(),
              selected: [randomUUID()],
              replacements: [],
              owner: other,
            },
          })
        ).statusCode,
        400,
      );
      assert.equal(
        (
          await app.inject({
            method: "POST",
            url: "/ui/library/sync",
            headers,
            payload: {},
          })
        ).statusCode,
        200,
      );
      assert.equal(f.snapshots.size, 1);
      await auth.logout(token);
      assert.equal(
        (await app.inject({ url: "/ui/library/status", headers })).statusCode,
        401,
      );
    } finally {
      await app.close();
    }
  }));

test("A cancelled restore receipt cannot resurrect an abandoned operation", () =>
  using(async (folder) => {
    const f = fixture(),
      app = new AccountLibrary(new FileLibraryState(folder), f.local, f.remote),
      snapshot = (await app.sync())!;
    f.entries = [];
    const preview = await app.preview(snapshot.id),
      input = {
        id: randomUUID(),
        previewId: preview.id,
        selected: preview.items.map((i) => i.id),
        replacements: [],
      };
    f.failRestore = true;
    assert.equal((await app.restore(input)).status, "failed");
    await app.discard();
    assert.equal((await app.restore(input)).status, "cancelled");
    assert.equal(f.localWrites, 0);
    const fresh = await app.preview(snapshot.id);
    assert.equal(
      (await app.restore({ ...input, id: randomUUID(), previewId: fresh.id }))
        .status,
      "completed",
    );
    assert.equal(f.localWrites, 1);
  }));
