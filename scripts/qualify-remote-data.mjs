import { DeviceAccount } from "../dist/server/modules/accounts/device-account.js";
import { McpData } from "../dist/server/modules/mcp-connections/data/client.js";
import { writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const account = new DeviceAccount("/var/lib/nora/web/account");
await account.init();
const data = new McpData((name) => account.credential(name));
const state = await data.status(),
  page = await data.call("projects_search", { limit: 1 });
const report = {
  at: new Date().toISOString(),
  passed: false,
  realMcp: true,
  modelCalls: 0,
  existingUserDataModified: false,
  services: state.services,
  projectsFirstPageReadable: Array.isArray(page.items),
  checks: {},
};
if (process.argv.includes("--write-synthetic")) {
  const operationId = randomUUID(),
    name = "Qualification Nora · " + operationId;
  let project;
  try {
    project = await data.call("projects_create", {
      name,
      objective:
        "Vérifier le raccordement Nora au MCP avec des données synthétiques.",
      status: "planning",
      operationId,
    });
    const replay = await data.call("projects_create", {
      name,
      objective:
        "Vérifier le raccordement Nora au MCP avec des données synthétiques.",
      status: "planning",
      operationId,
    });
    report.checks.sameCreateReceipt = project.id === replay.id;
    const goal = await data.call("projects_item_create", {
      projectId: project.id,
      kind: "goal",
      title: "Objectif de qualification",
      operationId: randomUUID(),
    });
    const task = await data.call("projects_item_create", {
      projectId: project.id,
      kind: "task",
      title: "Tâche synthétique",
      operationId: randomUUID(),
    });
    const blocker = await data.call("projects_item_create", {
      projectId: project.id,
      kind: "blocker",
      title: "Blocage synthétique",
      operationId: randomUUID(),
    });
    await data.call("projects_item_update", {
      id: blocker.id,
      expectedVersion: blocker.version,
      status: "resolved",
      evidence: "Contrôle synthétique effectué",
    });
    const changed = await data.call("projects_update", {
      id: project.id,
      expectedVersion: project.version,
      nextAction: "Qualification contrôlée",
    });
    let conflict = false;
    try {
      await data.call("projects_update", {
        id: project.id,
        expectedVersion: project.version,
        name: "stale",
      });
    } catch (e) {
      conflict = e.code === "DATA_CONFLICT";
    }
    report.checks.staleVersionRejected = conflict;
    const overview = await data.call("projects_overview", {
      id: project.id,
      limit: 100,
    });
    report.checks.itemsPersisted = [goal.id, task.id, blocker.id].every((id) =>
      overview.items.some((i) => i.id === id),
    );
    report.checks.projectUpdated =
      overview.project.nextAction === "Qualification contrôlée";
    project = changed;
  } finally {
    if (project?.id) {
      const current = await data.call("projects_overview", { id: project.id });
      await data.call("projects_update", {
        id: project.id,
        expectedVersion: current.project.version,
        status: "archived",
      });
      report.syntheticProjectArchived = true;
    }
  }
}
report.passed =
  report.projectsFirstPageReadable &&
  state.services.find((s) => s.id === "projects")?.connected === true &&
  Object.values(report.checks).every(Boolean);
await writeFile(
  process.env.NORA_QUALIFICATION_REPORT ??
    "qualification/native/remote-data.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report));
if (!report.passed) process.exitCode = 1;
