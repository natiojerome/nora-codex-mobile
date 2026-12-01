import { readFile } from "node:fs/promises";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { createServer } from "./index.js";
async function main() {
  const owner = z.uuid().parse(process.env.NORA_AUTOMATIONS_PROFILE);
  const url = new URL(
    process.env.NORA_AUTOMATIONS_API ?? "http://127.0.0.1:8787",
  );
  if (
    url.protocol !== "http:" ||
    url.hostname !== "127.0.0.1" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw Error("INVALID");
  const file = process.env.NORA_API_TOKEN_FILE;
  if (!file) throw Error("INVALID");
  const token = (await readFile(file, "utf8")).trim();
  if (token.length < 32) throw Error("INVALID");
  serveStdio(() =>
    createServer(async (method, path, body, key) => {
      const response = await fetch(new URL(path, url), {
        method,
        redirect: "error",
        headers: {
          Authorization: "Bearer " + token,
          "X-Nora-Profile": owner,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          ...(key ? { "Idempotency-Key": key } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(20000),
      });
      const value = (await response.json()) as { error?: { code?: string } };
      if (!response.ok) throw Error(value.error?.code ?? "UNAVAILABLE");
      return value;
    }),
  );
}
main().catch(() => {
  console.error('{"error":{"code":"AUTOMATIONS_CONFIG_REQUIRED"}}');
  process.exitCode = 1;
});
