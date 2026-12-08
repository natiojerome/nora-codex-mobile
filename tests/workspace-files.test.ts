import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, symlink, link, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { LocalWorkspaces } from "../server/modules/storage/workspaces.js";
import { LocalWorkspaceFiles } from "../server/modules/storage/workspace-files.js";
import { WorkspaceFiles } from "../server/application/workspace-files.js";
import { DomainError } from "../server/contracts/mission.js";
import { registerWorkspaceFiles } from "../server/interfaces/http/workspace-files.js";
test("Workspace files: bounded reads, directories, traversal, secrets, symlinks and hardlinks", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "nora-files-"));
  try {
    await mkdir(path.join(root, "one/docs"), { recursive: true });
    await mkdir(path.join(root, "two"));
    await writeFile(
      path.join(root, "one/docs/été.md"),
      "Bonjour é\n<script>alert(1)</script>",
    );
    await writeFile(path.join(root, "secret.txt"), "foreign");
    await symlink(path.join(root, "secret.txt"), path.join(root, "one/link"));
    await symlink(path.join(root, "two"), path.join(root, "one/outside"));
    await link(path.join(root, "secret.txt"), path.join(root, "one/hard"));
    await writeFile(path.join(root, "one/huge.bin"), Buffer.alloc(8388609));
    await writeFile(path.join(root, "one/.env"), "private");
    const files = new LocalWorkspaceFiles(new LocalWorkspaces(root));
    const read = await files.read("one", "docs/été.md");
    assert.equal(read.kind, "file");
    if (read.kind !== "file") throw Error();
    assert.equal(
      Buffer.from(read.base64, "base64").toString(),
      "Bonjour é\n<script>alert(1)</script>",
    );
    assert.equal(read.mime, "text/plain");
    assert.match(read.modifiedAt ?? "", /^\d{4}-\d{2}-\d{2}T/);
    assert.deepEqual(
      await files.read("one", path.join(root, "one/docs/été.md")),
      read,
    );
    const dir = await files.read("one", "");
    assert.equal(dir.kind, "directory");
    if (dir.kind !== "directory") throw Error();
    assert(
      !dir.entries.some((e) => ["link", "outside", ".env"].includes(e.name)),
    );
    assert.equal(dir.parent, null);
    for (const name of [
      "../secret.txt",
      path.join(root, "secret.txt"),
      "docs/../hard",
      ".env",
      "link",
      "outside/report.txt",
      "hard",
      "x\\y",
      "a\0b",
      "credentials",
      "x.key",
    ]) {
      await assert.rejects(
        files.read("one", name),
        (e) => ["FILE_DENIED", "FILE_NOT_FOUND"].includes((e as Error).message),
        name,
      );
    }
    await assert.rejects(files.read("one", "huge.bin"), /FILE_TOO_LARGE/);
    await assert.rejects(files.read("one", "missing"), /FILE_NOT_FOUND/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test("File application authorizes the scoped session before touching any workspace", async () => {
  let reads = 0;
  const files = new WorkspaceFiles(
    {
      session: async () => {
        throw new DomainError("NOT_FOUND", "Conversation introuvable");
      },
    },
    {
      read: async () => {
        reads++;
        throw Error();
      },
    },
  );
  await assert.rejects(
    files.read("10000000-0000-4000-8000-000000000001", "report.pdf"),
    /Conversation/,
  );
  assert.equal(reads, 0);
});
test("Files HTTP validates query and returns explicit bounded failure", async () => {
  const app = Fastify();
  const files = new WorkspaceFiles(
    { session: async () => ({ workspace: "one" }) as never },
    {
      read: async () => {
        const { FileFailure } =
          await import("../server/contracts/workspace-files.js");
        throw new FileFailure("FILE_TOO_LARGE");
      },
    },
  );
  registerWorkspaceFiles(app, files);
  try {
    const res = await app.inject({
      url: "/v1/sessions/10000000-0000-4000-8000-000000000001/files?path=large.pdf",
    });
    assert.equal(res.statusCode, 413);
    assert.equal(res.json().error.code, "FILE_TOO_LARGE");
    assert.equal(res.headers["cache-control"], "no-store");
  } finally {
    await app.close();
  }
});

test("File broker Unix transport: profile resolver blocks foreign workspace and carries files above 2 MiB", async () => {
  const { buildEngineSetup } =
    await import("../server/interfaces/http/engine-setup.js");
  const { LocalWorkspaceFileClient } =
    await import("../server/modules/engine-setup/files-client.js");
  const { ProfileWorkspaces } =
    await import("../server/modules/storage/profile-workspaces.js");
  const { chmod } = await import("node:fs/promises");
  const root = await mkdtemp(path.join(os.tmpdir(), "nora-file-rpc-"));
  let app: ReturnType<typeof buildEngineSetup> | undefined;
  try {
    const owner = "10000000-0000-4000-8000-000000000001",
      foreign = "10000000-0000-4000-8000-000000000002";
    for (const [name, accountId] of [
      ["one", owner],
      ["two", foreign],
    ]) {
      await mkdir(path.join(root, name!));
      await writeFile(
        path.join(root, name!, ".nora-project.json"),
        JSON.stringify({ accountId }),
        { mode: 0o600 },
      );
      await chmod(path.join(root, name!, ".nora-project.json"), 0o600);
      await writeFile(
        path.join(root, name!, "report.bin"),
        Buffer.alloc(3 * 1024 * 1024, 65),
      );
    }
    const reader = new LocalWorkspaceFiles(
      new ProfileWorkspaces(
        new LocalWorkspaces(root),
        {
          prepare: async () => {
            throw Error("No implicit creation");
          },
        },
        owner,
        false,
      ),
    );
    app = buildEngineSetup(
      {} as never,
      undefined,
      undefined,
      undefined,
      undefined,
      reader,
    );
    const socket = path.join(root, "files.sock");
    await app.listen({ path: socket });
    const client = new LocalWorkspaceFileClient(() => owner, socket);
    const content = await client.read("one", "report.bin");
    assert.equal(content.kind, "file");
    if (content.kind !== "file") throw Error();
    assert.equal(content.bytes, 3 * 1024 * 1024);
    assert.equal(Buffer.from(content.base64, "base64").length, content.bytes);
    await assert.rejects(client.read("two", "report.bin"));
    await assert.rejects(
      client.read("one", "../two/report.bin"),
      /FILE_DENIED/,
    );
  } finally {
    await app?.close();
    await rm(root, { recursive: true, force: true });
  }
});

test("File reader bounds concurrent reads across profiles and releases failed slots", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => {
    release = r;
  });
  const reader = new LocalWorkspaceFiles({
    resolve: async () => {
      await gate;
      throw Error("unavailable");
    },
  });
  const first = reader.read("one", "").catch((e) => e),
    second = reader.read("two", "").catch((e) => e);
  await assert.rejects(reader.read("three", ""), /FILE_BUSY/);
  release();
  await Promise.all([first, second]);
  await assert.rejects(reader.read("one", ""), /FILE_UNAVAILABLE/);
});

