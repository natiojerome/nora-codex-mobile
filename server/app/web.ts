import { LocalProjectWorkspaceClient } from "../modules/engine-setup/workspaces-client.js";
import { LocalSkills } from "../modules/engine-setup/skills-client.js";
import { LocalNativeVoice } from "../modules/engine-setup/voice-client.js";
import { LocalMcpPolicy } from "../modules/remote-data/policy.js";
import { McpData } from "../modules/remote-data/client.js";
import path from "node:path";
import { LocalEngineSetup } from "../modules/engine-setup/client.js";
import { DeviceAccount } from "../modules/accounts/device-account.js";
import { readPrivate } from "./config.js";
import { BrowserAuth } from "../interfaces/http/browser-auth.js";
import { buildBrowser } from "../interfaces/http/browser.js";
async function main() {
  const origin = process.env.NORA_WEB_ORIGIN;
  if (!origin || !origin.startsWith("https://"))
    throw Error("HTTPS origin required");
  const folder = process.env.NORA_WEB_STATE ?? "/var/lib/nora/web";
  const auth = new BrowserAuth(folder);
  const accounts = new DeviceAccount(path.join(folder, "account"));
  await accounts.init();
  await auth.init();
  const app = buildBrowser({
    origin,
    auth,
    accounts,
    nativeVoice: new LocalNativeVoice(),
    mcpPolicy: new LocalMcpPolicy(path.join(folder, "mcp-policy.json")),
    remoteData: new McpData((name) => accounts.credential(name)),
    connectHistory: (password, replace) =>
      accounts.connectHistory(password, replace),
    engineSetup: new LocalEngineSetup(),
    skills: new LocalSkills(),
    skillPackages: new LocalSkills(),
    projectWorkspaces: new LocalProjectWorkspaceClient(),
    apiToken: await readPrivate(
      process.env.NORA_WEB_TOKEN_FILE ?? "/etc/nora/web-api-token",
    ),
    apiOrigin: "http://127.0.0.1:8787",
  });
  await app.listen({ host: "127.0.0.1", port: 8788 });
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => {
      void app.close();
    });
}
main().catch(() => {
  console.error('{"event":"web_startup_failed"}');
  process.exitCode = 1;
});
