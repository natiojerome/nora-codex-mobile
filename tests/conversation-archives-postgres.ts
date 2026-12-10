import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
import { PostgresProfilePreferences } from "../server/modules/storage/postgres/profile-preferences.js";
import { createStore } from "../server/modules/storage/postgres/store.js";
import { Missions } from "../server/application/missions.js";
import { buildApi } from "../server/interfaces/http/api.js";
import { codexCapabilities } from "../server/modules/engines/codex/engine.js";
export async function qualifyConversationArchives(
  admin: Pool,
  pool: Pool,
  workspaces: ConstructorParameters<typeof Missions>[1],
) {
  const a = randomUUID(),
    b = randomUUID(),
    old = [randomUUID(), randomUUID()],
    active = Array.from({ length: 60 }, () => randomUUID()),
    scope = new RequestProfile(),
    scoped = profilePool(pool, scope),
    store = createStore(scoped, 1),
    prefs = new PostgresProfilePreferences(scoped),
    service = new Missions(
      store,
      workspaces,
      { maxAttempts: 3, allowWorkspaceWrite: true },
      codexCapabilities,
    );
  const inside = <T>(owner: string, work: () => Promise<T>) =>
    new Promise<T>((resolve, reject) =>
      scope.run(owner, () => {
        void work().then(resolve, reject);
      }),
    );
  await admin.query(
    "INSERT INTO nora_runtime.sessions(id,workspace,title,profile_id,updated_at) SELECT unnest($1::uuid[]),'one','Active conversation',$2,now()",
    [active, a],
  );
  await admin.query(
    "INSERT INTO nora_runtime.missions(id,session_id,workspace,prompt,policy,max_attempts,status) SELECT gen_random_uuid(),id,'one','Active message','read-only',1,'succeeded' FROM nora_runtime.sessions WHERE id=ANY($1::uuid[])",
    [active],
  );
  await admin.query(
    "INSERT INTO nora_runtime.sessions(id,workspace,title,profile_id,updated_at) SELECT unnest($1::uuid[]),'one','Old empty archived conversation',$2,'2001-01-01'",
    [old, a],
  );
  for (const id of old)
    await inside(a, () =>
      prefs.apply(a, randomUUID(), { type: "archive", id, archived: true }),
    );
  const api = buildApi(service, {
    profileScope: scope,
    preferences: prefs,
    token: "archive-fixture-token-for-disposable-qa-only",
    bodyBytes: 65536,
    pageSize: 10,
    health: async () => {},
  });
  const headers = {
    authorization: "Bearer archive-fixture-token-for-disposable-qa-only",
    "x-nora-profile": a,
  };
  try {
    const recent = await inside(a, () => service.sessions(undefined, 10));
    assert.equal(recent.items.length, 10);
    assert.ok(recent.items.every((s) => !old.includes(s.id as any)));
    const first = await inside(a, () =>
      service.sessions(undefined, 1, undefined, false, true),
    );
    assert.equal(first.items.length, 1);
    assert.ok(old.includes(first.items[0]!.id as any));
    assert.ok(first.nextAfter);
    const second = await inside(a, () =>
      service.sessions(first.nextAfter!, 1, undefined, false, true),
    );
    assert.equal(second.items.length, 1);
    assert.notEqual(first.items[0]!.id, second.items[0]!.id);
    assert.equal(second.nextAfter, null);
    assert.equal(
      (
        await inside(b, () =>
          service.sessions(undefined, 10, undefined, false, true),
        )
      ).items.length,
      0,
    );
    const response = await api.inject({
      url: "/v1/sessions?archived=true",
      headers,
    });
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().items.length, 2);
    assert.ok(response.json().items.every((s: any) => s.archived));
    assert.equal(
      (await api.inject({ url: "/v1/sessions?archived=maybe", headers }))
        .statusCode,
      400,
    );
    await inside(a, () =>
      prefs.apply(a, randomUUID(), {
        type: "archive",
        id: old[0]!,
        archived: false,
      }),
    );
    assert.equal(
      (
        await inside(a, () =>
          service.sessions(undefined, 10, undefined, false, true),
        )
      ).items.length,
      1,
    );
    assert.ok(
      (
        await inside(a, () =>
          service.sessions(undefined, 100, undefined, false, false),
        )
      ).items.some((s) => s.id === old[0]),
      "An unarchived empty conversation remains reachable",
    );
    await admin.query(
      "UPDATE nora_runtime.sessions SET deleted_at=now() WHERE id=$1",
      [old[1]],
    );
    assert.equal(
      (
        await inside(a, () =>
          service.sessions(undefined, 10, undefined, false, true),
        )
      ).items.length,
      0,
    );
    assert.equal(
      (
        await inside(a, () =>
          service.sessions(undefined, 10, undefined, true, false),
        )
      ).items.length,
      1,
    );
  } finally {
    await api.close();
    await admin.query(
      "DELETE FROM nora_runtime.missions WHERE session_id=ANY($1::uuid[])",
      [active],
    );
    await admin.query(
      "DELETE FROM nora_runtime.sessions WHERE id=ANY($1::uuid[])",
      [[...old, ...active]],
    );
  }
}
