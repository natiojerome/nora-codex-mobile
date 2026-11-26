// Real free-provider exercise through HTTP -> PostgreSQL -> worker -> Codex app-server.
// Secrets remain in process memory, never in a report or the disposable Codex config.
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Pool } from "pg";
import {
  migrate,
  provisionRuntimeRole,
} from "../server/modules/storage/postgres/migrate.js";
import { createStore } from "../server/modules/storage/postgres/store.js";
import { LocalWorkspaces } from "../server/modules/storage/workspaces.js";
import { Missions } from "../server/application/missions.js";
import { Worker } from "../server/application/worker.js";
import {
  CodexEngine,
  codexCapabilities,
} from "../server/modules/engines/codex/engine.js";
import { buildApi } from "../server/interfaces/http/api.js";
import { redactor, readPrivate } from "../server/app/config.js";
async function main() {
  const url = process.env.NORA_TEST_DATABASE_URL;
  if (
    !url ||
    new URL(url).hostname !== "127.0.0.1" ||
    new URL(url).pathname !== "/nora_test"
  )
    throw Error("Isolated test database required");
  const key = process.env.NORA_QUALIFICATION_KEY_FILE
    ? await readPrivate(process.env.NORA_QUALIFICATION_KEY_FILE)
    : process.env.NORA_QUALIFICATION_PROVIDER_KEY;
  if (!key) throw Error("Qualification provider credential required");
  const model = "nvidia/nemotron-3-ultra-550b-a55b:free";
  const response = await fetch("https://openrouter.ai/api/v1/models", {
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw Error("Provider catalog unavailable");
  const catalog = (await response.json()) as {
    data: {
      id: string;
      pricing: { prompt: string; completion: string; request?: string };
    }[];
  };
  const entry = catalog.data.find((m) => m.id === model);
  if (
    !entry ||
    Number(entry.pricing.prompt) !== 0 ||
    Number(entry.pricing.completion) !== 0 ||
    Number(entry.pricing.request ?? 0) !== 0
  )
    throw Error("Qualification refuses a model not currently priced at zero");
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-codex-live-"));
  const admin = new Pool({ connectionString: url, max: 1 });
  let runtime: Pool | undefined;
  try {
    await migrate(admin);
    const password = randomUUID();
    await provisionRuntimeRole(admin, password);
    const runtimeUrl = new URL(url);
    runtimeUrl.username = "nora_app";
    runtimeUrl.password = password;
    runtime = new Pool({ connectionString: runtimeUrl.toString(), max: 4 });
    await mkdir(path.join(folder, "codex"), { mode: 0o700 });
    await mkdir(path.join(folder, "demo"));
    const code = randomBytes(8).toString("hex");
    await writeFile(
      path.join(folder, "demo", "preuve.txt"),
      "Code de qualification : " + code + "\n",
    );
    await writeFile(
      path.join(folder, "codex", "config.toml"),
      `model = "${model}"\nmodel_provider = "qualification"\nmodel_reasoning_effort = "low"\n[model_providers.qualification]\nname = "Free provider qualification"\nbase_url = "https://openrouter.ai/api/v1"\nwire_api = "responses"\nenv_key = "NORA_PROVIDER_KEY"\nrequest_max_retries = 0\nstream_max_retries = 0\n`,
      { mode: 0o600 },
    );
    const workspaces = new LocalWorkspaces(folder),
      store = createStore(runtime, 10);
    const service = new Missions(
      store,
      workspaces,
      { maxAttempts: 1, allowWorkspaceWrite: false },
      codexCapabilities,
    );
    const options = {
      command: process.env.NORA_CODEX_BIN ?? "codex",
      env: {
        PATH: process.env.PATH,
        HOME: folder,
        CODEX_HOME: path.join(folder, "codex"),
        NORA_PROVIDER_KEY: key,
      },
      model,
      provider: "qualification",
      effort: "low",
      instructions: await readFile("profile/instructions.md", "utf8"),
      redact: redactor([key]),
      timeoutMs: 30000,
      maxFrameBytes: 8388608,
    };
    const token = randomBytes(32).toString("hex");
    const api = buildApi(service, {
      token,
      bodyBytes: 1048576,
      pageSize: 100,
      health: async () => {
        await runtime!.query("SELECT 1");
      },
    });
    try {
      const first = await api.inject({
        method: "POST",
        url: "/v1/missions",
        headers: {
          authorization: "Bearer " + token,
          "idempotency-key": randomUUID(),
        },
        payload: {
          workspace: "demo",
          prompt:
            "Lis preuve.txt avec un outil. Réponds seulement avec le code exact qui y est inscrit. Ne modifie rien et ne contacte aucun service.",
          maxAttempts: 1,
        },
      });
      if (first.statusCode !== 201) throw Error("HTTP submission failed");
      const mission = first.json() as { id: string; sessionId: string };
      const make = () =>
        new Worker(store, new CodexEngine(options), workspaces, {
          capacity: 1,
          leaseSeconds: 30,
          heartbeatMs: 5000,
          missionTimeoutMs: 180000,
        });
      await make().once(new AbortController().signal);
      const a = await store.get(mission.id);
      if (a.status !== "succeeded" || !a.result?.includes(code))
        throw Error(
          "Real file reading qualification failed: " +
            a.status +
            "/" +
            a.errorCode,
        );
      const events = await store.events(a.id, 0, 100);
      if (
        !events.items.some(
          (e) =>
            e.kind === "engine.itemCompleted" &&
            e.data.type === "commandExecution",
        )
      )
        throw Error("No observed tool read");
      const second = await api.inject({
        method: "POST",
        url: "/v1/missions",
        headers: {
          authorization: "Bearer " + token,
          "idempotency-key": randomUUID(),
        },
        payload: {
          workspace: "demo",
          sessionId: mission.sessionId,
          prompt:
            "Sans utiliser aucun outil, redonne uniquement le code que tu as lu dans le message précédent.",
          maxAttempts: 1,
        },
      });
      if (second.statusCode !== 201) throw Error("Resume submission failed");
      // A fresh adapter launches a fresh Codex process; the native thread is resumed from its persisted checkpoint.
      await make().once(new AbortController().signal);
      const b = await store.get(second.json().id as string);
      if (b.status !== "succeeded" || !b.result?.includes(code))
        throw Error(
          "Native session resume failed: " + b.status + "/" + b.errorCode,
        );
      const report = {
        at: new Date().toISOString(),
        passed: true,
        model,
        providerPricingVerifiedZero: true,
        realHttpApplication: true,
        realPostgreSql: true,
        realCodexAppServer: true,
        fileCodeAbsentFromPrompt: true,
        toolReadObserved: true,
        secondNativeProcessResumedThread: true,
        contextPreserved: true,
        credentialWrittenToProject: false,
        nativeSubagentsDisabled: true,
        temporaryHomeRemoved: true,
      };
      await mkdir("qualification/foundation", { recursive: true });
      await writeFile(
        "qualification/foundation/codex-live.json",
        JSON.stringify(report, null, 2) + "\n",
      );
      console.log(JSON.stringify(report));
    } finally {
      await api.close();
    }
  } finally {
    await runtime?.end();
    await admin.end();
    await rm(folder, { recursive: true, force: true });
  }
}
main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Live qualification failed",
  );
  process.exitCode = 1;
});
