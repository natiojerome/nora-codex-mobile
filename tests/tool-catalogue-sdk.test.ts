import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mcpFixture } from "./fixtures/mcp-server.js";
import {
  toolCatalogue,
  toolGrantSnapshot,
  specialistTools,
} from "../server/application/tool-catalogue.js";
import { toolArgumentsValidator } from "../server/modules/tool-validation/ajv/index.js";
import type { AgentTool } from "../server/contracts/agent-tool.js";
import { McpConnectionFailure } from "../server/contracts/mcp-connections.js";

test("Specialist catalogue reaches the real MCP SDK, replays a stable write once and respects later revocation", async () => {
  const f = await mcpFixture(),
    manager = f.manager();
  try {
    let connection = await manager.create({
      operationId: randomUUID(),
      name: "Billing test",
      url: "https://mcps.natio.re/billing",
      auth: "none",
    });
    connection = await manager.refresh(connection.id, connection.version);
    connection = await manager.edit(connection.id, {
      expectedVersion: connection.version,
      grants: connection.toolDetails.map((t) => ({
        name: t.name,
        digest: t.digest,
        access: t.readOnly === true ? ("read" as const) : ("write" as const),
      })),
    });
    const context = { projectId: null, policy: "workspace-write" as const };
    const capabilities: AgentTool[] = (await manager.catalog(context)).map(
      (t) => ({
        name: t.name,
        displayName: t.remoteName,
        service: t.service!,
        revision: t.digest,
        connectionId: t.connectionId,
        description: t.description,
        inputSchema: t.inputSchema,
        readOnly: t.access === "read",
        call: async (args, execution) => {
          assert(execution);
          try {
            return await manager.call({
              connectionId: t.connectionId,
              remoteName: t.remoteName,
              digest: t.digest,
              version: t.version,
              context,
              arguments: args,
              callId: execution.callId,
            });
          } catch (e) {
            if (e instanceof McpConnectionFailure)
              return { isError: true, error: { code: e.code } };
            throw e;
          }
        },
      }),
    );
    assert(capabilities.every((t) => t.service === "billing"));
    const snapshot = toolGrantSnapshot(capabilities).filter(
      (t) => t.service === "billing",
    );
    assert.equal(specialistTools(capabilities, snapshot).length, 3);
    const tools = toolCatalogue(
      specialistTools(capabilities, snapshot),
      toolArgumentsValidator(),
      "specialist-mission",
    );
    const write = capabilities.find((t) => t.displayName === "write_note")!;
    const contract = await tools[1]!.call({ toolId: write.name });
    const input = {
      toolId: write.name,
      revision: contract.revision,
      operationId: randomUUID(),
      arguments: { text: "specialist proof" },
    };
    const execution = { callId: "native-call-1" };
    assert(!(await tools[3]!.call(input, execution)).isError);
    assert(!(await tools[3]!.call(input, { callId: "native-call-2" })).isError);
    assert.equal(f.writes, 1);
    const conflict = await tools[3]!.call(
      { ...input, arguments: { text: "different intent" } },
      execution,
    );
    assert.equal(conflict.isError, true);
    assert.equal(f.writes, 1);
    connection = await manager.edit(connection.id, {
      expectedVersion: connection.version,
      grants: [],
    });
    const denied = await tools[3]!.call(
      { ...input, operationId: randomUUID() },
      execution,
    );
    assert.equal(denied.isError, true);
    assert.equal(f.writes, 1);
    assert.equal((await manager.catalog(context)).length, 0);
    assert.deepEqual(specialistTools([], snapshot), []);
  } finally {
    await f.close();
  }
});
