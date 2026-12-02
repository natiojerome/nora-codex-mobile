import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
test("Automation MCP stdio: owner fixed by configuration, strict tools, operation key and redacted errors", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-automation-mcp-")),
    token = randomUUID() + randomUUID(),
    owner = randomUUID(),
    seen: { method: string; url: string; key: string | undefined }[] = [];
  const file = path.join(folder, "token");
  await writeFile(file, token, { mode: 0o600 });
  let fail = false;
  const server = createServer((req, res) => {
    assert.equal(req.headers.authorization, "Bearer " + token);
    assert.equal(req.headers["x-nora-profile"], owner);
    seen.push({
      method: req.method!,
      url: req.url!,
      key: req.headers["idempotency-key"] as string | undefined,
    });
    res.setHeader("Content-Type", "application/json");
    if (fail) {
      res.writeHead(503);
      res.end(JSON.stringify({ error: { code: "PRIVATE_BEARER_" + token } }));
    } else res.end(JSON.stringify({ items: [], ok: true }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as { port: number }).port;
  const client = new Client(
    { name: "qualification", version: "1" },
    { capabilities: {} },
  );
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.resolve("mcps/automations/dist/main.js")],
    env: {
      NORA_AUTOMATIONS_PROFILE: owner,
      NORA_API_TOKEN_FILE: file,
      NORA_AUTOMATIONS_API: "http://127.0.0.1:" + port,
    },
    stderr: "pipe",
  });
  try {
    await client.connect(transport);
    const tools = await client.listTools();
    assert.equal(tools.tools.length, 10);
    assert(tools.tools.some((t) => t.name === "schedule_create"));
    assert.notEqual(
      (await client.callTool({ name: "automation_list", arguments: {} }))
        .isError,
      true,
    );
    const key = randomUUID(),
      id = randomUUID();
    await client.callTool({
      name: "automation_run",
      arguments: { id, operationId: key },
    });
    assert.equal(seen.at(-1)?.key, key);
    const count = seen.length;
    assert.equal(
      (
        await client.callTool({
          name: "automation_list",
          arguments: { accountId: randomUUID() },
        })
      ).isError,
      true,
    );
    assert.equal(seen.length, count);
    const eventRule = {
      name: "Après contrôle",
      source: { kind: "task", id: randomUUID() },
      status: "succeeded",
      targetTaskId: randomUUID(),
      cooldownSeconds: 60,
      active: false,
      archived: false,
    };
    assert.notEqual(
      (
        await client.callTool({
          name: "event_rule_put",
          arguments: { id, expectedVersion: 0, definition: eventRule },
        })
      ).isError,
      true,
    );
    assert.equal(seen.at(-1)?.method, "PUT");
    assert.equal(seen.at(-1)?.url, "/v1/event-rules/" + id);
    const beforeInvalid = seen.length;
    assert.equal(
      (
        await client.callTool({
          name: "event_rule_put",
          arguments: {
            id,
            expectedVersion: 0,
            definition: { ...eventRule, cooldownSeconds: 0 },
          },
        })
      ).isError,
      true,
    );
    assert.equal(seen.length, beforeInvalid);
    assert.notEqual(
      (await client.callTool({ name: "event_rule_get", arguments: { id } }))
        .isError,
      true,
    );
    assert.equal(seen.at(-1)?.url, "/v1/event-rules/" + id);
    assert.notEqual(
      (await client.callTool({ name: "webhook_list", arguments: {} })).isError,
      true,
    );
    assert.equal(seen.at(-1)?.url, "/v1/webhooks");
    assert(
      !tools.tools.some(
        (t) => t.name.includes("webhook") && t.name.includes("key"),
      ),
    );
    fail = true;
    const result = await client.callTool({
      name: "automation_get",
      arguments: { id },
    });
    assert.equal(result.isError, true);
    assert(!JSON.stringify(result).includes(token));
    assert(JSON.stringify(result).includes("UNAVAILABLE"));
  } finally {
    await client.close();
    await new Promise<void>((r) => server.close(() => r()));
    await rm(folder, { recursive: true, force: true });
  }
});
