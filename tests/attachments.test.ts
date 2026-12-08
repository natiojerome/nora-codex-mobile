import { FileFailure } from "../server/contracts/workspace-files.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  readFile,
  rm,
  stat,
  symlink,
  link,
  unlink,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import Fastify from "fastify";
import { zipSync, strToU8 } from "fflate";
import { LocalAttachments } from "../server/modules/storage/attachments.js";
import { LocalWorkspaces } from "../server/modules/storage/workspaces.js";
import { Attachments } from "../server/application/attachments.js";
import {
  attachmentLimits,
  AttachmentFailure,
} from "../server/contracts/attachments.js";
import { registerAttachmentBroker } from "../server/interfaces/http/attachments.js";
import { LocalAttachmentsClient } from "../server/modules/engine-setup/attachments-client.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
const sid = "10000000-0000-4000-8000-000000000001",
  owner = "20000000-0000-4000-8000-000000000001";
async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "nora-attachments-"));
  await mkdir(root + "/one");
  await mkdir(root + "/two");
  const store = new LocalAttachments(
    new LocalWorkspaces(root),
    process.getgid!(),
  );
  return {
    root,
    store,
    close: () => rm(root, { recursive: true, force: true }),
  };
}
async function upload(
  store: LocalAttachments,
  name: string,
  bytes: Buffer,
  session = sid,
) {
  const id = randomUUID();
  await store.run("one", session, {
    action: "begin",
    id,
    name,
    size: bytes.length,
  });
  for (let offset = 0; offset < bytes.length; offset += attachmentLimits.chunk)
    await store.run("one", session, {
      action: "chunk",
      id,
      offset,
      data: bytes
        .subarray(offset, offset + attachmentLimits.chunk)
        .toString("base64"),
    });
  return (await store.run("one", session, { action: "finish", id })).items[0]!;
}
function pdf() {
  const stream = "BT /F1 14 Tf 50 700 Td (Bonjour Nora document PDF) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let out = "%PDF-1.4\n",
    offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(out));
    out += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = Buffer.byteLength(out);
  out +=
    "xref\n0 6\n0000000000 65535 f \n" +
    offsets
      .slice(1)
      .map((n) => String(n).padStart(10, "0") + " 00000 n \n")
      .join("") +
    `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out);
}
test("Attachments: chunk replay, divergent data, immutable finalization, restart and large exact original", async () => {
  const f = await fixture();
  try {
    const id = randomUUID(),
      bytes = Buffer.alloc(attachmentLimits.file - 1, 117);
    await f.store.run("one", sid, {
      action: "begin",
      id,
      name: "archive.bin",
      size: bytes.length,
    });
    const data = bytes.subarray(0, attachmentLimits.chunk).toString("base64");
    await f.store.run("one", sid, { action: "chunk", id, offset: 0, data });
    await f.store.run("one", sid, { action: "chunk", id, offset: 0, data });
    await assert.rejects(
      f.store.run("one", sid, {
        action: "chunk",
        id,
        offset: 0,
        data: Buffer.alloc(attachmentLimits.chunk, 3).toString("base64"),
      }),
      /ATTACHMENT_CONFLICT/,
    );
    await assert.rejects(
      f.store.run("one", sid, { action: "finish", id }),
      /ATTACHMENT_CONFLICT/,
    );
    const restart = new LocalAttachments(
      new LocalWorkspaces(f.root),
      process.getgid!(),
    );
    for (
      let offset = attachmentLimits.chunk;
      offset < bytes.length;
      offset += attachmentLimits.chunk
    )
      await restart.run("one", sid, {
        action: "chunk",
        id,
        offset,
        data: bytes
          .subarray(offset, offset + attachmentLimits.chunk)
          .toString("base64"),
      });
    const ready = (await restart.run("one", sid, { action: "finish", id }))
      .items[0]!;
    assert.equal(ready.size, bytes.length);
    assert.equal(
      ready.sha256,
      createHash("sha256").update(bytes).digest("hex"),
    );
    assert.equal(ready.ready, true);
    assert.deepEqual(
      (await restart.run("one", sid, { action: "finish", id })).items[0],
      ready,
    );
    const actual = await readFile(path.join(f.root, "one", ready.path));
    assert.deepEqual(actual, bytes);
    await assert.rejects(
      restart.run("one", sid, {
        action: "begin",
        id: randomUUID(),
        name: "too.bin",
        size: attachmentLimits.file + 1,
      }),
      /ATTACHMENT_LIMIT/,
    );
    await assert.rejects(
      restart.run("one", sid, { action: "chunk", id, offset: 0, data }),
      /ATTACHMENT_INVALID/,
    );
  } finally {
    await f.close();
  }
});
test("Attachments: PDF and Office text extraction, bounded text, image signature and restrictive umask", async () => {
  const f = await fixture(),
    previous = process.umask(0o077);
  try {
    const document = await upload(f.store, "document.pdf", pdf());
    assert.equal(document.mime, "application/pdf");
    assert.match(
      await readFile(path.join(f.root, "one", document.textPath!), "utf8"),
      /Bonjour Nora document PDF/,
    );
    assert.equal(
      (await stat(path.join(f.root, "one/attachments"))).mode & 0o777,
      0o750,
    );
    assert.equal(
      (await stat(path.join(f.root, "one", document.path))).mode & 0o777,
      0o440,
    );
    const docx = await upload(
      f.store,
      "lettre.docx",
      Buffer.from(
        zipSync({
          "word/document.xml": strToU8(
            "<w:document><w:p><w:r><w:t>Bonjour &amp; document bureautique</w:t></w:r></w:p></w:document>",
          ),
        }),
      ),
    );
    assert.match(
      await readFile(path.join(f.root, "one", docx.textPath!), "utf8"),
      /Bonjour & document bureautique/,
    );
    const text = await upload(
      f.store,
      "long.csv",
      Buffer.from("a,b,c\n".repeat(200000)),
    );
    assert(
      (await stat(path.join(f.root, "one", text.textPath!))).size <= 800000,
    );
    assert.match(text.extraction!, /limité/);
    const image = await upload(
      f.store,
      "photo.png",
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6V9sAAAAASUVORK5CYII=",
        "base64",
      ),
    );
    assert.equal(image.mime, "image/png");
    const broken = await upload(
      f.store,
      "cassé.pdf",
      Buffer.from("%PDF-invalid"),
    );
    assert.equal(broken.ready, true);
    assert.match(broken.extraction!, /indisponible/);
    assert(!broken.textPath);
  } finally {
    process.umask(previous);
    await f.close();
  }
});
test("Attachments: reservations serialize, forbid withdrawal and do not duplicate or mix submissions", async () => {
  const f = await fixture();
  try {
    const r = await upload(f.store, "note.txt", Buffer.from("Données jointes")),
      key = randomUUID(),
      other = randomUUID(),
      mission = randomUUID();
    const results = await Promise.allSettled([
      f.store.run("one", sid, { action: "reserve", ids: [r.id], key }),
      f.store.run("one", sid, { action: "reserve", ids: [r.id], key: other }),
    ]);
    assert.equal(results[0]!.status, "fulfilled");
    assert.equal(results[1]!.status, "rejected");
    await assert.rejects(
      f.store.run("one", sid, { action: "remove", id: r.id }),
      /ATTACHMENT_CONFLICT/,
    );
    const app = new Attachments(
      { session: async () => ({ workspace: "one" }) as never },
      f.store,
    );
    const prompt = await app.reserve(sid, [r.id], key);
    assert.match(prompt, /NORA_ATTACHMENTS_V1/);
    assert(!prompt.includes("Données jointes"));
    assert(prompt.includes(r.path));
    assert.equal(prompt, await app.reserve(sid, [r.id], key));
    await f.store.run("one", sid, {
      action: "sent",
      ids: [r.id],
      key,
      missionId: mission,
    });
    assert.equal(
      (await f.store.run("one", sid, { action: "info", id: r.id })).items[0]!
        .missionId,
      mission,
    );
    await assert.rejects(
      f.store.run("one", sid, { action: "release", ids: [r.id], key }),
      /ATTACHMENT_CONFLICT/,
    );
    await assert.rejects(
      f.store.run("one", randomUUID(), { action: "reserve", ids: [r.id], key }),
      /ATTACHMENT_NOT_FOUND/,
    );
  } finally {
    await f.close();
  }
});
test("Attachments: count and aggregate quotas, path confinement, symlink and hardlink denial", async () => {
  const f = await fixture();
  try {
    for (let i = 0; i < 4; i++)
      await f.store.run("one", sid, {
        action: "begin",
        id: randomUUID(),
        name: `${i}.bin`,
        size: attachmentLimits.file,
      });
    await assert.rejects(
      f.store.run("one", sid, {
        action: "begin",
        id: randomUUID(),
        name: "over.bin",
        size: 1,
      }),
      /ATTACHMENT_LIMIT/,
    );
    const s = randomUUID();
    for (let i = 0; i < 20; i++)
      await f.store.run("one", s, {
        action: "begin",
        id: randomUUID(),
        name: `${i}.txt`,
        size: 0,
      });
    await assert.rejects(
      f.store.run("one", s, {
        action: "begin",
        id: randomUUID(),
        name: "over.txt",
        size: 0,
      }),
      /ATTACHMENT_LIMIT/,
    );
    for (const name of ["../escape", "a\\b", "a\0b"])
      await assert.rejects(
        f.store.run("one", randomUUID(), {
          action: "begin",
          id: randomUUID(),
          name,
          size: 1,
        }),
        /ATTACHMENT_INVALID/,
      );
    await assert.rejects(
      f.store.run("one", "../two", { action: "list" }),
      /ATTACHMENT_INVALID/,
    );
    const r = await upload(
        f.store,
        "secure.txt",
        Buffer.from("original"),
        randomUUID(),
      ),
      target = path.join(f.root, "one", r.path);
    await unlink(target);
    await symlink("/etc/hostname", target);
    await assert.rejects(
      f.store.run("one", r.path.split("/")[1]!, {
        action: "read",
        id: r.id,
        offset: 0,
      }),
      AttachmentFailure,
    );
    await unlink(target);
    await link(path.join(f.root, "one", r.textPath!), target);
    await assert.rejects(
      f.store.run("one", r.path.split("/")[1]!, {
        action: "read",
        id: r.id,
        offset: 0,
      }),
      /ATTACHMENT_INVALID/,
    );
  } finally {
    await f.close();
  }
});
test("Attachment HTTP and Unix: cookie/origin/profile/session guard, exact streamed download, original bytes and reserved submission", async () => {
  const f = await fixture(),
    api = Fastify();
  const submissions: Record<string, unknown>[] = [];
  api.post("/v1/missions", (req) => {
    submissions.push(req.body as Record<string, unknown>);
    return { id: "30000000-0000-4000-8000-000000000001" };
  });
  await api.listen({ port: 0, host: "127.0.0.1" });
  const control = Fastify();
  registerAttachmentBroker(control, f.store);
  const socket = f.root + "/control.sock";
  await control.listen({ path: socket });
  const auth = new BrowserAuth(f.root + "/browser");
  await auth.init();
  const cookie = "__Host-nora-session=" + (await auth.issue(owner));
  const attachments = new Attachments(
    {
      session: async (id) => {
        if (id !== sid) throw new AttachmentFailure("ATTACHMENT_NOT_FOUND");
        return { workspace: "one" } as never;
      },
    },
    new LocalAttachmentsClient(() => owner, socket),
  );
  const web = buildBrowser({
    origin: "https://nora.test",
    auth,
    apiToken: "test-token",
    apiOrigin: api.listeningOrigin,
    accounts: {
      state: () => ({ account: { id: owner, email: "fixture@example.test" } }),
    } as never,
    attachments,
  });
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    web.inject({
      method: "POST",
      url: `/ui/sessions/${sid}/attachments`,
      headers: { cookie, origin: "https://nora.test", ...headers },
      payload: body as object,
    });
  try {
    assert.equal(
      (await web.inject({ url: `/ui/sessions/${sid}/attachments` })).statusCode,
      401,
    );
    assert.equal(
      (await post({ action: "list" }, { origin: "https://other.test" }))
        .statusCode,
      403,
    );
    assert.equal(
      (
        await post(
          { action: "begin", id: randomUUID(), name: "x", size: 0 },
          { "x-nora-account": randomUUID() },
        )
      ).statusCode,
      409,
    );
    const bytes = Buffer.from("Contenu à conserver\n".repeat(50000)),
      id = randomUUID();
    assert.equal(
      (
        await post({
          action: "begin",
          id,
          name: "fichier.txt",
          size: bytes.length,
        })
      ).statusCode,
      200,
    );
    for (
      let offset = 0;
      offset < bytes.length;
      offset += attachmentLimits.chunk
    )
      assert.equal(
        (
          await post({
            action: "chunk",
            id,
            offset,
            data: bytes
              .subarray(offset, offset + attachmentLimits.chunk)
              .toString("base64"),
          })
        ).statusCode,
        200,
      );
    assert.equal((await post({ action: "finish", id })).statusCode, 200);
    const raw = `/ui/sessions/${sid}/attachments/${id}/raw?profile=${owner}`;
    const downloaded = await web.inject({ url: raw, headers: { cookie } });
    assert.equal(downloaded.statusCode, 200);
    assert.deepEqual(downloaded.rawPayload, bytes);
    assert.match(
      String(downloaded.headers["content-disposition"]),
      /^attachment;/,
    );
    assert.equal(
      (
        await web.inject({
          url: raw.replace(owner, randomUUID()),
          headers: { cookie },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await web.inject({
          url: raw.replace(sid, randomUUID()),
          headers: { cookie },
        })
      ).statusCode,
      404,
    );
    const key = randomUUID(),
      mission = await web.inject({
        method: "POST",
        url: "/ui/missions",
        headers: {
          cookie,
          origin: "https://nora.test",
          "idempotency-key": key,
        },
        payload: {
          workspace: "one",
          sessionId: sid,
          prompt: "Lis le fichier",
          displayPrompt: "Lis le fichier",
          maxAttempts: 1,
          attachmentIds: [id],
        },
      });
    assert.equal(mission.statusCode, 200);
    assert.equal(submissions.length, 1);
    assert(!("attachmentIds" in submissions[0]!));
    assert.match(String(submissions[0]!.prompt), /NORA_ATTACHMENTS_V1/);
    assert(!String(submissions[0]!.prompt).includes("Contenu à conserver"));
    assert.equal(
      (await attachments.run(sid, { action: "info", id })).items[0]!.missionId,
      mission.json().id,
    );
  } finally {
    await web.close();
    await control.close();
    await api.close();
    await f.close();
  }
});

test("Attachment authorization rejects a foreign session before accessing storage", async () => {
  let reads = 0;
  const app = new Attachments(
    {
      session: async () => {
        throw new FileFailure("FILE_NOT_FOUND");
      },
    },
    {
      run: async () => {
        reads++;
        return { items: [] };
      },
    },
  );
  await assert.rejects(
    app.run(sid, { action: "list" }),
    /ATTACHMENT_NOT_FOUND/,
  );
  assert.equal(reads, 0);
});
