import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
  symlink,
  stat,
  readdir,
} from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { validatePackage, hash } from "../server/modules/skills/validate.js";
import { LocalSkillPackages } from "../server/modules/skills/packages.js";
import { LocalWorkspaces } from "../server/modules/storage/workspaces.js";
import { LocalProjectWorkspaces } from "../server/modules/storage/project-workspaces.js";
import {
  SkillFailure,
  type NativeSkills,
  type SkillCatalog,
} from "../server/contracts/skills.js";
import type { SkillPackageInput } from "../server/contracts/skill-packages.js";
const file = (path: string, body: string | Uint8Array) => ({
  path,
  base64: Buffer.from(body).toString("base64"),
});
const body =
  "---\nname: check-result\ndescription: >-\n  Verify a project result\n  with evidence.\nmetadata:\n  author: Nora\n---\n\nRead [the guide](references/guide.md) before reporting.\n";
const input: SkillPackageInput = {
  workspace: "demo",
  scope: "installation",
  files: [
    file("SKILL.md", body),
    file("references/guide.md", "Verify the observed output.\n"),
    file("assets/icon.bin", new Uint8Array([0, 255, 1])),
  ],
};
const code = (expected: string) => (e: unknown) =>
  e instanceof SkillFailure && e.code === expected;
