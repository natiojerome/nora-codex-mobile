import { LocalEngineSetup } from "../dist/server/modules/engine-setup/client.js";
import { readFile, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
if (process.getuid?.() !== 0) throw Error("Root required");
const profile = JSON.parse(
  await readFile("/etc/nora/engine/runtime.json", "utf8"),
);
if (profile.provider !== "chatgpt")
  throw Error(
    "This qualification only uses the connected ChatGPT subscription; no paid API call",
  );
const token = (await readFile("/etc/nora/web-api-token", "utf8")).trim();
async function call(path, method = "GET", body, key) {
  const r = await fetch("http://127.0.0.1:8787/v1" + path, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error("Qualification API rejected " + r.status);
  return r.json();
}
const catalog = await new LocalEngineSetup().models("chatgpt");
const selected = catalog.find((m) => m.id !== profile.model);
if (!selected) throw Error("Alternative native model required");
const snapshot = {
  provider: "chatgpt",
  model: selected.id,
  effort: selected.efforts.includes("low") ? "low" : selected.defaultEffort,
};
const started = Date.now();
const mission = await call(
  "/missions",
  "POST",
  {
    workspace: "demo",
    engine: snapshot,
    prompt:
      "Qualification technique Nora, test synthétique. Réponds uniquement NORA_CODEX_OK. N’utilise aucun outil et ne modifie aucun fichier.",
    policy: "read-only",
    maxAttempts: 1,
  },
  randomUUID(),
);
let current = mission;
while (
  ["queued", "running"].includes(current.status) &&
  Date.now() - started < 120000
) {
  await new Promise((r) => setTimeout(r, 1000));
  current = await call("/missions/" + mission.id);
}
if (["queued", "running"].includes(current.status))
  await call("/missions/" + mission.id + "/cancel", "POST", {});
const events = await call("/missions/" + mission.id + "/events");
const list = events.items ?? events;
const configuration = Array.isArray(list)
  ? list.find((e) => e.kind === "engine.configuration")?.data
  : null;
const report = {
  at: new Date().toISOString(),
  passed:
    current.status === "succeeded" &&
    current.result?.trim() === "NORA_CODEX_OK" &&
    current.engine?.model === snapshot.model &&
    configuration?.model === snapshot.model,
  realProvider: true,
  syntheticPrompt: true,
  provider: profile.provider,
  model: snapshot.model,
  installationModel: profile.model,
  defaultPreserved:
    JSON.parse(await readFile("/etc/nora/engine/runtime.json", "utf8"))
      .model === profile.model,
  effort: snapshot.effort,
  missionId: mission.id,
  status: current.status,
  errorCode: current.errorCode ?? null,
  configuration: configuration ?? null,
  elapsedMs: Date.now() - started,
  maxAttempts: 1,
};
await writeFile(
  "qualification/native/selected-engine.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report));
if (!report.passed) process.exitCode = 1;
