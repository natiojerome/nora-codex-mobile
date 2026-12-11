import { test } from "node:test";
import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mcpFixture } from "./fixtures/mcp-server.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import type { AccountProfiles } from "../server/contracts/account-profiles.js";
import { McpRuntimeClient } from "../server/modules/mcp-connections/runtime-client.js";
import { CodexEngine } from "../server/modules/engines/codex/engine.js";
import { ToolOutcomeUnknown } from "../server/contracts/agent-tool.js";
import type { Mission } from "../server/contracts/mission.js";
test("MCP gateway enforces account/origin/internal boundaries, and a dynamic Codex tool reaches the real SDK without exposing credentials", async () => {
  const f = await mcpFixture(),
    auth = new BrowserAuth(path.join(f.folder, "auth"));
  await auth.init();
  const a = { id: randomUUID(), email: "a@example.test" },
    b = { id: randomUUID(), email: "b@example.test" },
    scope = new AsyncLocalStorage<string | undefined>();
  const owner = () => (scope.getStore() === b.id ? b : a);
  const profiles: AccountProfiles = {
    run: async (id, next) => {
      if (id && ![String(a.id), String(b.id)].includes(id))
        throw Error("Unknown profile");
      scope.run(id, next);
    },
    state: () => ({
      required: true,
      configured: true,
      server: "https://mcps.example.test",
      account: owner(),
    }),
    list: async () => ({ active: owner().id, items: [a, b] }),
    legacyAccount: () => a.id,
    policyFolder: () => f.folder,
    personalWorkspace: async () => "demo",
    connect: async () => {
      throw Error("unused");
    },
    cancel: () => {},
    start: async () => {
      throw Error("unused");
    },
    poll: async () => {
      throw Error("unused");
    },
    change: async () => {
      throw Error("unused");
    },
    disconnectService: async () => {
      throw Error("unused");
    },
    reconnectService: async () => {
      throw Error("unused");
    },
  };
  const managers = new Map<string, ReturnType<typeof f.manager>>();
  const current = () => {
    const id = owner().id;
    let m = managers.get(id);
    if (!m) {
      m = f.manager(id);
      managers.set(id, m);
    }
    return m;
  };
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    apiToken: "fixture-operator-token-never-to-model",
    apiOrigin: "http://127.0.0.1:1",
    accounts: profiles,
    profiles,
    mcpConnections: current,
  });
  let queued: (() => void) | undefined, aborted: (() => void) | undefined;
  app.addHook("preHandler", async (req, res) => {
    if (
      req.url === "/internal/mcp/call" &&
      (req.body as { remoteName?: string })?.remoteName === "write_note" &&
      queued
    ) {
      res.raw.once("close", () => aborted?.());
      queued();
    }
  });
  const cookie = auth.cookie(await auth.issue(a.id)),
    cookieB = auth.cookie(await auth.issue(b.id));
  const headers = {
    cookie,
    origin: "https://nora.test",
    "x-nora-account": a.id,
  };
  const input = {
    operationId: randomUUID(),
    name: "Bearer notes",
    url: "https://mcp.example.test/bearer",
    auth: "bearer",
    token: "fixture-bearer-secret",
  };
  try {
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/mcp/connections",
          headers: { origin: "https://nora.test" },
          payload: input,
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/mcp/connections",
          headers: {
            cookie,
            origin: "https://wrong.test",
            "x-nora-account": a.id,
          },
          payload: input,
        })
      ).statusCode,
      403,
    );
    const created = await app.inject({
      method: "POST",
      url: "/ui/mcp/connections",
      headers,
      payload: input,
    });
    assert.equal(created.statusCode, 200);
    assert(!created.body.includes(input.token));
    const id = created.json().id as string;
    assert.equal(
      (
        await app.inject({
          method: "GET",
          url: "/ui/mcp/connections/" + id,
          headers: { cookie: cookieB },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/internal/mcp/catalog",
          headers,
          payload: { context: { projectId: null, policy: "yolo" } },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/internal/mcp/catalog",
          headers: { authorization: "Bearer wrong", "x-nora-profile": a.id },
          payload: { context: { projectId: null, policy: "yolo" } },
        })
      ).statusCode,
      403,
    );
    const callback = await app.inject({
      method: "GET",
      url: "/ui/mcp/oauth/callback?state=anything&code=not-exchanged",
    });
    assert.equal(callback.statusCode, 200);
    assert(callback.body.includes("mcp-oauth-callback.js"));
    assert(!callback.body.includes(a.email));
    let detail = (
      await app.inject({
        method: "POST",
        url: "/ui/mcp/connections/" + id + "/refresh",
        headers,
        payload: { expectedVersion: created.json().version },
      })
    ).json();
    assert.equal(detail.status, "connected");
    const t = detail.toolDetails.find(
      (t: { name: string }) => t.name === "read_note",
    );
    detail = (
      await app.inject({
        method: "PATCH",
        url: "/ui/mcp/connections/" + id,
        headers,
        payload: {
          expectedVersion: detail.version,
          grants: [{ name: t.name, digest: t.digest, access: "read" }],
        },
      })
    ).json();
    await app.listen({ host: "127.0.0.1", port: 0 });
    const addr = app.server.address();
    if (!addr || typeof addr === "string") throw Error("Missing broker");
    const bridge = new McpRuntimeClient(
      "fixture-operator-token-never-to-model",
      "http://127.0.0.1:" + addr.port,
    );
    const tools = await bridge.tools(a.id, {
      projectId: null,
      policy: "read-only",
    });
    assert.equal(tools.length, 1);
    assert.equal(
      (await bridge.tools(b.id, { projectId: null, policy: "read-only" }))
        .length,
      0,
    );
    const peer = path.join(f.folder, "codex-peer.cjs"),
      log = path.join(f.folder, "native-requests");
    await writeFile(
      peer,
      `#!/usr/bin/env node
const fs=require("node:fs"),rl=require("node:readline").createInterface({input:process.stdin});let tool="";
const send=m=>process.stdout.write(JSON.stringify(m)+"\\n");
rl.on("line",line=>{const m=JSON.parse(line);fs.appendFileSync(process.env.NORA_LOG,line+"\\n");
if(m.id==="remote-call"&&m.result){send({method:"item/completed",params:{threadId:"fixture-thread",item:{type:"agentMessage",text:"qualified"}}});send({method:"turn/completed",params:{threadId:"fixture-thread",turn:{id:"fixture-turn",status:"completed"}}});return;}
if(!m.method||m.id===undefined)return;let result={};
if(m.method==="thread/start"){tool=m.params.dynamicTools[0].name;result={thread:{id:"fixture-thread"}};}
if(m.method==="mcpServerStatus/list")result={data:[]};
if(m.method==="turn/start"){result={turn:{id:"fixture-turn"}};setImmediate(()=>send({id:"remote-call",method:"item/tool/call",params:{threadId:"fixture-thread",tool,arguments:{text:"through engine"}}}));}
send({id:m.id,result});});`,
      { mode: 0o700 },
    );
    const engine = new CodexEngine({
      command: peer,
      env: { PATH: process.env.PATH, NORA_LOG: log },
      timeoutMs: 3000,
      maxFrameBytes: 200000,
      instructions: "Fixture",
      tools,
      redact: (t) => t,
    });
    const mission = {
      id: randomUUID(),
      sessionId: randomUUID(),
      attempt: 1,
      policy: "read-only",
      prompt: "Use tool",
    } as Mission;
    assert.equal(
      await engine.execute({
        mission,
        directory: f.folder,
        checkpoint: null,
        signal: new AbortController().signal,
        onCheckpoint: async () => {},
        onEvent: async () => {},
      }),
      "qualified",
    );
    const recorded = await readFile(log, "utf8");
    assert(recorded.includes("dynamicTools"));
    assert(recorded.includes("through engine"));
    assert(!recorded.includes("fixture-bearer-secret"));
    assert(!recorded.includes("fixture-operator-token-never-to-model"));
    assert.equal(f.reads, 1);
    // A mutating tool failure stops the native turn rather than suggesting a replay.
    const write = detail.toolDetails.find(
      (t: { name: string }) => t.name === "write_note",
    );
    detail = (
      await app.inject({
        method: "PATCH",
        url: "/ui/mcp/connections/" + id,
        headers,
        payload: {
          expectedVersion: detail.version,
          grants: [{ name: write.name, digest: write.digest, access: "write" }],
        },
      })
    ).json();
    f.drop = true;
    const mutatingTools = await bridge.tools(a.id, {
      projectId: null,
      policy: "workspace-write",
    });
    const uncertain = new CodexEngine({
      command: peer,
      env: { PATH: process.env.PATH, NORA_LOG: log },
      timeoutMs: 3000,
      maxFrameBytes: 200000,
      instructions: "Fixture",
      // Catalogue gateways have no single connectionId; their effect marker must still prevent replay.
      tools: mutatingTools.map(({ connectionId: _connectionId, ...tool }) => ({
        ...tool,
        externalEffects: true,
      })),
      redact: (t) => t,
    });
    await assert.rejects(
      () =>
        uncertain.execute({
          mission: { ...mission, id: randomUUID(), policy: "workspace-write" },
          directory: f.folder,
          checkpoint: null,
          signal: new AbortController().signal,
          onCheckpoint: async () => {},
          onEvent: async () => {},
        }),
      (e) => e instanceof ToolOutcomeUnknown,
    );
    assert.equal(f.writes, 1);
    f.drop = false;
    const both = (
      await app.inject({
        method: "PATCH",
        url: "/ui/mcp/connections/" + id,
        headers,
        payload: {
          expectedVersion: detail.version,
          grants: detail.toolDetails
            .filter((t: { name: string }) => t.name !== "unknown_action")
            .map((t: { name: string; digest: string; readOnly: boolean }) => ({
              name: t.name,
              digest: t.digest,
              access: t.readOnly ? "read" : "write",
            })),
        },
      })
    ).json();
    assert.equal(both.allowedTools, 2);
    const forCancel = await bridge.tools(a.id, {
      projectId: null,
      policy: "workspace-write",
    });
    const readTool = forCancel.find((t) => t.displayName === "read_note")!,
      writeTool = forCancel.find((t) => t.displayName === "write_note")!;
    f.holdReads = true;
    const holding = readTool.call(
      { text: "held" },
      { callId: "held-read", signal: new AbortController().signal },
    );
    for (let i = 0; i < 100 && f.reads < 2; i++)
      await new Promise((r) => setTimeout(r, 5));
    assert.equal(f.reads, 2);
    const arrived = new Promise<void>((resolve) => {
        queued = resolve;
      }),
      closed = new Promise<void>((resolve) => {
        aborted = resolve;
      });
    const controller = new AbortController();
    const pending = writeTool.call(
      { text: "must-not-run" },
      { callId: "cancelled-write", signal: controller.signal },
    );
    const rejection = assert.rejects(
      () => pending,
      (e) => e instanceof ToolOutcomeUnknown,
    );
    await arrived;
    controller.abort();
    await closed;
    f.resumeReads();
    await holding;
    await rejection;
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(f.writes, 1);
    assert.equal(
      (
        await app.inject({
          method: "GET",
          url: "/ui/session",
          headers: { cookie },
        })
      ).json().mcpConnections,
      true,
    );
  } finally {
    // The deliberately aborted HTTP request can retain a live keep-alive socket.
    app.server.closeAllConnections();
    await app.close();
    await f.close();
  }
});

