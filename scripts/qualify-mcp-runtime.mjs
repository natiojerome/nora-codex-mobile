import { execFileSync } from "node:child_process";
import { readFile, writeFile, unlink } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
if (process.getuid?.() !== 0 || process.env.NORA_OPERATOR_QA !== "mcp-fixture")
  throw Error("Operator fixture QA required");
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
const { token } = JSON.parse(raw);
raw = "";
const base = process.argv[2],
  nonce = base?.split("/").at(-1),
  origin = "https://dev.natio.re";
if (!/^https:\/\/dev\.natio\.re\/_qa\/mcp\/[a-f0-9]{24}$/.test(base ?? ""))
  throw Error("Fixed fixture base required");
const cookie = "__Host-nora-session=" + token;
const get = async (p) => {
  const r = await fetch(origin + p, {
    headers: { Cookie: cookie },
    redirect: "error",
  });
  if (!r.ok) throw Error("QA read failed");
  return r.json();
};
const session = await get("/ui/session"),
  owner = session.account?.id;
const headers = {
  Cookie: cookie,
  Origin: origin,
  "X-Nora-Account": owner,
  "Content-Type": "application/json",
};
const own = (r) =>
  r.url.startsWith(base + "/") && r.name.startsWith("QA MCP " + nonce + " ");
const report = {
  passed: false,
  syntheticMutationsOnly: true,
  realIntegratedReads: true,
  modelCalls: 0,
  checks: {},
};
const receipts = [];
try {
  const { McpRuntimeClient } =
    await import("file:///opt/nora/worker-current/dist/server/modules/mcp-connections/runtime-client.js");
  const { loadConfig, readPrivate } =
    await import("file:///opt/nora/worker-current/dist/server/app/config.js");
  const pid = execFileSync(
    "systemctl",
    ["show", "nora-worker", "-p", "MainPID", "--value"],
    { encoding: "utf8" },
  ).trim();
  if (!/^[1-9][0-9]*$/.test(pid)) throw Error("Worker not running");
  const environment = Object.fromEntries(
    (await readFile("/proc/" + pid + "/environ", "utf8"))
      .split("\0")
      .filter((v) => v.includes("="))
      .map((v) => {
        const at = v.indexOf("=");
        return [v.slice(0, at), v.slice(at + 1)];
      }),
  );
  const operatorToken = await readPrivate(
    loadConfig(environment).NORA_WEB_TOKEN_FILE,
  );
  report.checks.actualWorkerEnvironmentBrokerToken = true;
  const items = (await get("/ui/mcp/connections")).items,
    connection = items.find((r) => own(r) && r.auth === "oauth");
  if (!connection || connection.allowedTools !== 1)
    throw Error("Qualified OAuth fixture missing");
  const tools = await new McpRuntimeClient(operatorToken).tools(owner, {
    projectId: null,
    policy: "read-only",
  });
  const tool = tools.find(
    (t) => t.connectionId === connection.id && t.displayName === "fixture_echo",
  );
  if (!tool) throw Error("Runtime tool missing");
  const callId = "qa-" + nonce,
    result = await tool.call(
      { text: "qualification" },
      { callId, signal: AbortSignal.timeout(24000) },
    );
  if (
    !JSON.stringify(result).includes("fixture-ok") ||
    JSON.stringify(result).includes("fixture-access-" + nonce)
  )
    throw Error("Runtime result invalid");
  report.checks.deployedWorkerBrokerToHttpsTool = true;
  report.checks.credentialsRedacted = true;
  const { DeviceAccount } =
    await import("file:///opt/nora/worker-current/dist/server/modules/accounts/device-account.js");
  const root = "/var/lib/nora/web/account",
    selected = await DeviceAccount.profileFolder(root, owner);
  const receipt = path.join(
    selected === root ? path.dirname(root) : selected,
    "mcp-connections",
    "call-" +
      createHash("sha256")
        .update(JSON.stringify({ id: connection.id, call: callId }))
        .digest("hex") +
      ".json",
  );
  receipts.push(receipt);
  const integrated = (await get("/ui/mcp/connections")).items.filter(
    (r) => r.managedService,
  );
  if (integrated.length !== 4) throw Error("Integrated registry incomplete");
  const runtime = new McpRuntimeClient(operatorToken);
  const nativeStatus = await runtime.data(owner).status();
  if (!nativeStatus.services.every((s) => s.connected))
    throw Error("Integrated service unavailable");
  const projects = await runtime
    .data(owner)
    .call("projects_search", { limit: 1 });
  if (!Array.isArray(projects.items))
    throw Error("Integrated application read failed");
  report.checks.integratedApplicationViaSameBroker = true;
  const nativeConnection = integrated.find(
      (r) => r.managedService === "projects",
    ),
    nativeTool = tools.find(
      (t) =>
        t.connectionId === nativeConnection?.id &&
        t.displayName === "projects_search" &&
        t.readOnly,
    );
  if (nativeTool && nativeConnection) {
    const callId = "qa-native-" + nonce;
    const nativeReceipt = path.join(
      selected === root ? path.dirname(root) : selected,
      "mcp-connections",
      "call-" +
        createHash("sha256")
          .update(JSON.stringify({ id: nativeConnection.id, call: callId }))
          .digest("hex") +
        ".json",
    );
    receipts.push(nativeReceipt);
    const result = await nativeTool.call(
      { limit: 1 },
      { callId, signal: AbortSignal.timeout(24000) },
    );
    if (result.isError || !Array.isArray(result.structuredContent?.items))
      throw Error("Integrated selected tool failed");
    report.checks.integratedModelToolViaSameBroker = true;
  } else report.checks.integratedModelToolViaSameBroker = "not_selected";

  report.checks.integratedServices = integrated.map((r) => ({
    service: r.managedService,
    tools: r.tools,
    allowedTools: r.allowedTools,
  }));
  const stats = await (await fetch(base + "/stats")).json();
  if (stats.writes !== 0 || stats.reads !== 1 || stats.exchanges !== 1)
    throw Error("Unexpected fixture calls");
  report.checks.protocol = stats;
  report.passed = true;
} finally {
  for (const item of (await get("/ui/mcp/connections")).items.filter(own)) {
    const current = await get("/ui/mcp/connections/" + item.id);
    const response = await fetch(origin + "/ui/mcp/connections/" + item.id, {
      method: "DELETE",
      headers,
      body: JSON.stringify({ expectedVersion: current.version }),
      redirect: "error",
    });
    if (!response.ok) throw Error("Fixture cleanup failed");
  }
  for (const receipt of receipts)
    await unlink(receipt).catch((e) => {
      if (e.code !== "ENOENT") throw e;
    });
  report.checks.fixtureConnectionsRemoved = !(
    await get("/ui/mcp/connections")
  ).items.some(own);
  await writeFile(
    "output/playwright/mcp-connections/live-runtime.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
