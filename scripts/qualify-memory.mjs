import { projectReadTools } from "../dist/server/modules/mcp-connections/data/tools.js";
// Operator qualification: dedicated MCP key remains private; no existing memory changed.
import { DeviceAccount } from "../dist/server/modules/accounts/device-account.js";
import { McpData } from "../dist/server/modules/mcp-connections/data/client.js";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const account = new DeviceAccount("/var/lib/nora/web/account");
await account.init();
const data = new McpData((name) => account.credential(name));
const report = {
  at: new Date().toISOString(),
  passed: false,
  realMcp: true,
  modelCalls: 0,
  existingUserDataModified: false,
  checks: {},
};
const page = await data.call("memory_search", { limit: 1 });
assert(Array.isArray(page.items));
assert("nextCursor" in page);
report.checks.realSearchReadable = true;
const projects = await data.call("projects_search", { limit: 1 });
if (Array.isArray(projects.items) && projects.items.length) {
  const id = projects.items[0].id;
  const overview = await projectReadTools(data)[1].call({ projectId: id });
  assert.equal(overview.project.id, id);
  report.checks.projectOverviewAliasUsesRealContract = true;
}

if (page.items.length) {
  const m = await data.call("memory_get", { id: page.items[0].id });
  assert(m.id && m.version && typeof m.content === "string");
  const revisions = await data.call("memory_revisions", { id: m.id, limit: 1 });
  assert(Array.isArray(revisions.items));
  report.checks.realDetailAndRevisionsReadable = true;
}
if (process.argv.includes("--write-synthetic")) {
  const operationId = randomUUID(),
    source = { namespace: "nora-qualification", reference: operationId };
  const body = {
    title: "Qualification Nora · " + operationId,
    content:
      "Souvenir synthétique temporaire pour qualification du raccordement MCP.",
    kind: "other",
    scope: "personal",
    tags: ["qualification"],
    source,
    operationId,
  };
  let item;
  try {
    item = await data.call("memory_create", body);
    assert.equal((await data.call("memory_create", body)).id, item.id);
    report.checks.replayHasSameIdentity = true;
    const changed = await data.call("memory_update", {
      id: item.id,
      expectedVersion: item.version,
      content: "Souvenir synthétique corrigé.",
    });
    assert.equal(changed.version, item.version + 1);
    assert.deepEqual(changed.source, source);
    await assert.rejects(
      () =>
        data.call("memory_update", {
          id: item.id,
          expectedVersion: item.version,
          content: "Version périmée",
        }),
      (e) => e.code === "DATA_CONFLICT",
    );
    const revisions = await data.call("memory_revisions", {
      id: item.id,
      limit: 1,
    });
    assert(revisions.nextCursor);
    assert.equal(revisions.items[0].version, changed.version);
    const previous = await data.call("memory_revisions", {
      id: item.id,
      beforeVersion: Number(revisions.nextCursor),
      limit: 1,
    });
    assert.equal(previous.items[0].version, item.version);
    report.checks.casProvenanceAndRevisionPagination = true;
  } finally {
    // Reconcile creation by its own receipt only, never search/delete by a title.
    if (!item) item = await data.call("memory_create", body);
    const current = await data.call("memory_get", { id: item.id });
    assert.deepEqual(current.source, source);
    await data.call("memory_forget", {
      id: current.id,
      expectedVersion: current.version,
    });
    await assert.rejects(
      () => data.call("memory_get", { id: current.id }),
      (e) => e.code === "DATA_NOT_FOUND",
    );
    await assert.rejects(
      () => data.call("memory_create", body),
      (e) => e.code === "DATA_GONE",
    );
    report.checks.syntheticForgottenWithoutResurrection = true;
  }
}
report.passed = true;
console.log(JSON.stringify(report));
