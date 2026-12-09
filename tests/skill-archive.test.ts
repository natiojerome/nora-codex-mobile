import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  readFile,
  rm,
  chmod,
  readdir,
  stat,
  symlink,
  rename,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { LocalSkillArchive } from "../server/modules/skills/archive.js";
import { LocalWorkspaces } from "../server/modules/storage/workspaces.js";
import { hash } from "../server/modules/skills/validate.js";
import { SkillFailure, type NativeSkills } from "../server/contracts/skills.js";
const file = (path: string, body: string | Uint8Array) => ({
  path,
  base64: Buffer.from(body).toString("base64"),
});
const files = [
  file(
    "SKILL.md",
    "---\nname: evidence\ndescription: Check files\n---\n\nUse scripts/check.sh.\n",
  ),
  file("scripts/check.sh", "#!/bin/sh\nexit 0\n"),
  file("assets/value.bin", new Uint8Array([0, 255, 1])),
];
async function using(
  work: (ctx: Awaited<ReturnType<typeof fixture>>) => Promise<void>,
) {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-skill-archive-"));
  try {
    await work(await fixture(folder));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
async function fixture(folder: string) {
  const home = path.join(folder, "home"),
    workspaces = path.join(folder, "workspaces"),
    demo = path.join(workspaces, "demo"),
    state = path.join(folder, "receipts"),
    accountId = randomUUID();
  for (const dir of [home, workspaces, demo]) {
    await mkdir(dir);
    await chmod(dir, 0o750);
  }
  let busy = false,
    failActivation = false,
    loseAck = false,
    publications = 0;
  const enabled = new Map<string, boolean>();
  const catalog: NativeSkills = {
    list: async (workspace) => {
      const roots = [
          path.join(home, "skills"),
          path.join(demo, ".agents", "skills"),
        ],
        items = [];
      for (const root of roots) {
        let names: string[];
        try {
          names = await readdir(root);
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code === "ENOENT") continue;
          throw e;
        }
        for (const name of names) {
          try {
            await readFile(path.join(root, name, "SKILL.md"));
            items.push({
              id: hash(path.join(root, name, "SKILL.md")),
              name,
              description: "Check files",
              scope: "user" as const,
              enabled: enabled.get(name) ?? true,
            });
          } catch (e) {
            if ((e as NodeJS.ErrnoException).code === "ENOENT") continue;
            throw e;
          }
        }
      }
      return { workspace, revision: "r", items, warnings: 0, truncated: false };
    },
    set: async () => {
      throw Error("nested setter forbidden");
    },
  };
  const archive = new LocalSkillArchive({
    home,
    state,
    accountId,
    workspaces: new LocalWorkspaces(workspaces),
    owned: async () => [],
    catalog,
    uid: process.getuid!(),
    gid: process.getgid!(),
    publish: async (_workspace, _canonical, value, publish) => {
      if (busy) throw new SkillFailure("BUSY_RUNS");
      publications++;
      const transaction = await publish();
      try {
        if (failActivation) {
          failActivation = false;
          throw new SkillFailure("OUTCOME_UNKNOWN");
        }
        enabled.set("evidence", value);
        await transaction.commit();
      } catch (e) {
        await transaction.rollback();
        throw e;
      }
      if (loseAck) {
        loseAck = false;
        throw new SkillFailure("OUTCOME_UNKNOWN");
      }
    },
  });
  return {
    archive,
    home,
    demo,
    folder,
    set busy(v: boolean) {
      busy = v;
    },
    set failActivation(v: boolean) {
      failActivation = v;
    },
    set loseAck(v: boolean) {
      loseAck = v;
    },
    get publications() {
      return publications;
    },
  };
}
test("Skill archive restores binary resources and executable bits into a clean installation, without execution", () =>
  using(async (f) => {
    const input = {
      placement: "installation" as const,
      name: "evidence",
      enabled: false,
      executablePaths: ["scripts/check.sh"],
      files,
    };
    const preview = await f.archive.inspect(input);
    assert.equal(preview.action, "create");
    const operation = {
      ...input,
      operationId: randomUUID(),
      expectedFingerprint: preview.fingerprint,
    };
    await f.archive.restore(operation);
    const content = await f.archive.export("installation:evidence");
    assert.equal(content.enabled, false);
    assert.deepEqual(
      content.files.map((f) => f.path),
      ["SKILL.md", "assets/value.bin", "scripts/check.sh"],
    );
    assert.deepEqual(
      Buffer.from(content.files[1]!.base64, "base64"),
      Buffer.from([0, 255, 1]),
    );
    assert.deepEqual(content.executablePaths, ["scripts/check.sh"]);
    assert.equal(
      (await stat(path.join(f.home, "skills/evidence/scripts/check.sh"))).mode &
        0o777,
      0o750,
    );
    assert.equal((await f.archive.inspect(input)).action, "same");
    f.loseAck = true;
    await assert.rejects(f.archive.restore(operation));
    await f.archive.restore(operation);
    assert.equal((await f.archive.inventory()).length, 1);
  }));
test("Skill restoration rolls files back on activation failure and resumes the same operation", () =>
  using(async (f) => {
    const input = {
      placement: "personal" as const,
      name: "evidence",
      enabled: true,
      executablePaths: [],
      files,
    };
    const preview = await f.archive.inspect(input),
      operation = {
        ...input,
        operationId: randomUUID(),
        expectedFingerprint: preview.fingerprint,
      };
    f.failActivation = true;
    await assert.rejects(f.archive.restore(operation));
    assert.equal((await f.archive.inspect(input)).action, "create");
    await f.archive.restore(operation);
    assert.equal((await f.archive.inspect(input)).action, "same");
    const changed = {
      ...input,
      files: files.map((x) =>
        x.path === "SKILL.md"
          ? file(
              x.path,
              Buffer.from(x.base64, "base64").toString() + "New instructions\n",
            )
          : x,
      ),
    };
    const next = await f.archive.inspect(changed);
    assert.equal(next.action, "conflict");
    f.failActivation = true;
    const replace = {
      ...changed,
      operationId: randomUUID(),
      expectedFingerprint: next.fingerprint,
    };
    await assert.rejects(f.archive.restore(replace));
    assert.equal((await f.archive.inspect(input)).action, "same");
    await f.archive.restore(replace);
    assert.equal((await f.archive.inspect(changed)).action, "same");
  }));
test("Native skill admission, stale previews, foreign projects and symlinks are enforced", () =>
  using(async (f) => {
    const input = {
      placement: "installation" as const,
      name: "evidence",
      enabled: true,
      executablePaths: [],
      files,
    };
    const preview = await f.archive.inspect(input),
      operation = {
        ...input,
        operationId: randomUUID(),
        expectedFingerprint: preview.fingerprint,
      };
    f.busy = true;
    await assert.rejects(
      f.archive.restore(operation),
      (e) => e instanceof SkillFailure && e.code === "BUSY_RUNS",
    );
    assert.equal((await f.archive.inspect(input)).action, "create");
    f.busy = false;
    await f.archive.restore(operation);
    await assert.rejects(
      f.archive.restore({ ...operation, operationId: randomUUID() }),
      (e) => e instanceof SkillFailure && e.code === "CONFLICT",
    );
    await assert.rejects(
      f.archive.inspect({
        ...input,
        placement: "project",
        projectId: randomUUID(),
      }),
      (e) => e instanceof SkillFailure && e.code === "NOT_FOUND",
    );
    const target = path.join(f.home, "skills/evidence/assets/value.bin");
    await rm(target);
    await symlink("/etc/passwd", target);
    await assert.rejects(
      f.archive.export("installation:evidence"),
      (e) => e instanceof SkillFailure && e.code === "INVALID",
    );
  }));
test("Skill journal recovers a crash after moving the old directory but before publishing its replacement", () =>
  using(async (f) => {
    const input = {
      placement: "installation" as const,
      name: "evidence",
      enabled: true,
      executablePaths: [],
      files,
    };
    const first = await f.archive.inspect(input);
    await f.archive.restore({
      ...input,
      operationId: randomUUID(),
      expectedFingerprint: first.fingerprint,
    });
    const desired = {
        ...input,
        files: files.map((x) =>
          x.path === "SKILL.md"
            ? file(
                x.path,
                Buffer.from(x.base64, "base64").toString() + "Changed\n",
              )
            : x,
        ),
      },
      preview = await f.archive.inspect(desired),
      id = randomUUID();
    f.failActivation = true;
    await assert.rejects(
      f.archive.restore({
        ...desired,
        operationId: id,
        expectedFingerprint: preview.fingerprint,
      }),
    );
    // The failed activation has rolled back to the original and retained a validated staging directory.
    await rename(
      path.join(f.home, "skills/evidence"),
      path.join(f.home, ".library-before-" + id),
    );
    await f.archive.restore({
      ...desired,
      operationId: id,
      expectedFingerprint: preview.fingerprint,
    });
    assert.equal((await f.archive.inspect(desired)).action, "same");
  }));
