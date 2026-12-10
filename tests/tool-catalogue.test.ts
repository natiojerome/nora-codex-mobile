import { test } from "node:test";
import assert from "node:assert/strict";
import {
  toolCatalogue,
  toolGrantSnapshot,
  specialistTools,
} from "../server/application/tool-catalogue.js";
import { toolArgumentsValidator } from "../server/modules/tool-validation/ajv/index.js";
import {
  ToolOutcomeUnknown,
  type AgentTool,
} from "../server/contracts/agent-tool.js";
const schema = {
  type: "object",
  properties: {
    amount: { type: "integer", minimum: 1 },
    client: { type: "string", format: "uuid" },
  },
  required: ["amount", "client"],
  additionalProperties: false,
};
const op = "11111111-1111-4111-8111-111111111111",
  client = "22222222-2222-4222-8222-222222222222";
const exec = { callId: "native-request", signal: new AbortController().signal };
function fixture() {
  let writes = 0;
  const receipts = new Map<string, Record<string, unknown>>();
  const tool: AgentTool = {
    name: "billing_draft",
    displayName: "billing_document_draft",
    service: "billing",
    revision: "a".repeat(64),
    description: "Créer une facture brouillon",
    inputSchema: schema,
    readOnly: false,
    call: async (args, execution) => {
      assert(execution);
      const old = receipts.get(execution.callId);
      if (old) {
        assert.deepEqual(old, args);
        return { id: "draft", status: "draft" };
      }
      receipts.set(execution.callId, args);
      writes++;
      return { id: "draft", status: "draft" };
    },
  };
  return {
    tool,
    get writes() {
      return writes;
    },
  };
}
test("A large catalogue exposes only four stable tools and bounded semantic search, not all contracts", async () => {
  const f = fixture();
  const source = [
    f.tool,
    ...Array.from({ length: 170 }, (_, i) => ({
      ...f.tool,
      name: "other_" + i,
      displayName: "unrelated_" + i,
      service: "other",
      description: "Unrelated operation",
    })),
  ];
  const tools = toolCatalogue(source, toolArgumentsValidator(), "mission");
  assert.equal(tools.length, 4);
  const found = await tools[0]!.call({
    query: "préparer facture brouillon",
    limit: 3,
  });
  const items = found.items as Record<string, unknown>[];
  assert.equal(items[0]!.toolId, "billing_draft");
  const natural = await tools[0]!.call({
    query: "préparer les factures pour mes clients",
  });
  assert.equal(
    (natural.items as Record<string, unknown>[])[0]!.toolId,
    "billing_draft",
  );
  assert(items.length <= 3);
  assert(!JSON.stringify(found).includes("inputSchema"));
  assert.equal(
    (await tools[0]!.call({ query: "facture", service: "forbidden" })).total,
    0,
  );
  const described = await tools[1]!.call({ toolId: "billing_draft" });
  assert.deepEqual(described.inputSchema, schema);
  assert.equal(described.executor, "nora_tool_execute");
  assert.equal(f.writes, 0);
});
test("Describe, revision, executor and JSON Schema guard a write; operation IDs survive request retries", async () => {
  const f = fixture();
  const tools = toolCatalogue([f.tool], toolArgumentsValidator(), "mission");
  const run = tools[3]!;
  const args = {
    toolId: f.tool.name,
    revision: f.tool.revision,
    operationId: op,
    arguments: { amount: 120, client },
  };
  assert.equal((await run.call(args, exec)).isError, true);
  assert.equal(f.writes, 0);
  await tools[1]!.call({ toolId: f.tool.name });
  for (const a of [
    { ...args, revision: "b".repeat(64) },
    { ...args, arguments: { amount: "120", client } },
    { ...args, arguments: { amount: 120, client: "not-a-uuid" } },
    { ...args, arguments: { amount: 120, client, unknown: true } },
  ])
    assert.equal((await run.call(a, exec)).isError, true);
  assert.equal((await tools[2]!.call(args, exec)).isError, true);
  assert.equal(f.writes, 0);
  const result = await run.call(args, exec);
  assert.equal(result.status, "draft");
  await run.call(args, { callId: "different-native-request" });
  assert.equal(f.writes, 1);
});
test("Specialists receive the frozen intersection; additions, changed contracts and revoked tools never widen it", () => {
  const f = fixture(),
    grants = toolGrantSnapshot([f.tool]);
  assert.equal(grants.length, 1);
  assert.deepEqual(specialistTools([f.tool], grants), [f.tool]);
  assert.deepEqual(specialistTools([], grants), []);
  assert.deepEqual(
    specialistTools([{ ...f.tool, revision: "b".repeat(64) }], grants),
    [],
  );
  assert.deepEqual(
    specialistTools([{ ...f.tool, service: "mail" }], grants),
    [],
  );
  assert.deepEqual(specialistTools([{ ...f.tool, name: "new" }], grants), []);
  assert.deepEqual(specialistTools([f.tool]), []);
});
test("Unknown writes pause rather than becoming a retryable tool error; oversized results do not lose their receipt", async () => {
  const f = fixture();
  const t = {
    ...f.tool,
    call: async () => {
      throw new ToolOutcomeUnknown();
    },
  };
  const tools = toolCatalogue([t], toolArgumentsValidator(), "mission");
  await tools[1]!.call({ toolId: t.name });
  await assert.rejects(
    () =>
      tools[3]!.call(
        {
          toolId: t.name,
          revision: t.revision,
          operationId: op,
          arguments: { amount: 1, client },
        },
        exec,
      ),
    ToolOutcomeUnknown,
  );
  const large = {
    ...f.tool,
    readOnly: true,
    call: async () => ({ data: "x".repeat(120000) }),
  };
  const reads = toolCatalogue([large], toolArgumentsValidator(), "mission");
  assert.equal(reads.length, 3);
  await reads[1]!.call({ toolId: large.name });
  const output = await reads[2]!.call(
    {
      toolId: large.name,
      revision: large.revision,
      arguments: { amount: 1, client },
    },
    exec,
  );
  assert.equal(output.outputTruncated, true);
  assert(JSON.stringify(output).length < 90000);
});
test("JSON Schema validation covers modern dialects, never coerces or fills defaults and fails closed on unsupported references", () => {
  const validate = toolArgumentsValidator(),
    input = { amount: "1", client };
  assert.equal(validate(schema, input).valid, false);
  assert.equal(input.amount, "1");
  for (const $schema of [
    "https://json-schema.org/draft/2020-12/schema",
    "https://json-schema.org/draft/2019-09/schema",
  ])
    assert.equal(
      validate({ ...schema, $schema }, { amount: 1, client }).valid,
      true,
    );
  assert.equal(
    validate({ $ref: "https://invalid.test/schema" }, {}).valid,
    false,
  );
});