test("Raw image transport: profile binding, exact binary, original filename, attachment-only active formats", async () => {
  const owner = "10000000-0000-4000-8000-000000000001",
    bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  let reads = 0;
  const files = new WorkspaceFiles(
    { session: async () => ({ workspace: "one" }) as never },
    {
      read: async (_workspace, path) => {
        reads++;
        return {
          kind: "file",
          path,
          parent: "",
          name: "été.png",
          mime: path === "active.html" ? "text/html" : "image/png",
          bytes: bytes.length,
          base64: bytes.toString("base64"),
        };
      },
    },
  );
  const app = Fastify();
  registerWorkspaceFiles(app, files, "/ui", () => owner);
  const url =
    "/ui/sessions/" + owner + "/files/raw?path=image.png&profile=" + owner;
  try {
    let res = await app.inject({ url });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.rawPayload, bytes);
    assert.equal(res.headers["content-type"], "image/png");
    assert.match(
      String(res.headers["content-disposition"]),
      /^inline; filename\*=UTF-8''%C3%A9t%C3%A9.png$/,
    );
    assert.equal(res.headers["cache-control"], "no-store");
    res = await app.inject({ url: url + "&download=true" });
    assert.match(String(res.headers["content-disposition"]), /^attachment;/);
    const before = reads;
    res = await app.inject({
      url: url.replace(
        "profile=" + owner,
        "profile=10000000-0000-4000-8000-000000000002",
      ),
    });
    assert.equal(res.statusCode, 403);
    assert.equal(reads, before);
    res = await app.inject({ url: url.replace("image.png", "active.html") });
    assert.equal(res.statusCode, 415);
    res = await app.inject({
      url: url.replace("image.png", "active.html") + "&download=true",
    });
    assert.equal(res.statusCode, 200);
    assert.match(String(res.headers["content-disposition"]), /^attachment;/);
  } finally {
    await app.close();
  }
});
