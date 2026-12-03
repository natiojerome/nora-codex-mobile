import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { LocalMcpPolicy } from "../server/modules/mcp-connections/data/policy.js";
import { memoryReadTools } from "../server/modules/mcp-connections/data/memory-tools.js";
import {
  DataFailure,
  type DataMethod,
} from "../server/contracts/remote-data.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";

test("Memory policy: legacy defaults off, independent serialized updates, private persisted state", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-memory-policy-"));
  const file = path.join(folder, "policy.json"),
    policy = new LocalMcpPolicy(file);
  try {
    assert.deepEqual(await policy.status(), {
      projectTools: false,
      memoryTools: false,
    });
    await writeFile(file, JSON.stringify({ version: 1, projectTools: true }), {
      mode: 0o600,
    });
    assert.deepEqual(await policy.status(), {
      projectTools: true,
      memoryTools: false,
    });
    await Promise.all([policy.save(false), policy.save(undefined, true)]);
    assert.deepEqual(await policy.status(), {
      projectTools: false,
      memoryTools: true,
    });
    await policy.save(true);
    assert.deepEqual(await policy.status(), {
      projectTools: true,
      memoryTools: true,
    });
    assert.equal(JSON.parse(await readFile(file, "utf8")).version, 2);
    await writeFile(
      file,
      JSON.stringify({ version: 2, projectTools: true, memoryTools: "true" }),
    );
    await assert.rejects(() => policy.status());
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
test("Memory model tools: two read-only tools, bounded strict arguments, provenance preserved", async () => {
  const calls: { method: DataMethod; args: Record<string, unknown> }[] = [];
  const result = {
    items: [
      {
        id: randomUUID(),
        source: { namespace: "fixture", reference: "abc" },
        context: { namespace: "projects", id: "p" },
      },
    ],
    nextCursor: null,
  };
  const tools = memoryReadTools({
    status: async () => ({ services: [] }),
    call: async (method, args) => {
      calls.push({ method, args });
      return result;
    },
  });
  assert.deepEqual(
    tools.map((t) => t.name),
    ["nora_memory_search", "nora_memory_get"],
  );
  assert.deepEqual(
    await tools[0]!.call({ query: "matin", scope: "project" }),
    result,
  );
  assert.deepEqual(calls[0], {
    method: "memory_search",
    args: { query: "matin", scope: "project", limit: 5 },
  });
  await assert.rejects(() => tools[0]!.call({ limit: 100 }));
  await assert.rejects(() => tools[0]!.call({ includeContent: true }));
  await assert.rejects(() =>
    tools[1]!.call({ id: randomUUID(), tool: "memory_forget" }),
  );
  const id = randomUUID();
  await tools[1]!.call({ id });
  assert.deepEqual(calls[1], { method: "memory_get", args: { id } });
});
test("Memory gateway: authenticated reads, strict operations, provenance, CAS and explicit forgetting", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-memory-web-")),
    auth = new BrowserAuth(folder);
  await auth.init();
  const cookie = auth.cookie(await auth.issue());
  const calls: { method: DataMethod; args: Record<string, unknown> }[] = [];
  let failure: ConstructorParameters<typeof DataFailure>[0] | null = null;
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    apiOrigin: "http://127.0.0.1:1",
    apiToken: "fixture",
    remoteData: {
      status: async () => ({ services: [] }),
      call: async (method, args) => {
        if (failure) throw new DataFailure(failure);
        calls.push({ method, args });
        return { id: args.id, ...args };
      },
    },
    mcpPolicy: new LocalMcpPolicy(path.join(folder, "policy.json")),
  });
  const id = randomUUID(),
    operationId = randomUUID();
  const inject = (
    method: "GET" | "POST" | "PATCH",
    url: string,
    payload?: object,
    origin = "https://nora.test",
  ) =>
    app.inject({
      method,
      url,
      headers: { cookie, origin },
      ...(payload ? { payload } : {}),
    });
  try {
    assert.equal((await app.inject({ url: "/ui/memories" })).statusCode, 401);
    assert.equal(
      (
        await inject(
          "GET",
          "/ui/memories?scope=project&kind=decision&cursor=opaque",
        )
      ).statusCode,
      200,
    );
    assert.deepEqual(calls.at(-1), {
      method: "memory_search",
      args: { scope: "project", kind: "decision", cursor: "opaque", limit: 20 },
    });
    const body = { title: "Matin", content: "RDV le matin", operationId };
    assert.equal(
      (await inject("POST", "/ui/memories", body, "https://evil.invalid"))
        .statusCode,
      403,
    );
    assert.equal(
      (await inject("POST", "/ui/memories", { ...body, scope: "project" }))
        .statusCode,
      400,
    );
    assert.equal(
      (
        await inject("POST", "/ui/memories", {
          ...body,
          source: { namespace: "spoof" },
        })
      ).statusCode,
      400,
    );
    const created = await inject("POST", "/ui/memories", body);
    assert.equal(created.statusCode, 200);
    assert.deepEqual(calls.at(-1)?.args.source, {
      namespace: "nora-ui",
      reference: operationId,
    });
    assert.equal(
      (
        await inject("PATCH", "/ui/memories/" + id, {
          title: "x",
          content: "y",
          kind: "fact",
          tags: [],
        })
      ).statusCode,
      400,
    );
    const patch = {
      title: "x",
      content: "y",
      kind: "fact",
      tags: [],
      expectedVersion: 2,
    };
    assert.equal(
      (await inject("PATCH", "/ui/memories/" + id, { ...patch, source: null }))
        .statusCode,
      400,
    );
    assert.equal(
      (await inject("PATCH", "/ui/memories/" + id, patch)).statusCode,
      200,
    );
    assert.deepEqual(calls.at(-1), {
      method: "memory_update",
      args: { id, ...patch },
    });
    assert.equal(
      (await inject("GET", "/ui/memories/" + id + "/revisions?beforeVersion=3"))
        .statusCode,
      200,
    );
    assert.equal(
      (
        await inject("POST", "/ui/memories/" + id + "/forget", {
          expectedVersion: 2,
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await inject("POST", "/ui/memories/" + id + "/forget", {
          expectedVersion: 2,
          confirm: true,
        })
      ).statusCode,
      200,
    );
    assert.deepEqual(calls.at(-1), {
      method: "memory_forget",
      args: { id, expectedVersion: 2 },
    });
    for (const [code, status] of [
      ["DATA_GONE", 410],
      ["DATA_CONFLICT", 409],
      ["DATA_OUTCOME_UNKNOWN", 503],
      ["DATA_AUTH_REQUIRED", 412],
    ] as const) {
      failure = code;
      assert.equal(
        (await inject("GET", "/ui/memories/" + id)).statusCode,
        status,
      );
    }
    failure = null;
    assert.equal(
      (await inject("POST", "/ui/mcp/policy", { memoryTools: true }))
        .statusCode,
      200,
    );
    assert.equal(
      (await inject("POST", "/ui/mcp/policy", { projectTools: true })).json()
        .memoryTools,
      true,
    );
    assert.equal((await inject("POST", "/ui/mcp/policy", {})).statusCode, 400);
  } finally {
    await app.close();
    await rm(folder, { recursive: true, force: true });
  }
});

test("Memory transport: fixed service, SDK negotiation, GONE, unknown writes without retry", async () => {
  const { McpData } =
    await import("../server/modules/mcp-connections/data/client.js");
  const urls: string[] = [];
  let writes = 0,
    mode = "ok";
  const data = new McpData(
    (name) => ({
      url: "https://mcps.natio.re/" + name,
      token: "nmc_" + "a".repeat(43),
    }),
    undefined,
    async (input, init) => {
      urls.push(String(input));
      const message = JSON.parse(String(init?.body));
      if (message.id === undefined) return new Response(null, { status: 202 });
      let result: unknown = {};
      if (message.method === "initialize")
        result = {
          protocolVersion: "2025-11-25",
          serverInfo: { name: "fixture", version: "1" },
          capabilities: { tools: {} },
        };
      if (message.method === "tools/call") {
        if (message.params.name === "memory_create") {
          writes++;
          if (mode === "lost") throw Error("Disconnected");
        }
        result =
          mode === "gone"
            ? {
                isError: true,
                content: [],
                structuredContent: { error: { code: "GONE" } },
              }
            : {
                content: [],
                structuredContent: { items: [], nextCursor: null },
              };
      }
      return new Response(
        JSON.stringify({ jsonrpc: "2.0", id: message.id, result }),
        { headers: { "Content-Type": "application/json" } },
      );
    },
  );
  await data.call("memory_search", { query: "matin" });
  assert(urls.every((u) => u === "https://mcps.natio.re/memory"));
  mode = "gone";
  await assert.rejects(
    () => data.call("memory_create", {}),
    (e) => e instanceof DataFailure && e.code === "DATA_GONE",
  );
  mode = "lost";
  await assert.rejects(
    () => data.call("memory_create", {}),
    (e) => e instanceof DataFailure && e.code === "DATA_OUTCOME_UNKNOWN",
  );
  assert.equal(writes, 2);
  const count = urls.length;
  await assert.rejects(
    () => data.call("memory_export" as DataMethod, {}),
    (e) => e instanceof DataFailure && e.code === "DATA_INVALID",
  );
  assert.equal(urls.length, count);
});

test("Project model tool translates its public projectId into the MCP id contract", async () => {
  const { projectReadTools } =
    await import("../server/modules/mcp-connections/data/tools.js");
  let received: unknown;
  const tools = projectReadTools({
    status: async () => ({ services: [] }),
    call: async (method, args) => {
      received = { method, args };
      return {};
    },
  });
  const id = randomUUID();
  await tools[1]!.call({ projectId: id });
  assert.deepEqual(received, {
    method: "projects_overview",
    args: { id, limit: 10 },
  });
});
