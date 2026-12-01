import { LocalProjectWorkspaceClient } from "../modules/engine-setup/workspaces-client.js";
import { LocalSkills } from "../modules/engine-setup/skills-client.js";
import { LocalNativeVoice } from "../modules/engine-setup/voice-client.js";
import { LocalMcpPolicy } from "../modules/remote-data/policy.js";
import { McpData } from "../modules/remote-data/client.js";
import path from "node:path";
import { LocalEngineSetup } from "../modules/engine-setup/client.js";
import { LocalAccountProfiles } from "../modules/accounts/profiles.js";
import { readPrivate } from "./config.js";
import { BrowserAuth } from "../interfaces/http/browser-auth.js";
import { buildBrowser } from "../interfaces/http/browser.js";
async function main() {
  const origin = process.env.NORA_WEB_ORIGIN;
  if (!origin || !origin.startsWith("https://"))
    throw Error("HTTPS origin required");
  const folder = process.env.NORA_WEB_STATE ?? "/var/lib/nora/web";
  const auth = new BrowserAuth(folder);
  const accounts = new LocalAccountProfiles(path.join(folder, "account"));
  await accounts.init();
  await auth.init();
  const token = await readPrivate(
    process.env.NORA_WEB_TOKEN_FILE ?? "/etc/nora/web-api-token",
  );
  const legacy = accounts.legacyAccount();
  if (legacy) {
    const response = await fetch("http://127.0.0.1:8787/v1/profiles/legacy", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ accountId: legacy }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw Error("Profile initialization failed");
  }
  const originResponse = await fetch(
    "http://127.0.0.1:8787/v1/profiles/cache-origin",
    {
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!originResponse.ok) throw Error("Profile migration metadata unavailable");
  const legacyOrigin = (await originResponse.json()) as {
    accountId: string | null;
  };
  const policies = new Map<string, LocalMcpPolicy>();
  const policy = () => {
    const folder = accounts.policyFolder();
    let p = policies.get(folder);
    if (!p) {
      p = new LocalMcpPolicy(path.join(folder, "mcp-policy.json"));
      policies.set(folder, p);
    }
    return p;
  };
  const currentProfile = () => accounts.state().account?.id;
  const app = buildBrowser({
    origin,
    auth,
    accounts,
    profiles: accounts,
    ...(legacyOrigin.accountId
      ? { legacyBrowserOwnerId: legacyOrigin.accountId }
      : {}),
    nativeVoice: new LocalNativeVoice(undefined, currentProfile),
    mcpPolicy: {
      status: () => policy().status(),
      save: (...args) => policy().save(...args),
    },
    remoteData: new McpData((name) => accounts.credential(name)),
    connectHistory: (password, replace) =>
      accounts.connectHistory(password, replace),
    engineSetup: new LocalEngineSetup(undefined, currentProfile),
    skills: new LocalSkills(undefined, currentProfile),
    skillPackages: new LocalSkills(undefined, currentProfile),
    projectWorkspaces: new LocalProjectWorkspaceClient(
      undefined,
      currentProfile,
    ),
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
