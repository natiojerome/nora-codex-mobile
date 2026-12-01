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
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import { LocalProjectWorkspaces } from "../server/modules/storage/project-workspaces.js";
import { LocalWorkspaces } from "../server/modules/storage/workspaces.js";
import { LocalProjectWorkspaceClient } from "../server/modules/engine-setup/workspaces-client.js";
import { buildEngineSetup } from "../server/interfaces/http/engine-setup.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import {
  DataFailure,
  type RemoteData,
} from "../server/contracts/remote-data.js";
import type { AccountAccess } from "../server/contracts/account.js";
import type { EngineSetup } from "../server/contracts/engine-setup.js";

test("Project workspaces: atomic concurrent prepare, portable instructions, confinement and foreign identities", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "nora-project-test-"));
  const input = {
    id: randomUUID(),
    accountId: randomUUID(),
    name: "Project <> /",
    objective: "Inspect a result",
  };
  const service = new LocalProjectWorkspaces(root);
  try {
    const results = await Promise.all(
      Array.from({ length: 8 }, () => service.prepare(input)),
    );
    assert(results.every((r) => r.workspace === results[0]!.workspace));
    const workspace = results[0]!.workspace,
      dir = await new LocalWorkspaces(root).resolve(workspace),
      file = path.join(dir, "AGENTS.md");
    const generated = await readFile(file, "utf8");
    assert.match(generated, /Inspect a result/);
    assert.match(generated, /mode effectif/);
    assert.doesNotMatch(generated, /lecture seule dans ce lot/);
    assert.equal((await stat(dir)).mode & 0o777, 0o750);
    assert.equal((await stat(file)).mode & 0o777, 0o640);
    const custom =
      "# Instructions conservées\nUse project-specific standards.\n";
    await writeFile(file, custom);
    await service.prepare({
      ...input,
      name: "renamed",
      objective: "new objective",
    });
    assert.equal(await readFile(file, "utf8"), custom);
    assert.notEqual(
      (await service.prepare({ ...input, accountId: randomUUID() })).workspace,
      workspace,
    );
    await writeFile(
      path.join(dir, ".nora-project.json"),
      JSON.stringify({ id: randomUUID(), accountId: input.accountId }),
    );
    await assert.rejects(() => service.prepare(input), /adopté/);
    await rm(dir, { recursive: true });
    await symlink(root, dir);
    await assert.rejects(() => service.prepare(input), /adopté/);
    await rm(dir);
    await mkdir(dir, { mode: 0o750 });
    await assert.rejects(() => service.prepare(input), /identité/);
    await assert.rejects(() => new LocalWorkspaces(root).resolve("../escape"));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("Project browser through Unix broker: owner/origin checks, verified MCP identity, no arbitrary workspace or demo fallback", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-project-http-")),
    root = path.join(folder, "workspaces");
  await mkdir(root, { mode: 0o750 });
  const owner = randomUUID(),
    projectId = randomUUID(),
    auth = new BrowserAuth(path.join(folder, "auth"));
  await auth.init();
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
      throw Error();
    },
    poll: async () => ({ status: "expired" }),
  };
  let mode = "ok",
    prepares = 0,
    upstreamCalls = 0;
  const data: RemoteData = {
    status: async () => ({ services: [] }),
    call: async (method, args) => {
      assert.equal(method, "projects_overview");
      assert.equal(args.id, projectId);
      if (mode === "denied") throw new DataFailure("DATA_NOT_FOUND");
      return {
        project: {
          id: mode === "foreign" ? randomUUID() : projectId,
          name: "Real project",
          objective: mode === "long" ? "é".repeat(16000) : "Useful goal",
          status: mode === "archived" ? "archived" : "active",
        },
      };
    },
  };
  const local = new LocalProjectWorkspaces(root),
    broker = buildEngineSetup({} as EngineSetup, undefined, {
      prepare: async (i) => {
        prepares++;
        return local.prepare(i);
      },
    }),
    socket = path.join(folder, "control.sock");
  await broker.listen({ path: socket });
  const api = Fastify();
  api.put("/v1/sessions/:id", async (req) => {
    upstreamCalls++;
    return { id: (req.params as { id: string }).id, ...(req.body as object) };
  });
  api.patch("/v1/sessions/:id", async (req) => ({
    id: (req.params as { id: string }).id,
    ...(req.body as object),
  }));
  await api.listen({ host: "127.0.0.1", port: 0 });
  const app = buildBrowser({
    origin: "https://dev.natio.re",
    auth,
    accounts,
    remoteData: data,
    projectWorkspaces: new LocalProjectWorkspaceClient(socket),
    apiToken: "synthetic",
    apiOrigin:
      "http://127.0.0.1:" + (api.server.address() as { port: number }).port,
  });
  const headers = {
      cookie: auth.cookie(await auth.issue(owner)),
      origin: "https://dev.natio.re",
    },
    id = randomUUID();
  const put = (
    payload: Record<string, unknown>,
    h: Record<string, string> = headers,
  ) =>
    app.inject({
      method: "PUT",
      url: "/ui/sessions/" + id,
      headers: h,
      payload,
    });
  try {
    assert.equal((await put({ projectId }, {})).statusCode, 403);
    assert.equal(
      (await put({ projectId }, { origin: headers.origin })).statusCode,
      401,
    );
    assert.equal(
      (
        await put(
          { projectId },
          { ...headers, cookie: auth.cookie(await auth.issue(randomUUID())) },
        )
      ).statusCode,
      401,
    );
    assert.equal((await put({ projectId, workspace: "demo" })).statusCode, 400);
    assert.equal((await put({ projectId, path: "/etc" })).statusCode, 400);
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/missions",
          headers: { ...headers, "idempotency-key": randomUUID() },
          payload: {
            workspace: "p-arbitrary",
            prompt: "x",
            policy: "read-only",
            maxAttempts: 1,
          },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/missions",
          headers: { ...headers, "idempotency-key": randomUUID() },
          payload: {
            workspace: "demo",
            prompt: "x",
            policy: "unsupported-policy",
            maxAttempts: 1,
          },
        })
      ).statusCode,
      400,
    );
    assert.equal(prepares, 0);
    for (const state of ["foreign", "archived", "denied"]) {
      mode = state;
      const response = await put({ projectId });
      assert([404, 409, 503].includes(response.statusCode));
      assert.equal(upstreamCalls, 0);
      assert.equal(prepares, 0);
    }
    mode = "ok";
    const response = await put({ projectId });
    assert.equal(response.statusCode, 200);
    const value = response.json();
    assert.match(value.workspace, /^p-[a-f0-9]{64}$/);
    assert.deepEqual(value.project, {
      id: projectId,
      accountId: owner,
      name: "Real project",
    });
    assert(!response.body.includes(root));
    assert.match(
      await readFile(path.join(root, value.workspace, "AGENTS.md"), "utf8"),
      /Useful goal/,
    );
    const attach = (payload: object, h: Record<string, string> = headers) =>
      app.inject({
        method: "POST",
        url: "/ui/sessions/" + id + "/project",
        headers: h,
        payload,
      });
    assert.equal((await attach({ projectId }, {})).statusCode, 403);
    assert.equal(
      (await attach({ projectId }, { origin: headers.origin })).statusCode,
      401,
    );
    assert.equal(
      (await attach({ projectId, workspace: "demo" })).statusCode,
      400,
    );
    mode = "denied";
    assert.equal((await attach({ projectId })).statusCode, 404);
    mode = "ok";
    const associated = await attach({ projectId });
    assert.equal(associated.statusCode, 200);
    assert.deepEqual(associated.json().binding, {
      workspace: value.workspace,
      project: value.project,
    });
    prepares--; // Exclude the separately tested association prepare from legacy creation assertions.
    mode = "long";
    assert.equal((await put({ projectId })).json().workspace, value.workspace);
    assert.equal(prepares, 2);
    assert.equal((await put({ workspace: "demo" })).json().workspace, "demo");
    assert.equal(prepares, 2);
    assert.equal(
      (
        await broker.inject({
          method: "POST",
          url: "/workspaces/project",
          payload: {
            id: projectId,
            accountId: owner,
            name: "x",
            objective: "x",
            path: "/tmp",
          },
        })
      ).statusCode,
      400,
    );
  } finally {
    await app.close();
    await api.close();
    await broker.close();
    await rm(folder, { recursive: true, force: true });
  }
});
