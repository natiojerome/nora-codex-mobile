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
  syntheticOnly: true,
  modelCalls: 0,
  checks: {},
};
let receipt;
try {
  const { McpRuntimeClient } =
    await import("file:///opt/nora/worker-current/dist/server/modules/mcp-connections/runtime-client.js");
  const operatorToken = (
    await readFile("/etc/nora/web-api-token", "utf8")
  ).trim();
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
  receipt = path.join(
    selected === root ? path.dirname(root) : selected,
    "mcp-connections",
    "call-" +
      createHash("sha256")
        .update(JSON.stringify({ id: connection.id, call: callId }))
        .digest("hex") +
      ".json",
  );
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
  if (receipt)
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
