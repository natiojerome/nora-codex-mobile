import { LocalSkillArchive } from "../server/modules/skills/archive.js";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  rm,
  symlink,
  link,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { CodexSetup } from "../server/modules/engines/codex/setup.js";
import { LocalWorkspaces } from "../server/modules/storage/workspaces.js";
import { SkillFailure } from "../server/contracts/skills.js";
import { buildEngineSetup } from "../server/interfaces/http/engine-setup.js";
import { LocalSkills } from "../server/modules/engine-setup/skills-client.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import type { AccountAccess } from "../server/contracts/account.js";
async function fixture() {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-skills-test-")),
    home = path.join(folder, "home"),
    root = path.join(folder, "workspaces"),
    workspace = path.join(root, "demo"),
    good = path.join(home, "skills/check/SKILL.md"),
    outside = path.join(folder, "private/SKILL.md"),
    escape = path.join(home, "skills/escape/SKILL.md"),
    stateFile = path.join(folder, "native.json"),
    command = path.join(folder, "codex-fixture");
  await Promise.all([
    mkdir(path.dirname(good), { recursive: true }),
    mkdir(path.dirname(escape), { recursive: true }),
    mkdir(path.dirname(outside), { recursive: true }),
    mkdir(workspace, { recursive: true }),
  ]);
  const body =
    "---\nname: check\ndescription: Verify a project result.\n---\nUse evidence.\n";
  await writeFile(good, body);
  await writeFile(outside, "PRIVATE_TOKEN_NEVER_SERIALIZED");
  await symlink(outside, escape);
  await writeFile(
    stateFile,
    JSON.stringify({ enabled: true, calls: [], lost: false }),
  );
  await writeFile(
    command,
    `#!/usr/bin/env node
const fs=require('node:fs'),path=require('node:path'),rl=require('node:readline').createInterface({input:process.stdin});
const file=process.env.NORA_SKILLS_STATE,good=${JSON.stringify(good)},escape=${JSON.stringify(escape)};
rl.on('line',line=>{const m=JSON.parse(line);if(m.id===undefined)return;const state=JSON.parse(fs.readFileSync(file));state.calls.push(m.method);let result={};
if(m.method==='initialize')result={userAgent:'fixture/0.167.0'};
if(m.method==='skills/list')result={data:[{cwd:m.params.cwds[0],skills:[{name:'check',description:'Verify a project result.',path:good,scope:'user',enabled:state.enabled},{name:'escape',description:'PRIVATE_TOKEN_NEVER_SERIALIZED',path:escape,scope:'user',enabled:true}],errors:[{path:'/private-path',message:'PRIVATE_TOKEN_NEVER_SERIALIZED'}]}]};
if(m.method==='skills/list'&&state.cross)result.data[0].skills.push({name:'other',description:'other workspace',path:state.cross,scope:'repo',enabled:true});
if(m.method==='skills/config/write'){if(m.params.path!==good)throw Error('path not discovered');state.enabled=m.params.enabled;fs.writeFileSync(path.join(process.env.CODEX_HOME,'config.toml'),'enabled='+state.enabled);}
fs.writeFileSync(file,JSON.stringify(state));if(m.method==='skills/config/write'&&state.lost){process.stdout.write(JSON.stringify({id:m.id,error:{code:-1,message:'synthetic lost acknowledgment'}})+'\\n');return;}
process.stdout.write(JSON.stringify({id:m.id,result})+'\\n');});`,
    { mode: 0o700 },
  );
  let idle = true;
  const engine = new CodexSetup({
    command,
    cwd: workspace,
    env: {
      PATH: process.env.PATH,
      CODEX_HOME: home,
      NORA_SKILLS_STATE: stateFile,
    },
    timeoutMs: 2000,
    maxFrameBytes: 100000,
    profileFile: path.join(folder, "profile.json"),
    idle: async () => idle,
  });
  const skills = engine.skills(new LocalWorkspaces(root), [home, root]);
  return {
    folder,
    home,
    good,
    body,
    engine,
    skills,
    stateFile,
    setIdle: (v: boolean) => {
      idle = v;
    },
    close: async () => {
      await engine.close();
      await rm(folder, { recursive: true, force: true });
    },
  };
}
test("Native skills: real RPC boundary, opaque discovery, confined paths, revisions and persistence", async () => {
  const f = await fixture();
  try {
    const first = await f.skills.list("demo");
    assert.equal(first.items.length, 1);
    assert.equal(first.items[0]!.name, "check");
    assert.equal(first.warnings, 2);
    assert.match(first.items[0]!.id, /^[a-f0-9]{64}$/);
    assert(!JSON.stringify(first).includes(f.folder));
    assert(!JSON.stringify(first).includes("PRIVATE_TOKEN_NEVER_SERIALIZED"));
    await assert.rejects(
      () => f.skills.list("../private"),
      (e) => e instanceof SkillFailure && e.code === "INVALID",
    );
    await assert.rejects(
      () =>
        f.skills.set({
          workspace: "demo",
          id: "0".repeat(64),
          enabled: false,
          revision: first.revision,
        }),
      (e) => e instanceof SkillFailure && e.code === "NOT_FOUND",
    );
    const updated = await f.skills.set({
      workspace: "demo",
      id: first.items[0]!.id,
      enabled: false,
      revision: first.revision,
    });
    assert.equal(updated.items[0]!.enabled, false);
    assert.notEqual(updated.revision, first.revision);
    await assert.rejects(
      () =>
        f.skills.set({
          workspace: "demo",
          id: first.items[0]!.id,
          enabled: true,
          revision: first.revision,
        }),
      (e) => e instanceof SkillFailure && e.code === "CONFLICT",
    );
    const current = await f.skills.list("demo");
    assert.equal(current.items[0]!.enabled, false);
    assert.equal(await readFile(f.good, "utf8"), f.body);
    const state = JSON.parse(await readFile(f.stateFile, "utf8"));
    assert(!state.calls.includes("turn/start"));
    assert.equal(
      state.calls.filter((s: string) => s === "skills/config/write").length,
      1,
    );
  } finally {
    await f.close();
  }
});
test("Skill content: bounded exact UTF-8 read, discovered IDs only, no links or external effects", async () => {
  const f = await fixture();
  try {
    const catalog = await f.skills.list("demo"),
      id = catalog.items[0]!.id;
    assert.deepEqual(await f.skills.content("demo", id), {
      item: catalog.items[0],
      markdown: f.body,
    });
    const rejects = (key: string, code: string) =>
      assert.rejects(
        () => f.skills.content("demo", key),
        (e) => e instanceof SkillFailure && e.code === code,
      );
    await rejects("0".repeat(64), "NOT_FOUND");
    const other = path.join(f.folder, "workspaces/other/SKILL.md");
    await mkdir(path.dirname(other), { recursive: true });
    await writeFile(other, "Other workspace private instructions");
    const cross = JSON.parse(await readFile(f.stateFile, "utf8"));
    cross.cross = other;
    await writeFile(f.stateFile, JSON.stringify(cross));
    await rejects(
      createHash("sha256").update(other).digest("hex"),
      "NOT_FOUND",
    );
    const escape = path.join(f.home, "skills/escape/SKILL.md");
    await rejects(
      createHash("sha256").update(escape).digest("hex"),
      "NOT_FOUND",
    );
    await writeFile(f.good, Buffer.alloc(256 * 1024 + 1));
    await rejects(id, "UNSUPPORTED");
    await writeFile(f.good, Buffer.from([0xff]));
    await rejects(id, "UNSUPPORTED");
    await writeFile(f.good, f.body);
    await link(f.good, path.join(f.folder, "hard-link"));
    await rejects(id, "NOT_FOUND");
    const state = JSON.parse(await readFile(f.stateFile, "utf8"));
    assert(!state.calls.includes("turn/start"));
    assert(!state.calls.includes("skills/config/write"));
  } finally {
    await f.close();
  }
});
test("Native skills: busy/concurrent guard, changed config and unknown outcome never replay a mutation", async () => {
  const f = await fixture();
  try {
    const initial = await f.skills.list("demo"),
      input = {
        workspace: "demo",
        id: initial.items[0]!.id,
        revision: initial.revision,
        enabled: false,
      };
    f.setIdle(false);
    await assert.rejects(
      () => f.skills.set(input),
      (e) => e instanceof SkillFailure && e.code === "BUSY_RUNS",
    );
    f.setIdle(true);
    await writeFile(path.join(f.home, "config.toml"), "external change");
    await assert.rejects(
      () => f.skills.set(input),
      (e) => e instanceof SkillFailure && e.code === "CONFLICT",
    );
    const now = await f.skills.list("demo");
    const outcomes = await Promise.allSettled([
      f.skills.set({ ...input, revision: now.revision }),
      f.skills.set({ ...input, revision: now.revision }),
    ]);
    assert.equal(outcomes.filter((o) => o.status === "fulfilled").length, 1);
    assert(
      outcomes.some(
        (o) => o.status === "rejected" && o.reason.code === "BUSY_RUNS",
      ),
    );
    const state = JSON.parse(await readFile(f.stateFile, "utf8"));
    state.lost = true;
    await writeFile(f.stateFile, JSON.stringify(state));
    const before = await f.skills.list("demo");
    await assert.rejects(
      () =>
        f.skills.set({ ...input, enabled: true, revision: before.revision }),
      (e) => e instanceof SkillFailure && e.code === "OUTCOME_UNKNOWN",
    );
    assert.equal((await f.skills.list("demo")).items[0]!.enabled, true);
    const after = JSON.parse(await readFile(f.stateFile, "utf8"));
    assert.equal(
      after.calls.filter((s: string) => s === "skills/config/write").length,
      2,
    );
  } finally {
    await f.close();
  }
});
test("Skills HTTP: Unix client, owner cookie, origin, strict bodies and typed errors", async () => {
  const f = await fixture(),
    authRoot = path.join(f.folder, "auth"),
    auth = new BrowserAuth(authRoot);
  await auth.init();
  const broker = buildEngineSetup(f.engine, f.skills),
    socket = path.join(f.folder, "control.sock");
  await broker.listen({ path: socket });
  const client = new LocalSkills(socket),
    owner = "10000000-0000-4000-8000-000000000001";
  const accounts: AccountAccess = {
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
      throw Error("not used");
    },
    poll: async () => ({ status: "expired" }),
  };
  const app = buildBrowser({
    origin: "https://dev.natio.re",
    auth,
    accounts,
    skills: client,
    apiToken: "synthetic-token",
    apiOrigin: "http://127.0.0.1:1",
  });
  const token = await auth.issue(owner),
    wrong = await auth.issue("20000000-0000-4000-8000-000000000001"),
    headers = { cookie: auth.cookie(token), origin: "https://dev.natio.re" };
  try {
    assert.equal(
      (await app.inject({ url: "/ui/skills?workspace=demo" })).statusCode,
      401,
    );
    assert.equal(
      (
        await app.inject({
          url: "/ui/skills?workspace=demo",
          headers: { cookie: auth.cookie(wrong) },
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await app.inject({
          url: "/ui/skills?workspace=demo",
          headers: { ...headers, origin: "https://evil.test" },
        })
      ).statusCode,
      403,
    );
    const response = await app.inject({
      url: "/ui/skills?workspace=demo",
      headers,
    });
    assert.equal(response.statusCode, 200);
    const catalog = response.json();
    const contentUrl =
      "/ui/skills/content?workspace=demo&id=" + catalog.items[0].id;
    for (const [h, status] of [
      [{}, 401],
      [{ cookie: auth.cookie(wrong) }, 401],
      [{ ...headers, origin: "https://evil.test" }, 403],
    ] as const) {
      assert.equal(
        (await app.inject({ url: contentUrl, headers: h })).statusCode,
        status,
      );
    }
    const content = await app.inject({ url: contentUrl, headers });
    assert.equal(content.statusCode, 200);
    assert.equal(content.json().markdown, f.body);
    assert(!content.body.includes(f.folder));
    assert.equal(
      (await app.inject({ url: contentUrl + "&path=/etc/passwd", headers }))
        .statusCode,
      400,
    );
    for (const [h, status] of [
      [{ origin: "https://dev.natio.re" }, 401],
      [{ cookie: auth.cookie(wrong), origin: "https://dev.natio.re" }, 401],
      [{ ...headers, origin: "https://evil.test" }, 403],
      [{ cookie: headers.cookie }, 403],
    ] as const)
      assert.equal(
        (
          await app.inject({
            method: "POST",
            url: "/ui/skills/content",
            headers: h,
            payload: {
              workspace: "demo",
              id: catalog.items[0].id,
              revision: catalog.revision,
              operationId: randomUUID(),
              markdown: f.body,
            },
          })
        ).statusCode,
        status,
      );
    assert.equal(await readFile(f.good, "utf8"), f.body);
    const input = {
      workspace: "demo",
      id: catalog.items[0].id,
      enabled: false,
      revision: catalog.revision,
    };
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/skills/config",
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
          url: "/ui/skills/config",
          headers,
          payload: { ...input, path: "/etc/shadow" },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/skills/config",
          headers,
          payload: input,
        })
      ).statusCode,
      200,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/skills/config",
          headers,
          payload: { ...input, enabled: true },
        })
      ).statusCode,
      409,
    );
    assert.equal(
      (
        await broker.inject({
          url: "/skills?workspace=demo",
          headers: { origin: "https://dev.natio.re" },
        })
      ).statusCode,
      403,
    );
    assert(!response.body.includes(f.folder));
  } finally {
    await app.close();
    await broker.close();
    await f.close();
  }
});