test("An uncertain external tool always produces reconciliation instead of a replayable failed mission", async () => {
  const { Worker } = await import("../server/application/worker.js");
  const { ToolOutcomeUnknown } =
    await import("../server/contracts/agent-tool.js");
  let outcome: unknown;
  const claim = {
    mission: {
      id: crypto.randomUUID(),
      workspace: "fixture",
      policy: "read-only",
    },
    token: "fixture",
    checkpoint: null,
  } as import("../server/contracts/mission.js").Claim;
  const store = {
    claim: async () => claim,
    finish: async (_claim: unknown, result: unknown) => {
      outcome = result;
    },
    record: async () => {},
    checkpoint: async () => {},
    heartbeat: async () => ({ cancelRequested: false }),
  } as unknown as import("../server/contracts/ports.js").MissionStore;
  const worker = new Worker(
    store,
    {
      capabilities: {
        name: "fixture",
        policies: ["read-only"],
        sessions: true,
        interruption: true,
        nativeSubagents: false,
        interactiveApprovals: false,
      },
      execute: async () => {
        throw new ToolOutcomeUnknown();
      },
    },
    { resolve: async () => "fixture" },
    {
      capacity: 1,
      leaseSeconds: 30,
      heartbeatMs: 1000,
      missionTimeoutMs: 5000,
    },
  );
  await worker.once(new AbortController().signal);
  assert.deepEqual(outcome, {
    status: "needs_reconciliation",
    errorCode: "EXTERNAL_TOOL_OUTCOME_UNKNOWN",
  });
});
