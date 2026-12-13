import { spawn } from "node:child_process";
const suites = [
  "web-build-versions.test",
  "mcp-connections",
  "unified-mcp",
  "local-caddy",
  "capabilities",
  "conversation-recovery",
  "controls-integration",
  "profile-startup",
  "navigation-races",
  "notifications",
  "webhooks",
  "event-rules",
  "automations",
  "onboarding",
  "onboarding-identity",
  "engine-setup",
  "remote-data",
  "memory",
  "wallets",
  "shared-publication",
  "continuity",
  "conversations",
  "rich-chat",
  "attachments",
  "chat-copy",
  "chat-media",
  "chat-previews",
  "chat-faithful",
  "pdf-reader",
  "voice-capture",
  "onde",
  "desktop-routing",
  "list-refresh",
  "settings-tabs",
  "library",
  "skills",
  "personas",
  "skill-packages",
  "project-workspaces",
  "conversation-trash",
  "connections-profiles",
  "full-profile-isolation",
  "conversation-import",
  "dev-team",
  "team-catalog",
  "delegation",
  "continuation",
  "durable-work",
];
for (const suite of suites) {
  const child = spawn(process.execPath, [`tests/e2e/${suite}.mjs`], {
    stdio: "inherit",
    env: process.env,
  });
  const code = await new Promise((resolve) => {
    child.once("error", () => resolve(1));
    child.once("exit", (code) => resolve(code ?? 1));
  });
  if (code) {
    process.exitCode = Number(code);
    break;
  }
}