test("Native skill editor: resources, modes, CAS, replay and idle admission", async () => {
  const f = await fixture();
  try {
    // Archive roots forbid writable group/world directories.
    const { chmod, stat } = await import("node:fs/promises");
    for (const dir of [
      f.home,
      path.join(f.home, "skills"),
      path.dirname(f.good),
    ])
      await chmod(dir, 0o750);
    await writeFile(
      path.join(path.dirname(f.good), "verify.sh"),
      "#!/bin/sh\necho verified\n",
      { mode: 0o750 },
    );
    const archive = new LocalSkillArchive({
      home: f.home,
      state: path.join(f.folder, "restore"),
      workspaces: new LocalWorkspaces(path.join(f.folder, "workspaces")),
      owned: async () => [],
      accountId: randomUUID(),
      catalog: f.skills,
      uid: process.getuid!(),
      gid: process.getgid!(),
      publish: (w, p, e, change) => f.skills.restorePackage(w, p, e, change),
    });
    const item = (await f.skills.list("demo")).items[0]!;
    const before = await archive.editContent("demo", item.id);
    assert(before.editable && before.revision);
    const input = {
      workspace: "demo",
      id: item.id,
      revision: before.revision,
      operationId: randomUUID(),
      markdown: f.body.replace(
        "Use evidence.",
        "Check the evidence and report the result.",
      ),
    };
    f.setIdle(false);
    await assert.rejects(
      () => archive.updateContent(input),
      (e) => e instanceof SkillFailure && e.code === "BUSY_RUNS",
    );
    assert.equal(await readFile(f.good, "utf8"), f.body);
    f.setIdle(true);
    const after = await archive.updateContent(input);
    assert.equal(after.markdown, input.markdown);
    assert.equal((await archive.updateContent(input)).markdown, input.markdown);
    assert.equal(
      await readFile(path.join(path.dirname(f.good), "verify.sh"), "utf8"),
      "#!/bin/sh\necho verified\n",
    );
    assert(
      (await stat(path.join(path.dirname(f.good), "verify.sh"))).mode & 0o100,
    );
    await assert.rejects(
      () =>
        archive.updateContent({
          ...input,
          operationId: randomUUID(),
          markdown: f.body,
        }),
      (e) => e instanceof SkillFailure && e.code === "CONFLICT",
    );
    await assert.rejects(
      () =>
        archive.updateContent({
          ...input,
          operationId: randomUUID(),
          revision: after.revision!,
          markdown: "bad yaml",
        }),
      (e) => e instanceof SkillFailure && e.code === "PACKAGE_INVALID",
    );
    await assert.rejects(
      () =>
        archive.updateContent({
          ...input,
          operationId: randomUUID(),
          revision: after.revision!,
          markdown: f.body.replace("name: check", "name: renamed"),
        }),
      (e) => e instanceof SkillFailure && e.code === "INVALID",
    );
  } finally {
    await f.close();
  }
});
