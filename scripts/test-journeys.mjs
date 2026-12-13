import { spawnSync } from "node:child_process";
import { chromium } from "@playwright/test";
import { existsSync } from "node:fs";
const full = chromium.executablePath();
console.log(
  "Playwright Chromium",
  full,
  existsSync(full) ? "complet" : "allégé",
);
const suites = process.argv.slice(2);
let failed = 0;
for (const name of suites.length
  ? suites
  : [
      "project-workspaces",
      "notifications",
      "durable-work",
      "conversation-recovery",
      "attachments",
      "delegation",
      "automations",
      "mcp-connections",
      "settings-tabs",
      "private-values",
      "wallets",
      "chat-faithful",
    ]) {
  if (!/^[a-z-]+$/.test(name) || name.includes("live"))
    throw Error("Scénario de test local attendu");
  const r = spawnSync(process.execPath, ["tests/e2e/" + name + ".mjs"], {
    timeout: 180000,
    env: { ...process.env, NORA_REVIEW_SCENARIOS: "1" },
    stdio: "inherit",
  });
  if (r.status !== 0) {
    failed++;
    console.error(name, r.error?.message ?? "échec", r.signal ?? r.status);
  } else console.log(name, "OK");
}
if (failed) process.exitCode = 1;
