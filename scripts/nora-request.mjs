// Small local API client: the bearer token never appears in shell arguments.
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const [method = "GET", pathname = "/v1/missions", bodyFile] =
  process.argv.slice(2);
const origin = process.env.NORA_API_URL ?? "http://127.0.0.1:8787";
const token = (
  await readFile(
    process.env.NORA_API_TOKEN_FILE ?? "state/secrets/api-token",
    "utf8",
  )
).trim();
let payload;
if (bodyFile === "-") {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  payload = Buffer.concat(chunks).toString("utf8");
} else if (bodyFile) payload = await readFile(bodyFile, "utf8");
const operationKey = process.env.NORA_IDEMPOTENCY_KEY ?? randomUUID();
if (method === "POST")
  process.stderr.write("Idempotency-Key: " + operationKey + "\n");
const response = await fetch(new URL(pathname, origin), {
  method,
  headers: {
    Authorization: "Bearer " + token,
    ...(payload === undefined ? {} : { "Content-Type": "application/json" }),
    "Idempotency-Key": operationKey,
  },
  ...(payload === undefined ? {} : { body: payload }),
});
process.stdout.write(JSON.stringify(await response.json(), null, 2) + "\n");
if (!response.ok) process.exitCode = 1;
