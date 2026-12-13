import { contextTools } from "../server/application/conversation-context.js";
import { workPlanTools } from "../server/application/work-plan.js";
import { toolCatalogue } from "../server/application/tool-catalogue.js";
import { McpRuntimeClient } from "../server/modules/mcp-connections/runtime-client.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { noraTools } from "../server/contracts/nora-tools.js";
import { automationTools } from "../server/application/automation-tools.js";
import { eventRuleTools } from "../server/application/event-rule-tools.js";
import { webhookReadTools } from "../server/application/webhook-tools.js";
import { delegationTools } from "../server/application/delegation.js";
import { projectReadTools } from "../server/modules/mcp-connections/data/tools.js";
import { memoryReadTools } from "../server/modules/mcp-connections/data/memory-tools.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";

test("Tool inventory shares names/descriptions with every executable factory, never calls a service", () => {
  const forbidden = new Proxy(
    {},
    {
      get() {
        throw Error("Inventory attempted service access");
      },
    },
  );
  const tools = [
    ...contextTools(forbidden as Parameters<typeof contextTools>[0]),
    ...workPlanTools(
      forbidden as Parameters<typeof workPlanTools>[0],
      forbidden as Parameters<typeof workPlanTools>[1],
    ),
    ...toolCatalogue(
      [
        {
          name: "unused",
          description: "unused",
          inputSchema: {},
          readOnly: false,
          call: async () => {
            throw Error("No execution");
          },
        },
      ],
      () => ({ valid: true, errors: [] }),
      "inventory",
    ),
    ...new McpRuntimeClient("not-used").privateTools("owner", "session", null),
    ...automationTools(
      forbidden as Parameters<typeof automationTools>[0],
      "owner",
    ),
    ...eventRuleTools(
      forbidden as Parameters<typeof eventRuleTools>[0],
      "owner",
    ),
    ...webhookReadTools(
      forbidden as Parameters<typeof webhookReadTools>[0],
      "owner",
    ),
    ...delegationTools(
      forbidden as Parameters<typeof delegationTools>[0],
      forbidden as Parameters<typeof delegationTools>[1],
      "owner",
      forbidden as Parameters<typeof delegationTools>[3],
    ),
    ...projectReadTools(forbidden as Parameters<typeof projectReadTools>[0]),
    ...memoryReadTools(forbidden as Parameters<typeof memoryReadTools>[0]),
  ];
  assert.equal(new Set(tools.map((t) => t.name)).size, 28);
  assert.deepEqual(
    tools.map(({ name, description }) => ({ name, description })),
    noraTools.map(({ name, description }) => ({ name, description })),
  );
  assert.equal(noraTools.filter((t) => t.origin === "local").length, 24);
  assert.equal(noraTools.filter((t) => t.origin === "mcp").length, 4);
  assert(noraTools.filter((t) => t.origin === "mcp").every((t) => t.readOnly));
  const readOnly = [
    ...automationTools(
      forbidden as Parameters<typeof automationTools>[0],
      "owner",
      true,
    ),
    ...eventRuleTools(
      forbidden as Parameters<typeof eventRuleTools>[0],
      "owner",
      true,
    ),
  ];
  assert(
    readOnly.every(
      (tool) => noraTools.find((t) => t.name === tool.name)?.readOnly,
    ),
  );
  assert.equal(
    delegationTools(
      forbidden as Parameters<typeof delegationTools>[0],
      forbidden as Parameters<typeof delegationTools>[1],
      undefined,
      forbidden as Parameters<typeof delegationTools>[3],
    ).length,
    0,
  );
});
test("Tool inventory is private, origin checked, read only and contains no credentials or executable callbacks", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-tool-catalogue-")),
    auth = new BrowserAuth(folder);
  await auth.init();
  const owner = { id: randomUUID(), email: "inventory@example.test" };
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    apiToken: "not-exposed-token",
    apiOrigin: "http://127.0.0.1:1",
    accounts: {
      state: () => ({
        required: true,
        configured: true,
        server: "https://mcp.test",
        account: owner,
      }),
      connect: async () => {
        throw Error("No login during inventory");
      },
      cancel: () => {},
      start: async () => {
        throw Error("No login");
      },
      poll: async () => {
        throw Error("No login");
      },
    },
  });
  try {
    assert.equal(
      (await app.inject({ method: "GET", url: "/ui/tools" })).statusCode,
      401,
    );
    const cookie = auth.cookie(await auth.issue(owner.id));
    const wrong = auth.cookie(await auth.issue(randomUUID()));
    assert.equal(
      (
        await app.inject({
          method: "GET",
          url: "/ui/tools",
          headers: { cookie: wrong },
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await app.inject({
          method: "GET",
          url: "/ui/tools",
          headers: { cookie, origin: "https://wrong.test" },
        })
      ).statusCode,
      403,
    );
    const result = await app.inject({
      method: "GET",
      url: "/ui/tools",
      headers: { cookie },
    });
    assert.equal(result.statusCode, 200);
    assert.equal(result.headers["cache-control"], "no-store");
    assert.deepEqual(result.json().items, noraTools);
    assert.equal(result.json().nativeToolsEnumerated, false);
    assert(!result.body.includes("not-exposed-token"));
    for (const item of result.json().items) {
      assert(!("call" in item));
      assert(!("inputSchema" in item));
    }
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/tools",
          headers: { cookie, origin: "https://nora.test" },
          payload: { name: "nora_delegate" },
        })
      ).statusCode,
      404,
    );
  } finally {
    await app.close();
    await rm(folder, { recursive: true, force: true });
  }
});
