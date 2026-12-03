import { DeviceAccount } from "../dist/server/modules/accounts/device-account.js";
import { McpData } from "../dist/server/modules/mcp-connections/data/client.js";
import { projectReadTools } from "../dist/server/modules/mcp-connections/data/tools.js";
// Explicit, bounded native qualification. Uses the installation ChatGPT subscription only.
import { mkdir, writeFile } from "node:fs/promises";
import { randomInt, randomUUID } from "node:crypto";
import { loadConfig, engineOptions } from "../dist/server/app/config.js";
import { CodexEngine } from "../dist/server/modules/engines/codex/engine.js";
import { LocalEngineSetup } from "../dist/server/modules/engine-setup/client.js";
if (!process.argv.includes("--live"))
  throw Error("Pass --live for bounded ChatGPT subscription calls");
const config = loadConfig();
const setup = new LocalEngineSetup();
const status = await setup.status();
if (
  status.profile?.provider !== "chatgpt" ||
  !status.providers.find((p) => p.id === "chatgpt")?.connected
)
  throw Error("Connected ChatGPT subscription required; no API fallback");
const models = await setup.models("chatgpt");
const first = models.find((m) => m.id === status.profile.model);
const second = models.find((m) => m.id !== first?.id);
if (!first || !second) throw Error("Two native models required");
const answer = String(randomInt(100000, 999999));
let calls = 0,
  checkpoint = null;
const observed = [];
let selected = first.id;
let selectedProvider = "chatgpt";
let selectedEffort = first.efforts.includes("low")
  ? "low"
  : first.defaultEffort;
const engine = new CodexEngine(async (mission) => ({
  ...(await engineOptions(config, mission.engine)),
  tools: [
    {
      name: "nora_qualification_read",
      description:
        "Lire un code de qualification synthétique, sans données personnelles ni effet externe.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      call: async () => {
        calls++;
        return { code: answer };
      },
    },
  ],
}));
const run = async (prompt) =>
  engine.execute({
    mission: {
      id: randomUUID(),
      workspace: "demo",
      sessionId: randomUUID(),
      prompt,
      policy: "read-only",
      maxAttempts: 1,
      engine: {
        provider: selectedProvider,
        model: selected,
        effort: selectedEffort ?? null,
      },
    },
    directory: "/srv/nora/projects/demo",
    checkpoint,
    signal: AbortSignal.timeout(120000),
    onCheckpoint: async (value) => {
      checkpoint = value;
    },
    onEvent: async (kind, data) => {
      if (
        kind === "engine.configuration" ||
        kind === "engine.usage" ||
        kind === "engine.toolCompleted"
      )
        observed.push({ kind, data });
    },
  });
const response = await run(
  "Appelle l’outil nora_qualification_read puis réponds uniquement avec le code obtenu. Aucun autre outil.",
);
if (!response.includes(answer) || calls !== 1)
  throw Error("Native dynamic read tool not proven");
const thread = checkpoint.threadId;
selected = second.id;
selectedEffort = second.efforts.includes("low") ? "low" : second.defaultEffort;
const remembered = await run(
  "Quel était le code de qualification dans le message précédent ? Réponds uniquement avec ce code. Ne rappelle aucun outil.",
);
if (
  !remembered.includes(answer) ||
  checkpoint.threadId !== thread ||
  checkpoint.model !== second.id
)
  throw Error("Model change and native conversation history not proven");
let crossProvider = false;
if (status.providers.find((p) => p.id === "openrouter")?.connected) {
  const router = await setup.models("openrouter");
  const free = router.find(
    (m) =>
      m.id === "nvidia/nemotron-3-ultra-550b-a55b:free" &&
      m.tools === true &&
      m.isFree === true,
  );
  if (free) {
    selectedProvider = "openrouter";
    selected = free.id;
    selectedEffort = free.defaultEffort;
    const forked = await run(
      "Redonne le code de qualification indiqué plus haut dans cette conversation. Réponds uniquement avec ce code. Ne rappelle aucun outil.",
    );
    if (!forked.includes(answer) || checkpoint.threadId === thread)
      throw Error("Cross-provider native history fork not proven");
    crossProvider = true;
  }
}
let realMcpTool = false;
const credential = await DeviceAccount.service(
  "/var/lib/nora/web/account",
  "projects",
);
if (credential) {
  const data = new McpData((service) =>
    service === "projects" ? credential : null,
  );
  const connected = new CodexEngine(async () => ({
    ...(await engineOptions(config, {
      provider: "chatgpt",
      model: first.id,
      effort: first.efforts.includes("low") ? "low" : first.defaultEffort,
    })),
    tools: projectReadTools(data),
  }));
  const result = await connected.execute({
    mission: {
      id: randomUUID(),
      sessionId: randomUUID(),
      workspace: "demo",
      prompt: `Appelle nora_projects_search avec query "nora-qualification-${randomUUID()}" et limit 1, puis réponds uniquement OK. Aucun autre outil.`,
      policy: "read-only",
      maxAttempts: 1,
    },
    directory: "/srv/nora/projects/demo",
    checkpoint: null,
    signal: AbortSignal.timeout(90000),
    onCheckpoint: async () => {},
    onEvent: async (kind, data) => {
      if (
        kind === "engine.toolCompleted" &&
        data.name === "nora_projects_search"
      )
        realMcpTool = true;
    },
  });
  if (!realMcpTool || result.trim() !== "OK")
    throw Error("Real native MCP project read not proven");
}
const report = {
  at: new Date().toISOString(),
  passed: true,
  provider: "chatgpt",
  paidApiCalls: 0,
  turns: (crossProvider ? 3 : 2) + (realMcpTool ? 1 : 0),
  realMcpProjectRead: realMcpTool,
  crossProviderFreeOnly: crossProvider,
  models: [first.id, second.id],
  dynamicToolCalls: calls,
  rememberedAcrossModelChange: true,
  permissionProfile: checkpoint.permissionProfile,
  observed,
};
await mkdir("qualification/native", { recursive: true });
await writeFile(
  "qualification/native/conversation-engine.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report));