test("Skill packages validate real YAML, preserve bytes and reject ambiguous/escaping/oversized manifests", () => {
  const validated = validatePackage(input);
  assert.equal(
    validated.preview.description,
    "Verify a project result with evidence.",
  );
  assert.equal(validated.preview.markdown, body);
  assert.equal(validated.files[0]?.bytes.length, 3);
  for (const files of [
    [],
    [file("../SKILL.md", body)],
    [file("SKILL.md", body), file("skill.md", body)],
    [file("SKILL.md", body), file("assets", "x"), file("assets/x", "y")],
    [file("SKILL.md", body), file("refs/.env", "x")],
    [{ path: "SKILL.md", base64: "not base64" }],
    [file("SKILL.md", new Uint8Array([255]))],
    [file("SKILL.md", body.repeat(1000))],
    [file("SKILL.md", body), file("assets/x", new Uint8Array(256 * 1024 + 1))],
  ])
    assert.throws(
      () => validatePackage({ ...input, files }),
      code("PACKAGE_INVALID"),
    );
  for (const yaml of [
    "name: check-result\nname: other\ndescription: x",
    "name: check-result\ndescription: &value x\nmetadata: {a: *value}",
    "name: ../escape\ndescription: x",
    "name: check-result\ndescription: !custom value",
    "name: check-result\ndescription: x\nunsupported: true",
  ])
    assert.throws(
      () =>
        validatePackage({
          ...input,
          files: [file("SKILL.md", "---\n" + yaml + "\n---\nDo something.\n")],
        }),
      code("PACKAGE_INVALID"),
    );
  assert.notEqual(
    validated.preview.digest,
    validatePackage({ ...input, workspace: "other" }).preview.digest,
  );
});
async function fixture() {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-skill-packages-")),
    home = path.join(folder, "home"),
    root = path.join(folder, "workspaces"),
    state = path.join(folder, "receipts");
  await mkdir(home, { mode: 0o700 });
  await mkdir(root, { mode: 0o750 });
  await mkdir(path.join(root, "demo"), { mode: 0o750 });
  let busy = false,
    locked = false,
    loseDiscovery = false;
  const catalog: NativeSkills = {
    set: async () => {
      throw Error();
    },
    list: async (workspace) => {
      const base =
        workspace === "demo"
          ? path.join(home, "skills")
          : path.join(root, workspace, ".agents/skills");
      const items = [];
      try {
        for (const name of await readdir(base)) {
          const filename = path.join(base, name, "SKILL.md");
          try {
            const markdown = await readFile(filename, "utf8");
            const validated = validatePackage({
              ...input,
              files: [file("SKILL.md", markdown)],
            });
            items.push({
              id: hash(filename),
              name: validated.preview.name,
              description: validated.preview.description,
              scope: "user" as const,
              enabled: true,
            });
          } catch {}
        }
      } catch {}
      if (loseDiscovery && items.length) {
        loseDiscovery = false;
        throw new SkillFailure("UNAVAILABLE");
      }
      return {
        workspace,
        items,
        revision: "0".repeat(64),
        warnings: 0,
        truncated: false,
      } satisfies SkillCatalog;
    },
  };
  const service = new LocalSkillPackages({
    home,
    state,
    workspaces: new LocalWorkspaces(root),
    catalog,
    mutate: async (work) => {
      if (busy || locked) throw new SkillFailure("BUSY_RUNS");
      locked = true;
      try {
        return await work();
      } finally {
        locked = false;
      }
    },
  });
  return {
    folder,
    home,
    root,
    state,
    service,
    catalog,
    setBusy: (value: boolean) => {
      busy = value;
    },
    lose: () => {
      loseDiscovery = true;
    },
    close: () => rm(folder, { recursive: true, force: true }),
  };
}
test("Skill install is exclusive, idempotent, byte-preserving and reconciles partial/unknown outcomes without overwrites", async () => {
  const f = await fixture();
  try {
    const preview = await f.service.preview(input),
      operationId = randomUUID(),
      request = { ...input, operationId, digest: preview.digest };
    await assert.rejects(
      () => f.service.install({ ...request, operationId: "../escape" }),
      code("INVALID"),
    );
    f.setBusy(true);
    await assert.rejects(() => f.service.install(request), code("BUSY_RUNS"));
    f.setBusy(false);
    await assert.rejects(
      () => f.service.install({ ...request, digest: "0".repeat(64) }),
      code("CONFLICT"),
    );
    f.lose();
    await assert.rejects(
      () => f.service.install(request),
      code("OUTCOME_UNKNOWN"),
    );
    const target = path.join(f.home, "skills/check-result");
    assert.equal(await readFile(path.join(target, "SKILL.md"), "utf8"), body);
    assert.equal(
      (await stat(path.join(target, "SKILL.md"))).mode & 0o777,
      0o640,
    );
    assert.deepEqual(
      await readFile(path.join(target, "assets/icon.bin")),
      Buffer.from([0, 255, 1]),
    );
    const first = await f.service.install(request);
    assert(first.installed);
    assert.deepEqual(await f.service.install(request), first);
    const reopened = new LocalSkillPackages({
      home: f.home,
      state: f.state,
      workspaces: new LocalWorkspaces(f.root),
      catalog: f.catalog,
      mutate: (work) => work(),
    });
    assert.deepEqual(await reopened.install(request), first);

    await assert.rejects(
      () => f.service.install({ ...request, operationId: randomUUID() }),
      code("ALREADY_EXISTS"),
    );
    const changed = {
      ...input,
      files: [file("SKILL.md", body.replace("reporting.", "writing."))],
    };
    await assert.rejects(
      () =>
        f.service.install({
          ...changed,
          operationId,
          digest: validatePackage(changed).preview.digest,
        }),
      code("CONFLICT"),
    );
    // A persisted reservation may finish its missing entrypoint, without replacing resources.
    const receiptFile = path.join(f.state, operationId + ".json"),
      receipt = JSON.parse(await readFile(receiptFile, "utf8"));
    receipt.complete = false;
    await writeFile(receiptFile, JSON.stringify(receipt));
    await rm(path.join(target, "SKILL.md"));
    assert((await f.service.install(request)).installed);
    assert.equal(
      await readFile(path.join(target, "references/guide.md"), "utf8"),
      "Verify the observed output.\n",
    );
    await writeFile(path.join(target, "references/guide.md"), "A manual edit");
    await assert.rejects(
      () => f.service.install(request),
      code("OUTCOME_UNKNOWN"),
    );
    assert.equal(
      await readFile(path.join(target, "references/guide.md"), "utf8"),
      "A manual edit",
    );
  } finally {
    await f.close();
  }
});
test("Project skill destination requires a dedicated workspace; existing directories and symlinked parents stay untouched", async () => {
  const f = await fixture();
  try {
    await assert.rejects(
      () => f.service.preview({ ...input, scope: "project" }),
      code("INVALID"),
    );
    const project = await new LocalProjectWorkspaces(f.root).prepare({
      id: randomUUID(),
      accountId: randomUUID(),
      name: "A project",
      objective: "An objective",
    });
    const candidate = {
        ...input,
        workspace: project.workspace,
        scope: "project" as const,
      },
      preview = await f.service.preview(candidate);
    await f.service.install({
      ...candidate,
      digest: preview.digest,
      operationId: randomUUID(),
    });
    assert.equal(
      await readFile(
        path.join(
          f.root,
          project.workspace,
          ".agents/skills/check-result/SKILL.md",
        ),
        "utf8",
      ),
      body,
    );
    assert.equal((await f.catalog.list("demo")).items.length, 0);
    await mkdir(path.join(f.home, "skills"), { mode: 0o750 });
    await mkdir(path.join(f.home, "skills/check-result"), { mode: 0o750 });
    await assert.rejects(
      () =>
        f.service.install({
          ...input,
          digest: validatePackage(input).preview.digest,
          operationId: randomUUID(),
        }),
      code("ALREADY_EXISTS"),
    );
    await rm(path.join(f.home, "skills"), { recursive: true });
    await symlink(f.root, path.join(f.home, "skills"));
    await assert.rejects(
      () =>
        f.service.install({
          ...input,
          digest: validatePackage(input).preview.digest,
          operationId: randomUUID(),
        }),
      code("INVALID"),
    );
  } finally {
    await f.close();
  }
});
import { buildEngineSetup } from "../server/interfaces/http/engine-setup.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { LocalSkills } from "../server/modules/engine-setup/skills-client.js";
import type { EngineSetup } from "../server/contracts/engine-setup.js";
import type { AccountAccess } from "../server/contracts/account.js";
test("Skill package HTTP through Unix: owner/origin, strict schemas, validation issues and idempotent installation", async () => {
  const f = await fixture(),
    auth = new BrowserAuth(path.join(f.folder, "browser"));
  await auth.init();
  const owner = randomUUID(),
    accounts: AccountAccess = {
      state: () => ({
        required: true,
        configured: true,
        server: "https://example.test",
        account: { id: owner, email: "owner@example.test" },
        services: [],
      }),
      connect: async () => ({ status: "unavailable" }),
      cancel: () => {},
      start: async () => {
        throw Error();
      },
      poll: async () => ({ status: "expired" }),
    };
  const broker = buildEngineSetup(
      {} as EngineSetup,
      f.catalog,
      undefined,
      f.service,
    ),
    socket = path.join(f.folder, "broker.sock");
  await broker.listen({ path: socket });
  const client = new LocalSkills(socket),
    app = buildBrowser({
      origin: "https://dev.natio.re",
      auth,
      accounts,
      skills: client,
      skillPackages: client,
      apiToken: "synthetic",
      apiOrigin: "http://127.0.0.1:1",
    });
  const headers = {
      cookie: auth.cookie(await auth.issue(owner)),
      origin: "https://dev.natio.re",
    },
    url = "/ui/skills/packages/preview";
  try {
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url,
          headers: { origin: headers.origin },
          payload: input,
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url,
          headers: {
            ...headers,
            cookie: auth.cookie(await auth.issue(randomUUID())),
          },
          payload: input,
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url,
          headers: { cookie: headers.cookie },
          payload: input,
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url,
          headers,
          payload: { ...input, path: "/etc" },
        })
      ).statusCode,
      400,
    );
    const invalid = await app.inject({
      method: "POST",
      url,
      headers,
      payload: { ...input, files: [file("SKILL.md", "not a skill")] },
    });
    assert.equal(invalid.statusCode, 422);
    assert(invalid.json().error.issues.length);
    assert(!invalid.body.includes(f.folder));
    const preview = await app.inject({
      method: "POST",
      url,
      headers,
      payload: input,
    });
    assert.equal(preview.statusCode, 200);
    const payload = {
        ...input,
        digest: preview.json().digest,
        operationId: randomUUID(),
      },
      install = () =>
        app.inject({
          method: "POST",
          url: "/ui/skills/packages/install",
          headers,
          payload,
        });
    assert.equal((await install()).statusCode, 200);
    assert.equal((await install()).statusCode, 200);
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/skills/packages/install",
          headers,
          payload: { ...payload, operationId: randomUUID() },
        })
      ).statusCode,
      409,
    );
  } finally {
    await app.close();
    await broker.close();
    await f.close();
  }
});
