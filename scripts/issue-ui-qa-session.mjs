import { readFile } from "node:fs/promises";
const authModule =
  process.env.NORA_QA_AUTH_MODULE ??
  new URL("../dist/server/interfaces/http/browser-auth.js", import.meta.url)
    .href;
const { BrowserAuth } = await import(authModule);
const { DeviceAccount } = await import(
  new URL("../../modules/accounts/device-account.js", authModule).href
);
if (process.env.NORA_OPERATOR_QA !== "read-only" || process.getuid?.() === 0)
  throw Error(
    "Service-owner execution and explicit read-only QA mode required",
  );
const account = JSON.parse(
  await readFile(
    (await DeviceAccount.activeFolder("/var/lib/nora/web/account")) +
      "/installation.json",
    "utf8",
  ),
);
if (!account.account?.id) throw Error("Owner account required");
const auth = new BrowserAuth("/var/lib/nora/web", 10 * 60000);
await auth.init();
const token = await auth.issue(account.account.id);
process.stdout.write(JSON.stringify({ token }));