test("A live specialist revocation blocks already-described calls and access upgrades never enter a frozen grant", async () => {
  const f = fixture(),
    grants = toolGrantSnapshot([f.tool]);
  let enabled = true;
  const restricted = specialistTools([f.tool], grants, async () => enabled);
  const catalogue = toolCatalogue(
    restricted,
    toolArgumentsValidator(),
    "mission",
  );
  const contract = await catalogue[1]!.call({ toolId: f.tool.name });
  enabled = false;
  const denied = await catalogue[3]!.call(
    {
      toolId: f.tool.name,
      revision: contract.revision,
      operationId: op,
      arguments: { amount: 1, client },
    },
    exec,
  );
  assert.equal(denied.isError, true);
  assert.equal(f.writes, 0);
  const reads = { ...f.tool, readOnly: true };
  assert.deepEqual(specialistTools([f.tool], toolGrantSnapshot([reads])), []);
});

test("Local capabilities remain searchable through the advertised nora service filter", async () => {
  const f = fixture();
  const { service: _service, revision: _revision, ...local } = f.tool;
  const tools = toolCatalogue([local], toolArgumentsValidator(), "mission");
  const result = await tools[0]!.call({ query: "facture", service: "nora" });
  assert.equal(result.total, 1);
  assert.equal(f.writes, 0);
});
