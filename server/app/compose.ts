import { PostgresConversationLifecycle } from "../modules/storage/postgres/conversation-lifecycle.js";
import { createHash } from "node:crypto";
import { PostgresConversationSync } from "../modules/storage/postgres/conversation-sync.js";
import { AutomaticConversationSync } from "../application/automatic-conversation-sync.js";
import { PostgresSharedConversations } from "../modules/storage/postgres/shared-conversations.js";
import { SharedPublication } from "../application/shared-publication.js";
import type {
  DataService,
  ServiceCredential,
} from "../contracts/remote-data.js";
import { FilePersonas } from "../modules/personas/files.js";
import { Personas } from "../application/personas.js";
import { resolvePersona } from "../core/personas.js";
import { DeviceAccount } from "../modules/accounts/device-account.js";
import { McpData } from "../modules/remote-data/client.js";
import { LocalMcpPolicy } from "../modules/remote-data/policy.js";
import { memoryReadTools } from "../modules/remote-data/memory-tools.js";
import { projectReadTools } from "../modules/remote-data/tools.js";
import path from "node:path";
import { Pool } from "pg";
import { Missions } from "../application/missions.js";
import { Worker } from "../application/worker.js";
import { LocalWorkspaces } from "../modules/storage/workspaces.js";
import { createStore } from "../modules/storage/postgres/store.js";
import {
  CodexEngine,
  codexCapabilities,
} from "../modules/engines/codex/engine.js";
import { engineOptions, type Config } from "./config.js";
export function composeData(config: Config) {
  const pool = new Pool({
    connectionString: config.NORA_DATABASE_URL,
    max: config.NORA_DB_POOL_SIZE,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    application_name: "nora-harness",
  });
  pool.on("error", () => console.error('{"event":"database_pool_error"}'));
  const personaFiles = new FilePersonas(
    config.NORA_PERSONAS_ROOT,
    config.NORA_INSTRUCTIONS_FILE,
  );
  const store = createStore(pool, config.NORA_RETRY_DELAY_MS, async (context) =>
      resolvePersona(
        await personaFiles.base(),
        await personaFiles.read(context),
      ),
    ),
    workspaces = new LocalWorkspaces(config.NORA_WORKSPACES_ROOT);
  const missions = new Missions(
    store,
    workspaces,
    {
      maxAttempts: config.NORA_MAX_ATTEMPTS,
      allowWorkspaceWrite: config.NORA_ALLOW_WORKSPACE_WRITE === "true",
    },
    codexCapabilities,
  );
  return {
    pool,
    store,
    workspaces,
    missions,
    personas: new Personas(personaFiles, store),
    shared: new PostgresSharedConversations(pool),
    synchronization: new PostgresConversationSync(pool),
    lifecycle: new PostgresConversationLifecycle(pool),
  };
}
export async function composeWorker(config: Config) {
  if (process.getuid?.() === 0 && config.NORA_CODEX_UID === undefined)
    throw new Error(
      "Root worker requires a non-root NORA_CODEX_UID/GID for the engine",
    );
  if (
    (config.NORA_CODEX_UID === undefined) !==
    (config.NORA_CODEX_GID === undefined)
  )
    throw new Error("Configure both engine UID and GID");
  const data = composeData(config),
    engine = new CodexEngine(async (mission) => {
      const options = {
        ...(await engineOptions(
          config,
          mission.engine,
          mission.persona?.instructions,
        )),
        recoverHistory: async () => {
          const page = await data.store.list(undefined, 100, mission.sessionId);
          const previous = page.items
            .filter(
              (m) =>
                m.id !== mission.id &&
                m.status === "succeeded" &&
                m.result !== null &&
                m.createdAt <= mission.createdAt,
            )
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          const exchanges: { user: string; assistant: string }[] = [];
          let characters = 0;
          for (const m of [...previous].reverse()) {
            const size = m.prompt.length + (m.result?.length ?? 0);
            if (exchanges.length >= 32 || characters + size > 64000) break;
            exchanges.unshift({ user: m.prompt, assistant: m.result! });
            characters += size;
          }
          return {
            exchanges,
            truncated: !!page.nextAfter || exchanges.length < previous.length,
          };
        },
      };
      const folder = process.env.NORA_WEB_STATE ?? "/var/lib/nora/web";
      const policy = await new LocalMcpPolicy(
        path.join(folder, "mcp-policy.json"),
      ).status();
      const credentials = new Map<DataService, ServiceCredential>();
      for (const [name, enabled] of [
        ["projects", policy.projectTools],
        ["memory", policy.memoryTools],
      ] as const) {
        if (enabled) {
          const credential = await DeviceAccount.service(
            path.join(folder, "account"),
            name,
          );
          if (credential) credentials.set(name, credential);
        }
      }
      const remoteData = new McpData(
        (service) => credentials.get(service) ?? null,
      );
      const tools = [
        ...(credentials.has("projects") ? projectReadTools(remoteData) : []),
        ...(credentials.has("memory") ? memoryReadTools(remoteData) : []),
      ];
      return { ...options, tools };
    });
  const worker = new Worker(data.store, engine, data.workspaces, {
    capacity: config.NORA_CAPACITY,
    leaseSeconds: config.NORA_LEASE_SECONDS,
    heartbeatMs: config.NORA_HEARTBEAT_MS,
    missionTimeoutMs: config.NORA_MISSION_TIMEOUT_MS,
  });
  const publication = new SharedPublication(data.shared, async (accountId) => {
    const binding = await DeviceAccount.binding(
      path.join(process.env.NORA_WEB_STATE ?? "/var/lib/nora/web", "account"),
      "conversations",
    );
    if (!binding || binding.accountId !== accountId) return null;
    return new McpData((service) =>
      service === "conversations" ? binding.credential : null,
    );
  });
  const sync = new AutomaticConversationSync(data.synchronization, async () => {
    const binding = await DeviceAccount.binding(
      path.join(process.env.NORA_WEB_STATE ?? "/var/lib/nora/web", "account"),
      "conversations",
    );
    return binding
      ? {
          accountId: binding.accountId,
          revision: createHash("sha256")
            .update(binding.credential.token)
            .digest("hex"),
        }
      : null;
  });
  return { ...data, worker, publication, sync };
}
