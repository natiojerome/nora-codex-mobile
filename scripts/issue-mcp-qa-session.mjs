import { readFile } from "node:fs/promises";
if (process.env.NORA_OPERATOR_QA !== "mcp-fixture" || process.getuid?.() === 0)
  throw Error("Service-owner fixture QA required");
const { BrowserAuth } = await import(process.env.NORA_QA_AUTH_MODULE);
const account = JSON.parse(
  await readFile("/var/lib/nora/web/account/installation.json", "utf8"),
);
if (!account.account?.id) throw Error("Owner required");
const auth = new BrowserAuth("/var/lib/nora/web", 10 * 60000);
await auth.init();
process.stdout.write(
  JSON.stringify({ token: await auth.issue(account.account.id) }),
);
