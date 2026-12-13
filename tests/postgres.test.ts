import { qualifyContext } from "./context-postgres.js";
import { qualifyDurableWork } from "./durable-work-postgres.js";
import { qualifyConversationArchives } from "./conversation-archives-postgres.js";
import { qualifyLibraryAccount } from "./library-postgres.js";
import { WorkspaceFiles } from "../server/application/workspace-files.js";
import { LocalWorkspaceFiles } from "../server/modules/storage/workspace-files.js";
import { qualifyTeamCatalog } from "./team-catalog-postgres.js";
import { qualifyNotifications } from "./notifications-postgres.js";
import { qualifyWebhooks } from "./webhooks-postgres.js";
import { qualifyEvents } from "./events-postgres.js";
import { qualifyAutomations } from "./automations-postgres.js";
import { qualifyRouting } from "./routing-postgres.js";
import { qualifyDelegation } from "./delegation-postgres.js";
import { PostgresConversationImports } from "../server/modules/storage/postgres/conversation-imports.js";
import { composeData } from "../server/app/compose.js";
import { loadConfig } from "../server/app/config.js";
import { PostgresProfilePreferences } from "../server/modules/storage/postgres/profile-preferences.js";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
import { PostgresConversationLifecycle } from "../server/modules/storage/postgres/conversation-lifecycle.js";
import { PostgresConversationSync } from "../server/modules/storage/postgres/conversation-sync.js";
import { reserveVoice } from "../server/modules/storage/postgres/voice-lease.js";
import { PostgresSharedConversations } from "../server/modules/storage/postgres/shared-conversations.js";
import { SharedPublication } from "../server/application/shared-publication.js";
import { DataFailure } from "../server/contracts/remote-data.js";
import { FilePersonas } from "../server/modules/personas/files.js";
import { resolvePersona } from "../server/core/personas.js";
import { readFile, writeFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
  migrate,
  provisionRuntimeRole,
} from "../server/modules/storage/postgres/migrate.js";
import { createStore } from "../server/modules/storage/postgres/store.js";
import { Missions } from "../server/application/missions.js";
import { Worker } from "../server/application/worker.js";
import { LocalWorkspaces } from "../server/modules/storage/workspaces.js";
import { codexCapabilities } from "../server/modules/engines/codex/engine.js";
import { buildApi } from "../server/interfaces/http/api.js";
import type { Engine } from "../server/contracts/ports.js";
const url = process.env.NORA_TEST_DATABASE_URL;
test(
  "Real PostgreSQL and HTTP: durable queue, capacity, fencing, retries and owner auth",
  { skip: !url },
  async (t) => {
    assert(url);
    const dbUrl = new URL(url);
    assert.equal(dbUrl.hostname, "127.0.0.1");
    assert.equal(dbUrl.pathname, "/nora_test");
    const admin = new Pool({ connectionString: url, max: 2 });
    const folder = await mkdtemp(path.join(os.tmpdir(), "nora-pg-test-"));
    const password = randomUUID();
    const runtimeUrl = new URL(url);
    runtimeUrl.username = "nora_app";
    runtimeUrl.password = password;
    const pool = new Pool({ connectionString: runtimeUrl.toString(), max: 6 });
    const workspaces = new LocalWorkspaces(folder);
    const store = createStore(pool, 1);
    const service = new Missions(
      store,
      workspaces,
      { maxAttempts: 3, allowWorkspaceWrite: true },
      codexCapabilities,
    );
    const defaults = {
      workspace: "one",
      prompt: "synthetic",
      policy: "read-only" as const,
      maxAttempts: 1,
    };
    const submit = (
      input: Partial<
        import("../server/contracts/mission.js").MissionInput
      > = {},
    ) => service.submit(randomUUID(), { ...defaults, ...input });
    const reset = async () => {
      await admin.query(
        "TRUNCATE nora_runtime.work_plans,nora_runtime.requests,nora_runtime.events,nora_runtime.attempts,nora_runtime.missions,nora_runtime.sessions RESTART IDENTITY CASCADE",
      );
    };
    try {
      await mkdir(path.join(folder, "one"));
      await mkdir(path.join(folder, "two"));
      await mkdir(path.join(folder, "three"));
      assert.deepEqual(await migrate(admin), [
        "001_runtime.sql",
        "002_conversation_engine.sql",
        "003_durable_conversations.sql",
        "004_project_conversations.sql",
        "005_persona_snapshots.sql",
        "006_shared_publication.sql",
        "007_execution_policy.sql",
        "008_automatic_conversation_sync.sql",
        "009_conversation_trash.sql",
        "010_profiles.sql",
        "011_profile_preferences.sql",
        "012_conversation_imports.sql",
        "013_dev_team.sql",
        "014_team_settings.sql",
        "015_routing_limits.sql",
        "016_automations.sql",
        "017_internal_events.sql",
        "018_webhooks.sql",
        "019_notifications.sql",
        "020_team_catalog.sql",
        "021_work_plans.sql",
        "022_conversation_context.sql",
      ]);
      assert.deepEqual(await migrate(admin), []);
      await provisionRuntimeRole(admin, password);
      await t.test(
        "Portable context: full archives, pagination, CAS, restart and isolation",
        async () => {
          await reset();
          try {
            await qualifyContext(pool, admin);
          } finally {
            await reset();
          }
        },
      );
      await t.test(
        "Durable plans across messages/projects: snapshots, CAS, RLS and restart",
        async () => {
          await reset();
          try {
            await qualifyDurableWork(pool, admin, service);
          } finally {
            await reset();
          }
        },
      );
      await t.test(
        "Library account: agent archive, atomic restore, receipts, RLS and identity CAS",
        async () => {
          await reset();
          try {
            await qualifyLibraryAccount(pool, admin);
          } finally {
            await reset();
          }
        },
      );
      await t.test(
        "Team catalog: CRUD receipts, CAS, RLS and frozen delegation",
        async () => {
          await reset();
          try {
            await qualifyTeamCatalog(pool, admin);
          } finally {
            await reset();
          }
        },
      );
      await t.test(
        "Notifications: atomic emission, opt-in, RLS, leases, preferences and bounded retries",
        async () => {
          await reset();
          try {
            await qualifyNotifications(pool, admin, path.join(folder, "one"));
          } finally {
            await admin.query(
              "TRUNCATE nora_runtime.notification_preferences,nora_runtime.push_subscriptions,nora_runtime.notifications CASCADE",
            );
            await reset();
          }
        },
      );
      await t.test(
        "Webhooks: authenticated raw ingress, deduplication, rotation, RLS, budgets and script queue",
        async () => {
          await reset();
          try {
            await qualifyWebhooks(pool, admin, path.join(folder, "one"));
          } finally {
            await admin.query(
              "TRUNCATE nora_runtime.webhook_sources,nora_runtime.webhook_daily,nora_runtime.event_roots,nora_runtime.event_rules,nora_runtime.automations CASCADE",
            );
            await reset();
          }
        },
      );
      await t.test(
        "Internal events: atomic completion, RLS, idempotency, retries, cycles, depth and causal budget",
        async () => {
          await reset();
          try {
            await qualifyEvents(pool, admin, path.join(folder, "one"));
          } finally {
            await admin.query(
              "TRUNCATE nora_runtime.event_roots,nora_runtime.event_rules,nora_runtime.automations CASCADE",
            );
            await reset();
          }
        },
      );
      await t.test(
        "Automations: calendars, durable outbox, RLS, shared capacity, scripts without LLM and API budget",
        async () => {
          await reset();
          try {
            await qualifyAutomations(pool, admin, path.join(folder, "one"));
          } finally {
            await admin.query("TRUNCATE nora_runtime.automations CASCADE");
            await reset();
          }
        },
      );
      await t.test(
        "Routing budgets: concurrent reservations, RLS, included subscription and provider cooldown",
        async () => {
          await reset();
          try {
            await qualifyRouting(pool, admin);
          } finally {
            await reset();
          }
        },
      );
      await t.test(
        "Development team: durable delegation, capacity1, isolation, snapshots and cancellation",
        async () => {
          await reset();
          try {
            await qualifyDelegation(pool, admin);
          } finally {
            await reset();
          }
        },
      );
      await t.test(
        "Imported conversations: atomic same-source retry, RLS, visibility, no seed publication and lifecycle",
        async () => {
          await reset();
          const scope = new RequestProfile(),
            scoped = profilePool(pool, scope),
            imports = new PostgresConversationImports(scoped);
          const account = randomUUID(),
            remoteId = randomUUID();
          const history: import("../server/contracts/conversation-import.js").ImportedHistory =
            {
              format: 1,
              remoteId,
              title: "Imported source",
              sourceVersion: 1,
              through: 2,
              importedAt: new Date().toISOString(),
              truncated: false,
              attachments: 0,
              projectRef: null,
              messages: [
                {
                  id: randomUUID(),
                  sequence: 1,
                  role: "user",
                  state: "completed",
                  content: "Unique remembered code K71",
                  createdAt: new Date().toISOString(),
                  attachments: 0,
                },
                {
                  id: randomUUID(),
                  sequence: 2,
                  role: "assistant",
                  state: "completed",
                  content: "Remembered",
                  createdAt: new Date().toISOString(),
                  attachments: 0,
                },
              ],
            };
          const run = <T>(id: string, work: () => Promise<T>) =>
            new Promise<T>((resolve, reject) =>
              scope.run(id, () => void work().then(resolve, reject)),
            );
          const engine = {
            provider: "chatgpt" as const,
            model: "fixture",
            effort: null,
          };
          const local = createStore(scoped, 1);
          let id = "";
          try {
            const values = await run(account, () =>
              Promise.all(
                Array.from({ length: 4 }, () =>
                  imports.create(
                    account,
                    history,
                    { workspace: "one" },
                    engine,
                  ),
                ),
              ),
            );
            id = values[0]!.sessionId;
            assert(values.every((v) => v.sessionId === id));
            assert.equal(
              (
                await admin.query(
                  "SELECT count(*)::int AS n FROM nora_runtime.sessions",
                )
              ).rows[0].n,
              1,
            );
            await run(account, async () => {
              assert.equal(
                (await local.session(id)).imported?.messages[0]?.content,
                "Unique remembered code K71",
              );
              assert.equal(
                (await local.sessions(undefined, 10)).items.length,
                1,
              );
              assert.equal((await imports.state(id))?.busy, false);
              assert.equal(
                (
                  await new PostgresSharedConversations(scoped).read(
                    id,
                    account,
                  )
                ).draft,
                false,
              );
              assert.equal(
                (await new PostgresConversationSync(scoped).status(account))
                  .conversations,
                1,
              );
            });
            await run(randomUUID(), async () => {
              assert.equal(await imports.read(id), null);
              assert.equal(await imports.lookup(account, remoteId), null);
            });
            const shared = new PostgresSharedConversations(pool);
            assert.equal(await shared.claim(), null);
            assert.equal(
              (
                await admin.query(
                  "SELECT count(*)::int AS n FROM nora_runtime.shared_outbox",
                )
              ).rows[0].n,
              0,
            );
            const mission = await run(account, () =>
              local.submit(randomUUID(), "fixture-fingerprint", {
                workspace: "one",
                sessionId: id,
                prompt: "What is my code?",
                maxAttempts: 1,
                policy: "read-only",
              }),
            );
            assert.equal(
              await shared.claim(),
              null,
              "queued import request must not publish before source check",
            );
            await run(account, async () =>
              assert.equal((await imports.state(id, mission.id))?.busy, false),
            );
            await admin.query(
              "UPDATE nora_runtime.missions SET status='succeeded',result='K71' WHERE id=$1",
              [mission.id],
            );
            await admin.query(
              "UPDATE nora_runtime.shared_conversations SET next_at=now() WHERE session_id=$1",
              [id],
            );
            const claim = await shared.claim();
            assert.equal(claim?.job.method, "conversations_append");
            assert.equal(claim?.job.expectedSequence, 3);
            assert.equal(
              (claim?.job.args.message as { content: string }).content,
              "What is my code?",
            );
            await admin.query(
              "UPDATE nora_runtime.shared_conversations SET lease_until=NULL,lease_token=NULL,next_at=now() WHERE session_id=$1",
              [id],
            );
            const lifecycle = new PostgresConversationLifecycle(scoped);
            await run(account, () => lifecycle.change(id, account, true));
            await run(account, async () =>
              assert.equal(
                (await imports.lookup(account, remoteId))?.deleted,
                true,
              ),
            );
            await run(account, () => lifecycle.change(id, account, false));
            assert.equal(
              (await imports.lookup(account, remoteId))?.sessionId,
              id,
            );
          } finally {
            await reset();
          }
        },
      );
      await t.test(
        "Persona snapshot reuses the submit transaction with a one-connection pool",
        async () => {
          await writeFile(
            path.join(folder, "instructions.md"),
            "Pool isolation fixture",
          );
          const data = composeData(
            loadConfig({
              NORA_DATABASE_URL: runtimeUrl.toString(),
              NORA_DB_POOL_SIZE: "1",
              NORA_WORKSPACES_ROOT: folder,
              NORA_PERSONAS_ROOT: path.join(folder, "personas"),
              NORA_INSTRUCTIONS_FILE: path.join(folder, "instructions.md"),
            }),
          );
          const owner = randomUUID();
          const asProfile = <T>(id: string, work: () => Promise<T>) =>
            new Promise<T>((resolve, reject) =>
              data.profiles.run(id, () => void work().then(resolve, reject)),
            );
          try {
            await asProfile(owner, () =>
              data.preferences.apply(owner, randomUUID(), {
                type: "preferences",
                patch: { assistantName: "Écho", assistantAvatar: "alma" },
              }),
            );
            const saved = await new Promise<
              import("../server/contracts/mission.js").Mission[]
            >((resolve, reject) => {
              data.profiles.run(owner, () => {
                void Promise.all([
                  data.missions.submit(randomUUID(), defaults),
                  data.missions.submit(randomUUID(), defaults),
                ]).then(resolve, reject);
              });
            });
            await writeFile(
              path.join(folder, "one", "chat-artifact.txt"),
              "scoped artifact",
            );
            const artifact = await asProfile(owner, () =>
              new WorkspaceFiles(
                data.store,
                new LocalWorkspaceFiles(data.workspaces),
              ).read(saved[0]!.sessionId, "chat-artifact.txt"),
            );
            assert.equal(artifact.kind, "file");
            await assert.rejects(
              asProfile(randomUUID(), () =>
                new WorkspaceFiles(
                  data.store,
                  new LocalWorkspaceFiles(data.workspaces),
                ).read(saved[0]!.sessionId, "chat-artifact.txt"),
              ),
            );
            assert.equal(saved.length, 2);
            assert(
              saved.every((m) =>
                m.persona?.instructions.includes("Pool isolation fixture"),
              ),
            );
            assert.notEqual(saved[0]!.id, saved[1]!.id);
            assert(
              saved.every((m) =>
                m.persona?.instructions.includes('nom d’usage est "Écho"'),
              ),
            );
            const prior = saved[0]!.persona!.revision;
            await asProfile(owner, () =>
              data.preferences.apply(owner, randomUUID(), {
                type: "preferences",
                patch: { assistantName: "Astra", assistantAvatar: "drone" },
              }),
            );
            const next = await asProfile(owner, () =>
              data.missions.submit(randomUUID(), defaults),
            );
            assert(
              next.persona?.instructions.includes('nom d’usage est "Astra"'),
            );
            assert.notEqual(next.persona?.revision, prior);
            assert(
              saved[0]!.persona!.instructions.includes(
                'nom d’usage est "Écho"',
              ),
            );
            const other = await asProfile(randomUUID(), () =>
              data.missions.submit(randomUUID(), defaults),
            );
            assert(
              !other.persona?.instructions.includes('nom d’usage est "Astra"'),
            );
          } finally {
            await data.pool.end();
            await admin.query(
              "TRUNCATE nora_runtime.profile_ui_operations,nora_runtime.profile_ui_deleted_prompts,nora_runtime.profile_ui",
            );
            await reset();
          }
        },
      );
      await t.test(
        "Browser cache migration claims only the pre-existing original account",
        async () => {
          const db = await admin.connect();
          const owner = randomUUID();
          try {
            assert.equal(
              (
                await db.query(
                  "SELECT count(*)::int AS count FROM nora_runtime.profile_ui_cache_origin",
                )
              ).rows[0].count,
              0,
            );
            await db.query("BEGIN");
            await db.query(
              "DROP TABLE nora_runtime.profile_ui_operations,nora_runtime.profile_ui_deleted_prompts,nora_runtime.profile_ui,nora_runtime.profile_ui_cache_origin",
            );
            await db.query(
              "INSERT INTO nora_runtime.profile_legacy(account_id) VALUES($1)",
              [owner],
            );
            await db.query(
              await readFile(
                new URL(
                  "../server/modules/storage/postgres/migrations/011_profile_preferences.sql",
                  import.meta.url,
                ),
                "utf8",
              ),
            );
            assert.deepEqual(
              (
                await db.query(
                  "SELECT account_id FROM nora_runtime.profile_ui_cache_origin",
                )
              ).rows,
              [{ account_id: owner }],
            );
          } finally {
            await db.query("ROLLBACK");
            db.release();
          }
        },
      );
      await t.test(
        "Conversation archives filter before pagination and isolate profiles, empty drafts and trash",
        () => qualifyConversationArchives(admin, pool, workspaces),
      );
      await t.test(
        "Profile preferences: multi-device persistence, per-prompt CAS, receipt replay, isolated account and legacy import without overwrite",
        async () => {
          const a = randomUUID(),
            b = randomUUID(),
            id = randomUUID(),
            key = randomUUID(),
            scope = new RequestProfile();
          const prefs = new PostgresProfilePreferences(
            profilePool(pool, scope),
          );
          const prompt = {
            id,
            name: "Shared prompt",
            body: "Private A",
            usage: "insert" as const,
            scope: "personal" as const,
            active: false,
            updatedAt: new Date().toISOString(),
          };
          try {
            const first = await prefs.apply(a, key, {
              type: "import",
              data: {
                prompts: [prompt],
                preferences: { name: "A" },
                archived: [],
              },
            });
            assert.equal(first.data.prompts.length, 1);
            assert.equal((await prefs.read(b)).data.prompts.length, 0);
            assert.equal(
              (
                await prefs.apply(a, key, {
                  type: "import",
                  data: {
                    prompts: [prompt],
                    preferences: { name: "A" },
                    archived: [],
                  },
                })
              ).version,
              first.version,
            );
            await assert.rejects(() =>
              prefs.apply(a, key, {
                type: "preferences",
                patch: { name: "Changed payload" },
              }),
            );
            await prefs.apply(a, randomUUID(), {
              type: "import",
              data: {
                prompts: [],
                preferences: { name: "Wrong stale device" },
                archived: [],
              },
            });
            assert.equal((await prefs.read(a)).data.preferences.name, "A");
            const results = await Promise.allSettled(
              ["First", "Second"].map((body) =>
                prefs.apply(a, randomUUID(), {
                  type: "prompt",
                  prompt: { ...prompt, body },
                  expectedRevision: 1,
                }),
              ),
            );
            assert.equal(
              results.filter((r) => r.status === "fulfilled").length,
              1,
            );
            assert.equal(
              results.filter((r) => r.status === "rejected").length,
              1,
            );
            await Promise.all([
              prefs.apply(a, randomUUID(), {
                type: "preferences",
                patch: { name: "New name" },
              }),
              prefs.apply(a, randomUUID(), {
                type: "preferences",
                patch: { scale: "large" },
              }),
            ]);
            assert.deepEqual((await prefs.read(a)).data.preferences, {
              name: "New name",
              scale: "large",
            });
            await prefs.apply(a, randomUUID(), {
              type: "remove-prompt",
              id,
              expectedRevision: 2,
            });
            const importedId = randomUUID();
            await prefs.apply(a, randomUUID(), {
              type: "import",
              data: {
                prompts: [
                  prompt,
                  { ...prompt, id: importedId, name: "Second device" },
                ],
                preferences: { name: "Stale old name" },
                archived: [],
              },
            });
            const migrated = await prefs.read(a);
            assert.equal(
              migrated.data.prompts.some((p) => p.id === id),
              false,
            );
            assert.equal(
              migrated.data.prompts.some((p) => p.id === importedId),
              true,
            );
            assert.equal(migrated.data.preferences.name, "New name");
            await prefs.apply(b, key, {
              type: "prompt",
              prompt: { ...prompt, body: "Private B" },
              expectedRevision: 0,
            });
            const inside = <T>(id: string, work: () => Promise<T>) =>
              new Promise<T>((resolve, reject) =>
                scope.run(id, () => {
                  void work().then(resolve, reject);
                }),
              );
            assert.equal(
              (await inside(b, () => prefs.read(a))).data.prompts.length,
              0,
            );
            assert.equal(
              (await inside(b, () => prefs.receipt(a, key))).applied,
              false,
            );
            assert.equal(
              (await inside(b, () => prefs.read(b))).data.prompts[0]?.body,
              "Private B",
            );
            const api = buildApi(service, {
              profileScope: scope,
              preferences: prefs,
              token: "x".repeat(40),
              bodyBytes: 65536,
              pageSize: 100,
              health: async () => {},
            });
            try {
              const headers = {
                authorization: "Bearer " + "x".repeat(40),
                "x-nora-profile": b,
              };
              const response = await api.inject({
                url: "/v1/preferences",
                headers,
              });
              assert.equal(response.json().data.prompts[0]?.body, "Private B");
              assert.equal(
                (
                  await api.inject({
                    method: "POST",
                    url: "/v1/preferences/operations",
                    headers,
                    payload: {
                      id: randomUUID(),
                      operation: {
                        type: "preferences",
                        patch: { token: "not a preference" },
                      },
                    },
                  })
                ).statusCode,
                400,
              );
            } finally {
              await api.close();
            }
          } finally {
            await admin.query(
              "TRUNCATE nora_runtime.profile_ui_deleted_prompts,nora_runtime.profile_ui_operations,nora_runtime.profile_ui",
            );
          }
        },
      );
      await t.test(
        "Profiles: RLS isolates history, direct IDs, trash, receipts, settings and automatic backup across concurrent pooled requests",
        async () => {
          const a = randomUUID(),
            b = randomUUID(),
            scope = new RequestProfile(),
            scoped = profilePool(pool, scope);
          const scopedStore = createStore(scoped, 1);
          const runtime = new Missions(
            scopedStore,
            workspaces,
            { maxAttempts: 3, allowWorkspaceWrite: true },
            codexCapabilities,
          );
          const run = <T>(id: string, work: () => Promise<T>) =>
            new Promise<T>((resolve, reject) =>
              scope.run(id, () => {
                void work().then(resolve, reject);
              }),
            );
          await admin.query(
            "INSERT INTO nora_runtime.profile_legacy(singleton,account_id) VALUES(true,$1)",
            [a],
          );
          try {
            const legacy = randomUUID();
            await service.createSession(legacy, "one");
            assert.equal(
              (await run(a, () => runtime.session(legacy))).id,
              legacy,
            );
            await assert.rejects(() => run(b, () => runtime.session(legacy)));
            const alpha = randomUUID(),
              beta = randomUUID(),
              key = randomUUID();
            await run(a, () => runtime.createSession(alpha, "one"));
            const ma = await run(a, () =>
              runtime.submit(key, { ...defaults, sessionId: alpha }),
            );
            await admin.query(
              "UPDATE nora_runtime.missions SET status='failed' WHERE id=$1",
              [ma.id],
            );
            assert.equal(
              (await run(b, () => runtime.sessions(undefined, 100))).items
                .length,
              0,
            );
            await assert.rejects(() => run(b, () => runtime.get(ma.id)));
            await assert.rejects(() =>
              run(b, () =>
                runtime.submit(key, { ...defaults, sessionId: alpha }),
              ),
            );
            await assert.rejects(() =>
              run(b, () => runtime.createSession(alpha, "one")),
            );
            await run(b, () => runtime.createSession(beta, "one"));
            const mb = await run(b, () =>
              runtime.submit(randomUUID(), { ...defaults, sessionId: beta }),
            );
            await admin.query(
              "UPDATE nora_runtime.missions SET status='failed' WHERE id=$1",
              [mb.id],
            );
            await Promise.all(
              Array.from({ length: 20 }, (_, i) =>
                run(i % 2 ? a : b, async () => {
                  const page = await runtime.sessions(undefined, 100);
                  assert.deepEqual(
                    page.items.map((v) => v.id),
                    [i % 2 ? alpha : beta],
                  );
                  assert.deepEqual(
                    (await runtime.list(undefined, 100)).items.map((v) => v.id),
                    [i % 2 ? ma.id : mb.id],
                  );
                }),
              ),
            );
            const life = new PostgresConversationLifecycle(scoped);
            await assert.rejects(() =>
              run(b, () => life.change(alpha, b, true)),
            );
            await run(a, () => life.change(alpha, a, true));
            assert.equal(
              (
                await run(a, () =>
                  runtime.sessions(undefined, 100, undefined, true),
                )
              ).items.length,
              1,
            );
            assert.equal(
              (
                await run(b, () =>
                  runtime.sessions(undefined, 100, undefined, true),
                )
              ).items.length,
              0,
            );
            await run(a, () => life.change(alpha, a, false));
            await run(b, () => runtime.setExecutionPolicy("yolo"));
            assert.equal(
              (await run(b, () => runtime.executionPreferences()))
                .defaultPolicy,
              "yolo",
            );
            assert.equal(
              (await run(a, () => runtime.executionPreferences()))
                .defaultPolicy,
              "read-only",
            );
            const sync = new PostgresConversationSync(pool);
            await sync.enroll(a, false);
            await sync.enroll(b, false);
            assert.deepEqual(
              (await sync.status(a)).bindings.map((v) => v.sessionId),
              [alpha],
            );
            assert.deepEqual(
              (await sync.status(b)).bindings.map((v) => v.sessionId),
              [beta],
            );
            const api = buildApi(runtime, {
              profileScope: scope,
              token: "x".repeat(40),
              bodyBytes: 65536,
              pageSize: 100,
              health: async () => {},
            });
            try {
              const headers = (id: string) => ({
                authorization: "Bearer " + "x".repeat(40),
                "x-nora-profile": id,
              });
              const [pa, pb] = await Promise.all([
                api.inject({ url: "/v1/sessions", headers: headers(a) }),
                api.inject({ url: "/v1/sessions", headers: headers(b) }),
              ]);
              assert.deepEqual(
                pa.json().items.map((v: { id: string }) => v.id),
                [alpha],
              );
              assert.deepEqual(
                pb.json().items.map((v: { id: string }) => v.id),
                [beta],
              );
              assert.equal(
                (
                  await api.inject({
                    url: "/v1/sessions/" + alpha,
                    headers: headers(b),
                  })
                ).statusCode,
                404,
              );
              assert.equal(
                (
                  await api.inject({
                    url: "/v1/missions/" + ma.id + "/events",
                    headers: headers(b),
                  })
                ).statusCode,
                404,
              );
            } finally {
              await api.close();
            }
          } finally {
            await reset();
            await admin.query(
              "TRUNCATE nora_runtime.profile_legacy,nora_runtime.profile_settings",
            );
          }
        },
      );
      await t.test(
        "Personal conversation association: idempotence, running guards, checkpoint recovery and immutable history",
        async () => {
          await reset();
          const id = randomUUID(),
            project = {
              id: randomUUID(),
              accountId: randomUUID(),
              name: "Project",
            };
          await service.createSession(id, "one", {
            provider: "chatgpt",
            model: "qa",
            effort: null,
          });
          await service.updateSession(id, {
            title: "Retained title",
            policy: "read-only",
          });
          const old = await submit({ sessionId: id });
          await assert.rejects(
            () =>
              service.updateSession(id, {
                binding: { workspace: "two", project },
              }),
            /en cours/,
          );
          const claim = await store.claim("qa", 1, 30);
          assert(claim);
          await assert.rejects(
            () =>
              service.updateSession(id, {
                binding: { workspace: "two", project },
              }),
            /en cours/,
          );
          await store.checkpoint(claim, {
            threadId: "old-thread",
            turnId: "old-turn",
            provider: "chatgpt",
          });
          await store.finish(claim, {
            status: "failed",
            errorCode: "QA",
          });
          const results = await Promise.all(
            Array.from({ length: 3 }, () =>
              service.updateSession(id, {
                binding: { workspace: "two", project },
              }),
            ),
          );
          assert(
            results.every(
              (r) => r.workspace === "two" && r.project?.id === project.id,
            ),
          );
          assert.equal(results[0]!.title, "Retained title");
          assert.equal(results[0]!.engine?.model, "qa");
          assert.equal(results[0]!.policy, "read-only");
          const cp = await admin.query(
            "SELECT checkpoint FROM nora_runtime.sessions WHERE id=$1",
            [id],
          );
          assert.equal(cp.rows[0].checkpoint.recoveryPending, true);
          assert.equal(cp.rows[0].checkpoint.threadId, "old-thread");
          assert.equal((await service.get(old.id)).workspace, "one");
          const failed = await service.get(old.id);
          await assert.rejects(
            () =>
              service.retry(
                old.id,
                failed.version,
                randomUUID(),
                "safe-replay",
              ),
            /associé/,
          );
          await assert.rejects(
            () => service.submit(randomUUID(), { ...defaults, sessionId: id }),
            /workspace/,
          );
          await assert.rejects(
            () =>
              service.updateSession(id, {
                binding: {
                  workspace: "three",
                  project: { ...project, id: randomUUID() },
                },
              }),
            /déjà/,
          );
          const next = await service.submit(randomUUID(), {
            ...defaults,
            workspace: "two",
            sessionId: id,
          });
          assert.equal(next.workspace, "two");
          const second = randomUUID();
          await service.createSession(second, "one");
          const choices = await Promise.allSettled([
            service.updateSession(second, {
              binding: { workspace: "two", project },
            }),
            service.updateSession(second, {
              binding: {
                workspace: "three",
                project: { ...project, id: randomUUID() },
              },
            }),
          ]);
          assert.equal(
            choices.filter((r) => r.status === "fulfilled").length,
            1,
          );
          await reset();
        },
      );
      await t.test(
        "Execution policy: server defaults, conversation overrides, provider independence and idempotent snapshots",
        async () => {
          assert.equal(await store.executionPolicy(), "read-only");
          const app = buildApi(service, {
            token: "q".repeat(40),
            bodyBytes: 100000,
            pageSize: 100,
            health: async () => {},
          });
          const headers = { authorization: "Bearer " + "q".repeat(40) };
          const ids = [randomUUID(), randomUUID(), randomUUID()];
          try {
            assert.equal(
              (
                await app.inject({
                  method: "PATCH",
                  url: "/v1/execution",
                  headers,
                  payload: { defaultPolicy: "yolo" },
                })
              ).statusCode,
              200,
            );
            const providers = ["chatgpt", "openai-api", "openrouter"] as const;
            for (let i = 0; i < 3; i++) {
              await service.createSession(
                ids[i]!,
                ["one", "two", "three"][i]!,
                { provider: providers[i]!, model: "qa-model", effort: null },
              );
              const m = await service.submit(randomUUID(), {
                workspace: ["one", "two", "three"][i]!,
                prompt: "QA inherited",
                sessionId: ids[i]!,
                maxAttempts: 1,
              });
              assert.equal(m.policy, "yolo");
              assert.equal(m.engine?.provider, providers[i]);
            }
            const key = randomUUID(),
              request = {
                workspace: "one",
                prompt: "Stable request",
                sessionId: ids[0]!,
                maxAttempts: 1,
              };
            const first = await service.submit(key, request);
            assert.equal(first.policy, "yolo");
            assert.equal(
              (
                await app.inject({
                  method: "PATCH",
                  url: "/v1/sessions/" + ids[0],
                  headers,
                  payload: { policy: "read-only" },
                })
              ).statusCode,
              200,
            );
            await service.setExecutionPolicy("workspace-write");
            assert.equal((await service.submit(key, request)).id, first.id);
            assert.equal((await service.submit(key, request)).policy, "yolo");
            assert.equal(
              (await service.submit(randomUUID(), request)).policy,
              "read-only",
            );
            assert.equal(
              (
                await service.submit(randomUUID(), {
                  ...request,
                  workspace: "two",
                  sessionId: ids[1]!,
                })
              ).policy,
              "workspace-write",
            );
            await service.updateSession(ids[1]!, { policy: "yolo" });
            await service.setExecutionPolicy("read-only");
            assert.equal(
              (
                await service.submit(randomUUID(), {
                  ...request,
                  workspace: "two",
                  sessionId: ids[1]!,
                })
              ).policy,
              "yolo",
            );
            await service.updateSession(ids[1]!, { policy: null });
            assert.equal((await service.session(ids[1]!)).policy, null);
            assert.equal(
              (
                await service.submit(randomUUID(), {
                  ...request,
                  workspace: "two",
                  sessionId: ids[1]!,
                })
              ).policy,
              "read-only",
            );
            await service.setExecutionPolicy("yolo");
            const restricted = new Missions(
              store,
              workspaces,
              { maxAttempts: 3, allowWorkspaceWrite: false },
              codexCapabilities,
            );
            await assert.rejects(
              () =>
                restricted.submit(randomUUID(), {
                  ...request,
                  workspace: "three",
                  sessionId: ids[2]!,
                }),
              (e: unknown) => (e as { code: string }).code === "UNSUPPORTED",
            );
            assert.equal(
              (await app.inject({ url: "/v1/execution" })).statusCode,
              401,
            );
            assert.equal(
              (
                await app.inject({
                  method: "PATCH",
                  url: "/v1/execution",
                  headers,
                  payload: { defaultPolicy: "root" },
                })
              ).statusCode,
              400,
            );
            await assert.rejects(() =>
              pool.query("UPDATE nora_runtime.settings SET capacity=999"),
            );
          } finally {
            await app.close();
            await store.setExecutionPolicy("read-only");
            await reset();
          }
        },
      );
      await t.test(
        "YOLO queue: installation-wide exclusion and uncertain effects block later runs",
        async () => {
          try {
            const yolo = await submit({ policy: "yolo" });
            const c = await store.claim(randomUUID(), 2, 30);
            assert(c);
            assert.equal(c.mission.id, yolo.id);
            await submit({ workspace: "two" });
            assert.equal(await store.claim(randomUUID(), 2, 30), null);
            await store.finish(c, {
              status: "needs_reconciliation",
              errorCode: "ENGINE_FAILED",
            });
            assert.equal(await store.claim(randomUUID(), 2, 30), null);
            await reset();
            await submit();
            const read = await store.claim(randomUUID(), 2, 30);
            assert(read);
            await submit({ workspace: "two", policy: "yolo" });
            assert.equal(await store.claim(randomUUID(), 2, 30), null);
            await store.finish(read, { status: "succeeded", result: "QA" });
            const next = await store.claim(randomUUID(), 2, 30);
            assert.equal(next?.mission.policy, "yolo");
          } finally {
            await reset();
          }
        },
      );

      await t.test(
        "Native voice gate excludes worker claims and releases capacity",
        async () => {
          const lease = await reserveVoice(pool);
          try {
            await submit();
            assert.equal(await store.claim(randomUUID(), 2, 30), null);
          } finally {
            await lease.release();
          }
          const claim = await store.claim(randomUUID(), 2, 30);
          assert(claim);
          await assert.rejects(() => reserveVoice(pool));
          await store.finish(claim, { status: "succeeded", result: "QA" });
          await reset();
          const again = await reserveVoice(pool);
          await again.release();
          await again.release();
          const disconnected = await reserveVoice(pool);
          const held = await admin.query(
            "SELECT l.pid FROM pg_locks l JOIN pg_stat_activity a USING(pid) WHERE l.locktype='advisory' AND l.granted AND a.datname=current_database() AND a.usename='nora_app'",
          );
          assert.equal(held.rows.length, 1);
          await admin.query("SELECT pg_terminate_backend($1)", [
            held.rows[0].pid,
          ]);
          for (let i = 0; i < 100 && !disconnected.lost.aborted; i++)
            await delay(10);
          assert.equal(disconnected.lost.aborted, true);
          await disconnected.release();
          const recovered = await reserveVoice(pool);
          await recovered.release();

          await submit();
          await assert.rejects(() => reserveVoice(pool));
          await reset();
        },
      );

      await t.test(
        "Draft visibility, trash, offline archive receipts and a first message during empty-copy cleanup",
        async () => {
          await reset();
          try {
            const id = randomUUID(),
              account = randomUUID(),
              remoteId = randomUUID();
            const lifecycle = new PostgresConversationLifecycle(pool),
              sync = new PostgresConversationSync(pool),
              shared = new PostgresSharedConversations(pool);
            await service.createSession(id, "one");
            await service.updateSession(id, {
              engine: {
                provider: "chatgpt",
                model: "draft-model",
                effort: null,
              },
            });
            await sync.enroll(account, true);
            assert.equal((await sync.status(account)).bindings.length, 0);
            assert.equal(
              (await service.sessions(undefined, 100)).items.length,
              0,
            );
            assert.equal(
              (await service.session(id)).engine?.model,
              "draft-model",
            );
            // A copy left by the previous release must be archived, not duplicated/deleted.
            await shared.configure(id, account, true);
            await admin.query(
              "UPDATE nora_runtime.shared_conversations SET remote_id=$2 WHERE session_id=$1",
              [id, remoteId],
            );
            const remote = {
              id: remoteId,
              title: "Nouvelle conversation",
              status: "active",
              version: 1,
              lastSequence: 0,
              projectRef: null as unknown,
            };
            const receipts = new Map<string, Record<string, unknown>>(),
              messages: string[] = [],
              changes: string[] = [];
            let lose = true;
            const publisher = new SharedPublication(shared, async (owner) =>
              owner === account
                ? {
                    status: async () => ({ services: [] }),
                    call: async (method, args) => {
                      if (
                        args.operationId &&
                        receipts.has(String(args.operationId))
                      )
                        return receipts.get(String(args.operationId))!;
                      if (method === "conversations_get") return { ...remote };
                      let result: Record<string, unknown>;
                      if (method === "conversations_update") {
                        assert.equal(args.expectedVersion, remote.version);
                        if (args.status) {
                          remote.status = String(args.status);
                          changes.push(remote.status);
                        }
                        if (args.title) remote.title = String(args.title);
                        if ("projectRef" in args)
                          remote.projectRef = args.projectRef;
                        remote.version++;
                        result = { ...remote };
                      } else if (method === "conversations_append") {
                        messages.push(
                          String((args.message as { content: string }).content),
                        );
                        remote.lastSequence++;
                        remote.version++;
                        result = { sequence: remote.lastSequence };
                      } else throw Error("Unexpected operation");
                      receipts.set(String(args.operationId), result);
                      if (args.status === "archived" && lose) {
                        lose = false;
                        throw new DataFailure("DATA_OUTCOME_UNKNOWN");
                      }
                      return result;
                    },
                  }
                : null,
            );
            await publisher.once(); // Read empty remote copy and persist archive operation.
            const first = await service.submit(randomUUID(), {
              ...defaults,
              sessionId: id,
              prompt: "First visible message",
            });
            await sync.enroll(account, true);
            await publisher.once();
            assert.equal(
              (await shared.read(id, account)).error,
              "DATA_OUTCOME_UNKNOWN",
            );
            await admin.query(
              "UPDATE nora_runtime.shared_conversations SET next_at=now() WHERE session_id=$1",
              [id],
            );
            for (let i = 0; i < 20; i++) {
              await publisher.once();
              if ((await sync.status(account)).pending === 0) break;
            }
            assert.equal(remote.status, "active");
            assert.deepEqual(changes, ["archived", "active"]);
            assert.equal(messages.length, 1);
            assert.equal((await shared.read(id, account)).remoteId, remoteId);
            assert.equal(
              (await service.sessions(undefined, 100)).items[0]!.id,
              id,
            );
            await assert.rejects(
              () => lifecycle.change(id, account, true),
              /en cours/,
            );
            await admin.query(
              "UPDATE nora_runtime.missions SET status='needs_reconciliation' WHERE id=$1",
              [first.id],
            );
            await assert.rejects(
              () => lifecycle.change(id, account, true),
              /en cours/,
            );
            await admin.query(
              "UPDATE nora_runtime.missions SET status='failed' WHERE id=$1",
              [first.id],
            );
            await assert.rejects(
              () => lifecycle.change(id, randomUUID(), true),
              /autre compte/,
            );
            const removed = await lifecycle.change(id, account, true);
            assert(removed.deletedAt);
            assert.equal(
              (await lifecycle.change(id, account, true)).deletedAt,
              removed.deletedAt,
            );
            await assert.rejects(() => service.session(id), /introuvable/);
            await assert.rejects(
              () => service.createSession(id, "one"),
              /supprimée/,
            );
            await assert.rejects(
              () =>
                service.submit(randomUUID(), { ...defaults, sessionId: id }),
              /introuvable/,
            );
            assert.equal(
              (await service.sessions(undefined, 100)).items.length,
              0,
            );
            assert.equal(
              (await service.sessions(undefined, 100, undefined, true))
                .items[0]!.id,
              id,
            );
            await publisher.once();
            await publisher.once();
            assert.equal(remote.status, "archived");
            await lifecycle.change(id, account, false);
            await publisher.once();
            await publisher.once();
            assert.equal(remote.status, "active");
            assert.equal(
              (await service.sessions(undefined, 100)).items[0]!.id,
              id,
            );
            assert.equal(messages.length, 1);
            assert.equal((await shared.read(id, account)).remoteId, remoteId);
          } finally {
            await reset();
          }
        },
      );
      await t.test(
        "Automatic conversations: all local backfill, failed/in-flight prompts, durable replay and exact account mappings",
        async () => {
          await reset();
          const sync = new PostgresConversationSync(pool),
            shared = new PostgresSharedConversations(pool),
            account = randomUUID(),
            foreign = randomUUID();
          const ids = Array.from({ length: 35 }, () => randomUUID());
          for (const id of ids) await service.createSession(id, "one");
          const other = randomUUID(),
            foreignProject = randomUUID();
          await service.createSession(other, "one");
          await shared.configure(other, foreign, true);
          await shared.configure(other, foreign, false);
          await service.createSession(foreignProject, "two", undefined, {
            id: randomUUID(),
            accountId: foreign,
            name: "Foreign",
          });
          for (const id of ids.filter((_, i) => i !== 1 && i !== 2)) {
            const seed = await service.submit(randomUUID(), {
              ...defaults,
              sessionId: id,
              prompt: "Existing local message",
            });
            await admin.query(
              "UPDATE nora_runtime.missions SET status='failed' WHERE id=$1",
              [seed.id],
            );
          }
          const retained = randomUUID();
          await shared.configure(ids[0]!, account, true);
          await admin.query(
            "UPDATE nora_runtime.shared_conversations SET remote_id=$2 WHERE session_id=$1",
            [ids[0], retained],
          );
          await shared.configure(ids[0]!, account, false);
          const pending = await service.submit(randomUUID(), {
            ...defaults,
            sessionId: ids[1]!,
          });
          const failed = await service.submit(randomUUID(), {
            ...defaults,
            prompt: "Failed visible request",
            sessionId: ids[2]!,
          });
          await admin.query(
            "UPDATE nora_runtime.missions SET status='failed' WHERE id=$1",
            [failed.id],
          );
          await Promise.all([
            sync.enroll(account, true),
            sync.enroll(account, true),
          ]);
          let overview = await sync.status(account);
          assert.equal(overview.conversations, 35);
          assert(
            !overview.bindings.some(
              (b) => b.sessionId === other || b.sessionId === foreignProject,
            ),
          );
          assert.equal(
            (await shared.read(ids[0]!, account)).remoteId,
            retained,
          );
          await assert.rejects(
            () => shared.configure(ids[0]!, account, false),
            /automatique/,
          );
          const remote = new Map<
            string,
            {
              id: string;
              title: string;
              projectRef: unknown;
              lastSequence: number;
              version: number;
              messages: { role: string; content: string }[];
            }
          >([
            [
              retained,
              {
                id: retained,
                title: "Existing local message",
                projectRef: null,
                lastSequence: 0,
                version: 1,
                messages: [],
              },
            ],
          ]);
          const receipts = new Map<string, Record<string, unknown>>();
          let lost = true;
          const publication = new SharedPublication(shared, async (id) =>
            id === account
              ? {
                  status: async () => ({ services: [] }),
                  call: async (method, args) => {
                    const key = String(args.operationId ?? "");
                    if (key && receipts.has(key)) return receipts.get(key)!;
                    let response: Record<string, unknown>;
                    if (method === "conversations_create") {
                      const id = randomUUID();
                      const r = {
                        id,
                        title: String(args.title),
                        projectRef: args.projectRef ?? null,
                        lastSequence: 0,
                        version: 1,
                        messages: [],
                      };
                      remote.set(id, r);
                      response = { ...r };
                    } else {
                      const r = remote.get(
                        String(args.conversationId ?? args.id),
                      )!;
                      assert(r);
                      if (method === "conversations_get") return { ...r };
                      if (method === "conversations_update") {
                        assert.equal(args.expectedVersion, r.version);
                        r.title = String(args.title);
                        r.projectRef = args.projectRef;
                        r.version++;
                        response = { ...r };
                      } else if (method === "conversations_turn_start")
                        response = { id: randomUUID() };
                      else {
                        const m = args.message as {
                          role: string;
                          content: string;
                        };
                        r.messages.push(m);
                        r.lastSequence++;
                        r.version++;
                        response =
                          method === "conversations_append"
                            ? { sequence: r.lastSequence }
                            : { message: { sequence: r.lastSequence } };
                      }
                    }
                    if (key) receipts.set(key, response);
                    if (method === "conversations_append" && lost) {
                      lost = false;
                      throw new DataFailure("DATA_OUTCOME_UNKNOWN");
                    }
                    return response;
                  },
                }
              : null,
          );
          const drain = async () => {
            for (let i = 0; i < 240; i++) {
              await publication.once();
              await admin.query(
                "UPDATE nora_runtime.shared_conversations SET next_at=now() WHERE account_id=$1 AND error='DATA_OUTCOME_UNKNOWN'",
                [account],
              );
              if ((await sync.status(account)).pending === 0) break;
            }
            assert.equal((await sync.status(account)).pending, 0);
          };
          await drain();
          assert.equal(remote.size, 35);
          assert.equal(
            [...remote.values()].flatMap((r) => r.messages).length,
            35,
          );
          assert.equal(
            (await shared.read(ids[1]!, account)).publishedMessages,
            1,
          );
          assert.equal(
            (await shared.read(ids[2]!, account)).publishedMessages,
            1,
          );
          await admin.query(
            "UPDATE nora_runtime.missions SET status='succeeded',result='Recovered final answer',updated_at=now() WHERE id=$1",
            [failed.id],
          );
          await service.updateSession(ids[2]!, { title: "Updated title" });
          await admin.query(
            "UPDATE nora_runtime.shared_conversations SET next_at=now() WHERE session_id=$1",
            [ids[2]],
          );
          await drain();
          const binding = await shared.read(ids[2]!, account);
          assert.equal(binding.publishedMessages, 2);
          const r = remote.get(binding.remoteId!)!;
          assert.equal(r.title, "Updated title");
          assert.deepEqual(
            r.messages.map((m) => m.role),
            ["user", "assistant"],
          );
          await sync.enroll(account, false);
          await drain();
          assert.equal(r.messages.length, 2);
          await service.submit(randomUUID(), {
            ...defaults,
            sessionId: ids[2]!,
            prompt: "Ready work behind idle threads",
          });
          await admin.query(
            "UPDATE nora_runtime.shared_conversations SET next_at='infinity'::timestamptz WHERE account_id=$1",
            [account],
          );
          await admin.query(
            "UPDATE nora_runtime.shared_conversations SET next_at=now()-interval '2 seconds' WHERE session_id=ANY($1::uuid[])",
            [[ids[0], ids[1]]],
          );
          await admin.query(
            "UPDATE nora_runtime.shared_conversations SET next_at=now()-interval '1 second' WHERE session_id=$1",
            [ids[2]],
          );
          const ready = await shared.claim();
          assert(ready);
          assert.equal(ready.sessionId, ids[2]);
          assert.equal(ready.job.part, "user");
          assert.equal((await service.get(pending.id)).status, "queued");
          assert.equal(
            (await sync.status(foreign)).bindings[0]!.sessionId,
            other,
          );
          await reset();
        },
      );
      await t.test(
        "Shared publication outbox: durable receipts, owner, global capacity, fencing, pause and expired remote turn",
        async () => {
          const shared = new PostgresSharedConversations(pool),
            account = randomUUID(),
            sessionId = randomUUID();
          await store.createSession(sessionId, "one");
          try {
            const seed = await service.submit(randomUUID(), {
              ...defaults,
              sessionId,
              prompt: "Legacy failed message",
            });
            await admin.query(
              "UPDATE nora_runtime.missions SET status='failed' WHERE id=$1",
              [seed.id],
            );

            assert.equal(
              (await shared.read(sessionId, account)).remoteId,
              null,
            );
            await shared.configure(sessionId, account, true);
            await assert.rejects(() =>
              shared.configure(sessionId, randomUUID(), true),
            );
            await assert.rejects(
              () => pool.query("DELETE FROM nora_runtime.shared_outbox"),
              (e: unknown) => (e as { code: string }).code === "42501",
            );
            const first = await shared.claim();
            assert(first);
            const secondSession = randomUUID();
            await store.createSession(secondSession, "two");
            await shared.configure(secondSession, account, true);

            assert.equal(await shared.claim(), null);
            await shared.configure(secondSession, account, false);
            await admin.query(
              "UPDATE nora_runtime.shared_conversations SET lease_until=now()-interval '1 second'",
            );
            const restarted = new PostgresSharedConversations(pool),
              next = await restarted.claim();
            assert(next);
            assert.deepEqual(next.job.args, first.job.args);
            await assert.rejects(() =>
              shared.advance(first, {
                kind: "created",
                remoteId: randomUUID(),
              }),
            );
            const remoteId = randomUUID();
            await restarted.advance(next, { kind: "created", remoteId });
            const mission = await service.submit(randomUUID(), {
              ...defaults,
              sessionId,
              prompt: "PRIVATE_SYSTEM_AND_FILE_CONTENT",
              displayPrompt: "Visible question",
            });
            const work = await store.claim("synthetic-publication", 1, 10);
            assert(work);
            assert.equal(work.mission.id, mission.id);
            await store.finish(work, {
              status: "succeeded",
              result: "Visible answer",
            });
            const receipts = new Map<string, Record<string, unknown>>();
            let lost = true,
              expired = true,
              sequence = 0,
              users = 0,
              turns = 0;
            const data = {
              status: async () => ({ services: [] }),
              call: async (method: string, args: Record<string, unknown>) => {
                const key = args.operationId as string;
                if (receipts.has(key)) return receipts.get(key)!;
                let result: Record<string, unknown>;
                if (method === "conversations_append") {
                  assert.equal(
                    (args.message as { content: string }).content,
                    "Visible question",
                  );
                  users++;
                  result = { sequence: ++sequence };
                  receipts.set(key, result);
                  if (lost) {
                    lost = false;
                    throw new DataFailure("DATA_OUTCOME_UNKNOWN");
                  }
                } else if (method === "conversations_turn_start") {
                  turns++;
                  result = { id: randomUUID() };
                  receipts.set(key, result);
                } else {
                  if (expired) {
                    expired = false;
                    throw new DataFailure("DATA_LEASE_EXPIRED");
                  }
                  result = { message: { sequence: ++sequence } };
                  receipts.set(key, result);
                }
                return result;
              },
            };
            const publication = new SharedPublication(
              restarted,
              async (owner) => (owner === account ? data : null),
            );
            await publication.once();
            assert.equal(
              (await shared.read(sessionId, account)).error,
              "DATA_OUTCOME_UNKNOWN",
            );
            const pending = (
              await admin.query(
                "SELECT args FROM nora_runtime.shared_outbox WHERE NOT done",
              )
            ).rows[0].args;
            await admin.query(
              "UPDATE nora_runtime.shared_conversations SET next_at=now()",
            );
            await publication.once();
            assert.equal(users, 1);
            assert.equal(
              (pending.message as { content: string }).content,
              "Visible question",
            );
            await publication.once();
            await publication.once(); // start, definite expired finish
            await publication.once();
            await publication.once(); // new turn, final receipt
            assert.equal(turns, 2);
            assert.equal(users, 1);
            assert.equal((await shared.read(sessionId, account)).published, 1);
            assert.equal(sequence, 2);
            assert.equal(await restarted.claim(), null);
            await shared.configure(sessionId, account, false);
            assert.equal(
              (await shared.read(sessionId, account)).enabled,
              false,
            );
            assert.equal(await restarted.claim(), null);
            assert.equal(
              (await shared.read(sessionId, account)).remoteId,
              remoteId,
            );

            const secondMission = await service.submit(randomUUID(), {
              ...defaults,
              sessionId,
              displayPrompt: "Visible question",
            });
            const work2 = await store.claim("synthetic-publication-2", 1, 10);
            assert(work2);
            assert.equal(work2.mission.id, secondMission.id);
            await store.finish(work2, {
              status: "succeeded",
              result: "Second answer",
            });
            await shared.configure(sessionId, account, true);
            const flight = await shared.claim();
            assert(flight);
            assert.equal(flight.job.method, "conversations_append");
            await shared.configure(sessionId, account, false);
            await shared.advance(flight, {
              kind: "stage",
              sequence: 3,
              method: "conversations_turn_start",
              args: {
                conversationId: remoteId,
                operationId: randomUUID(),
                leaseSeconds: 120,
              },
            });
            assert.equal(await shared.claim(), null);
            await shared.configure(sessionId, account, true);
            sequence = 3;
            await publication.once();
            await publication.once();
            assert.equal((await shared.read(sessionId, account)).published, 2);
            const third = await service.submit(randomUUID(), {
              ...defaults,
              sessionId,
              displayPrompt: "Visible question",
            });
            const work3 = await store.claim("synthetic-publication-3", 1, 10);
            assert(work3);
            assert.equal(work3.mission.id, third.id);
            await store.finish(work3, {
              status: "succeeded",
              result: "Third answer",
            });
            await new SharedPublication(restarted, async () => ({
              status: data.status,
              call: async () => ({ sequence: 99 }),
            })).once();
            assert.equal(
              (await shared.read(sessionId, account)).error,
              "REMOTE_CHANGED",
            );
            assert.equal(await shared.claim(), null);
          } finally {
            await reset();
          }
        },
      );

      await t.test(
        "Project conversations are durable, immutable and paginated by project; worker uses bound directory",
        async () => {
          const project = {
              id: randomUUID(),
              accountId: randomUUID(),
              name: "Projet durable",
            },
            other = { ...project, id: randomUUID() };
          const id = randomUUID(),
            second = randomUUID(),
            foreign = randomUUID();
          const engine = {
            provider: "chatgpt" as const,
            model: "fixture",
            effort: null,
          };
          await Promise.all([
            service.createSession(id, "one", engine, project),
            service.createSession(id, "one", engine, project),
          ]);
          await service.createSession(second, "one", engine, project);
          await service.createSession(foreign, "two", engine, other);
          assert.deepEqual((await service.session(id)).project, project);
          await assert.rejects(
            () => service.createSession(id, "two", engine, project),
            /workspace/,
          );
          await assert.rejects(
            () => service.createSession(id, "one", engine, other),
            /workspace/,
          );
          await assert.rejects(
            () => service.createSession(id, "one", engine),
            /workspace/,
          );
          for (const [sessionId, workspace] of [
            [id, "one"],
            [second, "one"],
            [foreign, "two"],
          ]) {
            const seed = await service.submit(randomUUID(), {
              ...defaults,
              sessionId: sessionId!,
              workspace: workspace!,
              prompt: "Pagination message",
            });
            await admin.query(
              "UPDATE nora_runtime.missions SET status='failed' WHERE id=$1",
              [seed.id],
            );
          }
          const page = await service.sessions(undefined, 1, project.id);
          assert.equal(page.items.length, 1);
          assert(page.nextAfter);
          assert.equal(
            (await service.sessions(page.nextAfter, 1, project.id)).items
              .length,
            1,
          );
          assert.equal(
            (await service.sessions(undefined, 10, project.id)).items.length,
            2,
          );
          await assert.rejects(
            () => service.sessions(foreign, 10, project.id),
            /curseur/,
          );
          await service.updateSession(id, {
            title: "Mon fil",
            engine: { ...engine, model: "other" },
          });
          assert.deepEqual((await service.session(id)).project, project);
          await assert.rejects(
            () =>
              service.submit(randomUUID(), {
                ...defaults,
                sessionId: id,
                workspace: "two",
              }),
            /workspace/,
          );
          const run = await service.submit(randomUUID(), {
            ...defaults,
            sessionId: id,
          });
          let directory = "";
          const worker = new Worker(
            store,
            {
              capabilities: codexCapabilities,
              execute: async (input) => {
                directory = input.directory;
                return "observed";
              },
            },
            workspaces,
            {
              capacity: 1,
              leaseSeconds: 10,
              heartbeatMs: 100,
              missionTimeoutMs: 5000,
            },
          );
          await worker.once(new AbortController().signal);
          assert.equal(directory, path.join(folder, "one"));
          assert.equal((await service.get(run.id)).status, "succeeded");
          assert.equal((await service.session(id)).workspace, "one");
          assert.deepEqual((await service.session(id)).project, project);
          const api = buildApi(service, {
            token: "s".repeat(40),
            bodyBytes: 100000,
            pageSize: 10,
            health: async () => {},
          });
          try {
            const denied = await api.inject({
              method: "PATCH",
              url: "/v1/sessions/" + id,
              headers: { authorization: "Bearer " + "s".repeat(40) },
              payload: { project: other },
            });
            assert.equal(denied.statusCode, 400);
            const list = await api.inject({
              url: "/v1/sessions?projectId=" + project.id,
              headers: { authorization: "Bearer " + "s".repeat(40) },
            });
            assert.equal(list.statusCode, 200);
            assert(
              list
                .json()
                .items.every(
                  (item: { project: { id: string } }) =>
                    item.project.id === project.id,
                ),
            );
          } finally {
            await api.close();
          }
          await reset();
        },
      );
      await t.test(
        "Persona snapshots freeze after idempotence and remain unchanged across retries; browser never receives raw instructions",
        async () => {
          const base = path.join(folder, "persona-base.md");
          await writeFile(base, "BASE_GUARD");
          const repository = new FilePersonas(
            path.join(folder, "personas"),
            base,
          );
          let resolutions = 0;
          const scopedStore = createStore(pool, 1, async (context) => {
            resolutions++;
            return resolvePersona(
              await repository.base(),
              await repository.read(context),
            );
          });
          const appService = new Missions(
            scopedStore,
            workspaces,
            { maxAttempts: 3, allowWorkspaceWrite: true },
            codexCapabilities,
          );
          const id = randomUUID();
          await appService.createSession(id, "one");
          const ctx = { workspace: "one", sessionId: id, project: false };
          const initial = (await repository.read(ctx))[0]!;
          await repository.write(ctx, "installation", initial.revision, {
            mode: "custom",
            name: "First",
            instructions: "FIRST_STYLE",
            preferences: { language: "fr" },
          });
          const key = randomUUID(),
            first = await appService.submit(key, {
              ...defaults,
              sessionId: id,
              maxAttempts: 2,
            });
          assert(first.persona?.instructions.includes("FIRST_STYLE"));
          const firstRevision = first.persona!.revision;
          await repository.write(
            ctx,
            "installation",
            (await repository.read(ctx))[0]!.revision,
            {
              mode: "custom",
              name: "Second",
              instructions: "SECOND_STYLE",
              preferences: { tone: "warm" },
            },
          );
          const replay = await appService.submit(key, {
            ...defaults,
            sessionId: id,
            maxAttempts: 2,
          });
          assert.equal(replay.persona?.revision, firstRevision);
          assert.equal(resolutions, 1);
          const second = await appService.submit(randomUUID(), {
            ...defaults,
            sessionId: id,
          });
          assert(second.persona?.instructions.includes("SECOND_STYLE"));
          assert(!second.persona?.instructions.includes("FIRST_STYLE"));
          const claim = await scopedStore.claim("persona-test", 1, 10);
          assert(claim);
          assert.equal(claim.mission.persona?.revision, firstRevision);
          await scopedStore.finish(claim, {
            status: "failed",
            errorCode: "ENGINE_FAILED",
          });
          await scopedStore.requestCancellation(second.id);
          await delay(5);
          const replayedAttempt = await scopedStore.claim(
            "persona-retry",
            1,
            10,
          );
          assert(replayedAttempt);
          assert.equal(replayedAttempt.mission.id, first.id);
          assert.equal(
            replayedAttempt.mission.persona?.revision,
            firstRevision,
          );
          assert.equal(replayedAttempt.mission.attempt, 2);
          await scopedStore.finish(replayedAttempt, {
            status: "succeeded",
            result: "Observed",
          });
          const retried = await scopedStore.get(first.id);
          assert.equal(retried.persona?.revision, firstRevision);
          const api = buildApi(appService, {
            token: "p".repeat(40),
            bodyBytes: 100000,
            pageSize: 10,
            health: async () => {},
          });
          try {
            const response = await api.inject({
              url: "/v1/missions/" + first.id,
              headers: { authorization: "Bearer " + "p".repeat(40) },
            });
            assert.equal(response.statusCode, 200);
            assert.equal(response.json().persona.revision, firstRevision);
            assert(!response.body.includes("FIRST_STYLE"));
            assert(!response.body.includes("BASE_GUARD"));
            assert(!("instructions" in response.json().persona));
            const spoofed = await api.inject({
              method: "POST",
              url: "/v1/missions",
              headers: {
                authorization: "Bearer " + "p".repeat(40),
                "idempotency-key": randomUUID(),
              },
              payload: { ...defaults, sessionId: id, persona: first.persona },
            });
            assert.equal(spoofed.statusCode, 400);
          } finally {
            await api.close();
          }
          await reset();
        },
      );
      await t.test(
        "Runtime role has no migration, role or event update authority",
        async () => {
          await assert.rejects(() =>
            pool.query("CREATE TABLE nora_runtime.forbidden(id int)"),
          );
          await assert.rejects(() => pool.query("CREATE ROLE forbidden"));
          await assert.rejects(() =>
            pool.query("UPDATE nora_runtime.settings SET capacity=99"),
          );
          await assert.rejects(() =>
            pool.query("UPDATE nora_runtime.events SET kind='forged'"),
          );
        },
      );
      await t.test(
        "Concurrent idempotent creation and session/workspace invariants",
        async () => {
          const key = randomUUID();
          const [a, b] = await Promise.all([
            service.submit(key, defaults),
            service.submit(key, defaults),
          ]);
          assert.equal(a.id, b.id);
          assert.equal((await service.list(undefined, 10)).items.length, 1);
          await assert.rejects(
            () => service.submit(key, { ...defaults, prompt: "different" }),
            /autre demande/,
          );
          await assert.rejects(
            () =>
              service.submit(randomUUID(), {
                ...defaults,
                workspace: "two",
                sessionId: a.sessionId,
              }),
            /changer de workspace/,
          );
          await assert.rejects(
            () =>
              service.submit(randomUUID(), {
                ...defaults,
                sessionId: randomUUID(),
              }),
            /Session Nora/,
          );
          const next = await service.submit(randomUUID(), {
            ...defaults,
            sessionId: a.sessionId,
          });
          assert.equal(next.sessionId, a.sessionId);
          const page = await service.list(undefined, 1);
          assert(page.nextAfter);
          assert.equal((await service.list(page.nextAfter, 1)).items.length, 1);
          await reset();
        },
      );
      await t.test(
        "Conversation history is isolated, indexed independently and preserves immutable model snapshots",
        async () => {
          const engine = {
            provider: "chatgpt" as const,
            model: "fixture-small",
            effort: "low",
          };
          const first = await service.submit(randomUUID(), {
            ...defaults,
            engine,
            displayPrompt: "Human question",
          });
          const second = await service.submit(randomUUID(), {
            ...defaults,
            engine: { ...engine, model: "fixture-large" },
          });
          const key = randomUUID();
          const next = await service.submit(key, {
            ...defaults,
            sessionId: first.sessionId,
            engine: { ...engine, model: "fixture-other" },
          });
          assert.equal(
            (await service.get(first.id)).engine?.model,
            "fixture-small",
          );
          assert.equal(
            (await service.get(first.id)).displayPrompt,
            "Human question",
          );
          assert.equal(
            (await service.get(second.id)).engine?.model,
            "fixture-large",
          );
          const history = await service.list(undefined, 1, first.sessionId);
          assert.equal(history.items.length, 1);
          assert.equal(history.items[0]?.id, next.id);
          assert(history.nextAfter);
          const old = await service.list(history.nextAfter, 1, first.sessionId);
          assert.equal(old.items[0]?.id, first.id);
          const index = await service.sessions(undefined, 1);
          assert(index.nextAfter);
          const more = await service.sessions(index.nextAfter, 1);
          assert.notEqual(index.items[0]?.id, more.items[0]?.id);
          assert.equal((await service.sessions(undefined, 10)).items.length, 2);
          await assert.rejects(
            () =>
              service.submit(key, {
                ...defaults,
                sessionId: first.sessionId,
                engine,
              }),
            /autre demande/,
          );
          await reset();
        },
      );
      await t.test(
        "Draft metadata persists without appearing in conversations; first message saves the same identity",
        async () => {
          const id = randomUUID(),
            engine = {
              provider: "chatgpt" as const,
              model: "one",
              effort: "low",
            };
          await service.createSession(id, "one", engine);
          await service.createSession(id, "one", {
            ...engine,
            model: "must-not-replace",
          });
          assert.equal((await service.sessions(undefined, 10)).items.length, 0);
          assert.equal((await service.session(id)).engine?.model, "one");
          await service.updateSession(id, {
            title: "Fil durable",
            engine: { ...engine, model: "two" },
          });
          const restarted = new Missions(
            createStore(pool, 1),
            workspaces,
            { maxAttempts: 3, allowWorkspaceWrite: true },
            codexCapabilities,
          );
          assert.equal((await restarted.session(id)).title, "Fil durable");
          assert.equal((await restarted.session(id)).engine?.model, "two");
          const first = await restarted.submit(randomUUID(), {
              ...defaults,
              sessionId: id,
            }),
            second = await restarted.submit(randomUUID(), {
              ...defaults,
              sessionId: id,
              prompt: "next",
            });
          assert.equal(first.engine?.model, "two");
          assert.equal(second.sessionId, id);
          assert.equal(
            (await restarted.sessions(undefined, 10)).items.length,
            1,
          );
          await assert.rejects(
            () => service.createSession(id, "two"),
            /workspace/,
          );
          await reset();
        },
      );
      await t.test(
        "Global capacity and exclusive workspace survive multiple workers",
        async () => {
          await submit();
          await submit();
          await submit({ workspace: "two" });
          await submit({ workspace: "three" });
          const claims = await Promise.all([
            store.claim("a", 2, 30),
            store.claim("b", 2, 30),
            store.claim("c", 99, 30),
            store.claim("d", 99, 30),
          ]);
          const live = claims.filter((x) => x !== null);
          // A missed try-lock is a normal idle poll, not proof of exhausted capacity.
          // Fill remaining slots sequentially before asserting the global ceiling.
          for (let poll = 0; live.length < 2 && poll < 4; poll++) {
            const claim = await store.claim("capacity-poll-" + poll, 99, 30);
            if (claim) live.push(claim);
          }
          assert.equal(live.length, 2);
          assert.equal(await store.claim("capacity-overflow", 99, 30), null);
          assert.equal(new Set(live.map((c) => c.mission.workspace)).size, 2);
          for (const c of live)
            await store.finish(c, { status: "succeeded", result: "done" });
          await reset();
        },
      );
      await t.test(
        "Expired external action is fenced and requires explicit reconciliation",
        async () => {
          const m = await service.submit(randomUUID(), {
            ...defaults,
            policy: "workspace-write",
          });
          const old = await store.claim("old", 1, 30);
          assert(old);
          await store.record(old, "engine.toolStarted", {
            name: "nora_tool_execute",
            externalEffects: true,
            callId: "pending",
          });
          await store.checkpoint(old, {
            threadId: "native-thread",
            turnId: "native-turn",
          });
          await admin.query(
            "UPDATE nora_runtime.missions SET lease_until=now()-interval '1 second' WHERE id=$1",
            [m.id],
          );
          assert.equal(await store.claim("new", 1, 30), null);
          const uncertain = await store.get(m.id);
          assert.equal(uncertain.status, "needs_reconciliation");
          await assert.rejects(() =>
            store.finish(old, { status: "succeeded", result: "late" }),
          );
          await assert.rejects(() =>
            store.checkpoint(old, { threadId: "forged", turnId: null }),
          );
          await assert.rejects(
            () =>
              service.retry(
                m.id,
                uncertain.version,
                randomUUID(),
                "safe-replay",
              ),
            /Vérifie les effets/,
          );
          const key = randomUUID();
          await service.retry(
            m.id,
            uncertain.version,
            key,
            "effects-accounted-for",
          );
          await service.retry(
            m.id,
            uncertain.version,
            key,
            "effects-accounted-for",
          );
          const fresh = await store.claim("new", 1, 30);
          assert(fresh);
          assert.deepEqual(fresh.checkpoint, {
            threadId: "native-thread",
            turnId: "native-turn",
          });
          await store.finish(fresh, {
            status: "succeeded",
            result: "reconciled",
          });
          assert.equal((await store.get(m.id)).result, "reconciled");
          await reset();
        },
      );
      await t.test(
        "Continuation: ordinary writer interruption, attempts, cancellation and pending external actions",
        async () => {
          try {
            const m = await submit({
              policy: "workspace-write",
              maxAttempts: 3,
            });
            const first = await store.claim("first", 1, 30);
            assert(first);
            const cp = {
              threadId: "native",
              turnId: "turn",
              missionId: m.id,
              phase: "work" as const,
              clientMessageId: "client",
            };
            await store.checkpoint(first, cp);
            await store.finish(first, {
              status: "failed",
              errorCode: "ENGINE_FAILED",
            });
            assert.equal((await store.get(m.id)).status, "queued");
            await admin.query(
              "UPDATE nora_runtime.missions SET available_at=now() WHERE id=$1",
              [m.id],
            );
            const second = await store.claim("second", 1, 30);
            assert(second);
            assert.equal(second.mission.id, m.id);
            assert.equal(second.mission.attempt, 2);
            assert.deepEqual(second.checkpoint, cp);
            await assert.rejects(
              () =>
                store.finish(first, { status: "succeeded", result: "stale" }),
              { code: "LEASE_LOST" },
            );
            await store.record(second, "engine.toolStarted", {
              name: "nora_tool_execute",
              callId: "known",
              externalEffects: true,
            });
            await store.record(second, "engine.toolCompleted", {
              name: "nora_tool_execute",
              callId: "known",
              externalEffects: true,
            });
            await store.requestCancellation(m.id);
            await store.finish(second, {
              status: "cancelled",
              errorCode: "CANCEL_REQUESTED",
            });
            const stopped = await store.get(m.id);
            assert.equal(stopped.status, "cancelled");
            const key = randomUUID();
            await service.retry(m.id, stopped.version, key, "continue");
            await service.retry(m.id, stopped.version, key, "continue");
            const third = await store.claim("third", 1, 30);
            assert(third);
            assert.equal(third.mission.attempt, 3);
            await store.record(third, "engine.toolStarted", {
              name: "nora_tool_execute",
              callId: "unknown",
              externalEffects: true,
            });
            await store.finish(third, {
              status: "failed",
              errorCode: "WORKER_STOPPED",
            });
            const unknown = await store.get(m.id);
            assert.equal(unknown.status, "needs_reconciliation");
            await assert.rejects(
              () =>
                service.retry(m.id, unknown.version, randomUUID(), "continue"),
              { code: "CONFLICT" },
            );
          } finally {
            await reset();
          }
        },
      );
      await t.test(
        "Continuation: expired writer lease uses its own checkpoint and exhaustion stops",
        async () => {
          try {
            const m = await submit({
              policy: "workspace-write",
              maxAttempts: 2,
            });
            const first = await store.claim("lease-first", 1, 30);
            assert(first);
            const cp = {
              threadId: "own-native",
              turnId: "own-turn",
              missionId: m.id,
              phase: "work" as const,
              clientMessageId: "own-client",
            };
            await store.checkpoint(first, cp);
            await admin.query(
              "UPDATE nora_runtime.sessions SET checkpoint=$2 WHERE id=$1",
              [
                m.sessionId,
                JSON.stringify({
                  ...cp,
                  missionId: randomUUID(),
                  turnId: "foreign-turn",
                  phase: "synthesis",
                }),
              ],
            );
            await admin.query(
              "UPDATE nora_runtime.missions SET lease_until=now()-interval '1 second' WHERE id=$1",
              [m.id],
            );
            const second = await store.claim("lease-second", 1, 30);
            assert(second);
            assert.equal(second.mission.id, m.id);
            assert.equal(second.mission.attempt, 2);
            assert.deepEqual(second.checkpoint, cp);
            await assert.rejects(() => store.checkpoint(first, cp), {
              code: "LEASE_LOST",
            });
            await store.finish(second, {
              status: "failed",
              errorCode: "ENGINE_FAILED",
            });
            assert.equal((await store.get(m.id)).status, "failed");
            assert.equal(await store.claim("exhausted", 1, 30), null);
          } finally {
            await reset();
          }
        },
      );
      await t.test(
        "Unknown workspace effects block further writes until reconciliation",
        async () => {
          const first = await service.submit(randomUUID(), {
            ...defaults,
            policy: "workspace-write",
          });
          const old = await store.claim("old", 2, 30);
          assert(old);
          await store.finish(old, {
            status: "needs_reconciliation",
            errorCode: "WORKER_STOPPED",
          });
          await service.submit(randomUUID(), {
            ...defaults,
            policy: "workspace-write",
          });
          assert.equal(await store.claim("next", 2, 30), null);
          const current = await store.get(first.id);
          const key = randomUUID();
          await service.reconcile(first.id, current.version, key, {
            status: "succeeded",
            result: "Existing file verified by operator",
          });
          await service.reconcile(first.id, current.version, key, {
            status: "succeeded",
            result: "Existing file verified by operator",
          });
          assert.equal((await store.get(first.id)).status, "succeeded");
          assert(await store.claim("next", 2, 30));
          await reset();
        },
      );
      await t.test(
        "Read-only retries stop at their limit and pending cancellation never executes",
        async () => {
          const m = await submit({ maxAttempts: 2 });
          const first = await store.claim("one", 1, 30);
          assert(first);
          await store.finish(first, {
            status: "failed",
            errorCode: "ENGINE_FAILED",
          });
          await delay(5);
          const second = await store.claim("two", 1, 30);
          assert(second);
          assert.equal(second.mission.attempt, 2);
          await store.finish(second, {
            status: "failed",
            errorCode: "ENGINE_FAILED",
          });
          assert.equal((await store.get(m.id)).status, "failed");
          assert.equal(await store.claim("three", 1, 30), null);
          const cancelled = await submit();
          await service.cancel(cancelled.id);
          assert.equal(await store.claim("four", 1, 30), null);
          assert.equal((await store.get(cancelled.id)).status, "cancelled");
          await reset();
        },
      );
      await t.test(
        "Events and checkpoints persist when a repository is recreated",
        async () => {
          const m = await submit();
          const claim = await store.claim("one", 1, 30);
          assert(claim);
          await store.checkpoint(claim, {
            threadId: "persisted",
            turnId: null,
            recoveryPending: true,
          });
          await store.finish(claim, {
            status: "succeeded",
            result: "persisted answer",
          });
          const restarted = createStore(pool, 1);
          assert.equal((await restarted.get(m.id)).result, "persisted answer");
          await service.submit(randomUUID(), {
            ...defaults,
            sessionId: m.sessionId,
          });
          const resumed = await restarted.claim("restored", 1, 30);
          assert(resumed);
          assert.equal(resumed.checkpoint?.recoveryPending, true);
          await restarted.checkpoint(resumed, {
            threadId: "fresh-protected",
            turnId: "confirmed",
            permissionProfile: "nora_read_only",
          });
          await restarted.finish(resumed, {
            status: "succeeded",
            result: "history restored",
          });

          const first = await restarted.events(m.id, 0, 2);
          assert.equal(first.items.length, 2);
          assert(first.nextAfter);
          assert(
            (await restarted.events(m.id, first.nextAfter, 10)).items.length >
              0,
          );
          await reset();
        },
      );
      await t.test(
        "Worker honors cancellation and does not publish an aborted answer",
        async () => {
          let started = false;
          const engine: Engine = {
            capabilities: codexCapabilities,
            async execute({ signal }) {
              started = true;
              await new Promise<void>((r) =>
                signal.addEventListener("abort", () => r(), { once: true }),
              );
              throw Error("aborted");
            },
          };
          const worker = new Worker(store, engine, workspaces, {
            capacity: 1,
            leaseSeconds: 5,
            heartbeatMs: 20,
            missionTimeoutMs: 1000,
          });
          const m = await submit();
          const task = worker.once(new AbortController().signal);
          while (!started) await delay(5);
          await store.requestCancellation(m.id);
          await task;
          assert.equal((await store.get(m.id)).status, "cancelled");
          await reset();
        },
      );
      await t.test(
        "HTTP authentication, schema, idempotency and error redaction",
        async () => {
          const token = randomUUID() + randomUUID();
          const api = buildApi(service, {
            token,
            bodyBytes: 1024,
            pageSize: 10,
            health: async () => {
              await pool.query("SELECT 1");
            },
          });
          try {
            assert.equal(
              (await api.inject({ url: "/health" })).statusCode,
              200,
            );
            assert.equal(
              (await api.inject({ url: "/v1/missions" })).statusCode,
              401,
            );
            const headers = {
              authorization: "Bearer " + token,
              "idempotency-key": randomUUID(),
            };
            assert.equal(
              (
                await api.inject({
                  method: "POST",
                  url: "/v1/missions",
                  headers,
                  payload: { ...defaults, unrecognized: true },
                })
              ).statusCode,
              400,
            );
            const created = await api.inject({
              method: "POST",
              url: "/v1/missions",
              headers,
              payload: defaults,
            });
            assert.equal(created.statusCode, 201);
            assert.equal(
              (
                await api.inject({
                  method: "POST",
                  url: "/v1/missions/" + created.json().id + "/cancel",
                  headers,
                })
              ).statusCode,
              200,
            );
            assert.equal(
              (
                await api.inject({
                  method: "POST",
                  url: "/v1/missions",
                  headers: {
                    ...headers,
                    "content-type": "application/x-www-form-urlencoded",
                  },
                  payload: "invalid=form",
                })
              ).statusCode,
              415,
            );
            const replay = await api.inject({
              method: "POST",
              url: "/v1/missions",
              headers,
              payload: defaults,
            });
            assert.equal(replay.json().id, created.json().id);
            assert.equal(
              (
                await api.inject({
                  url: "/v1/missions",
                  headers: { ...headers, origin: "https://foreign.test" },
                })
              ).statusCode,
              403,
            );
            assert.equal(
              (
                await api.inject({
                  method: "POST",
                  url: "/v1/missions",
                  headers,
                  payload: { ...defaults, prompt: "x".repeat(2048) },
                })
              ).statusCode,
              413,
            );
            assert.equal(
              (
                await api.inject({
                  url: "/v1/missions/" + randomUUID(),
                  headers,
                })
              ).statusCode,
              404,
            );
            assert.equal(
              (await api.inject({ url: "/v1/capabilities", headers })).json()
                .engine.nativeSubagents,
              false,
            );
          } finally {
            await api.close();
          }
          await reset();
        },
      );
    } finally {
      await pool.end();
      await admin.end();
      await rm(folder, { recursive: true, force: true });
    }
  },
);
