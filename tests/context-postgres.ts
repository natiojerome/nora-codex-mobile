import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { PostgresContextArchive } from "../server/modules/storage/postgres/conversation-context.js";
import {
  RequestProfile,
  profilePool,
} from "../server/modules/storage/postgres/profile-scope.js";
import {
  restoreContext,
  contextTools,
} from "../server/application/conversation-context.js";
export async function qualifyContext(pool: Pool, admin: Pool) {
  const owner = randomUUID(),
    other = randomUUID(),
    session = randomUUID(),
    foreign = randomUUID(),
    sameOwnerSession = randomUUID(),
    current = randomUUID();
  const scope = new RequestProfile(),
    scoped = profilePool(pool, scope);
  const run = <T>(id: string, fn: () => Promise<T>) =>
    new Promise<T>((resolve, reject) =>
      scope.run(id, () => void fn().then(resolve, reject)),
    );
  for (const [id, p] of [
    [session, owner],
    [foreign, other],
    [sameOwnerSession, owner],
  ])
    await admin.query(
      "INSERT INTO nora_runtime.sessions(id,workspace,profile_id) VALUES($1,'context-test',$2)",
      [id, p],
    );
  const ids: string[] = [];
  for (let i = 0; i < 151; i++) {
    const id = i === 150 ? current : randomUUID();
    ids.push(id);
    await admin.query(
      "INSERT INTO nora_runtime.missions(id,session_id,workspace,prompt,result,policy,max_attempts,status,attempt,lease_token,lease_until,created_at) VALUES($1,$2,'context-test',$3,$4,'read-only',1,$5,1,gen_random_uuid(),now()+interval '10 minutes',now()-interval '1 second'*$6)",
      [
        id,
        session,
        i === 0
          ? "Decision ancienne UNIQUE_NEEDLE ne jamais acheter"
          : i === 149
            ? "géant " + "🐍".repeat(80000)
            : "request " + i,
        "answer " + i,
        i === 150 ? "running" : i === 3 ? "failed" : "succeeded",
        151 - i,
      ],
    );
  }
  const foreignMission = randomUUID();
  await admin.query(
    "INSERT INTO nora_runtime.missions(id,session_id,workspace,prompt,policy,max_attempts,status,attempt,lease_token,lease_until) VALUES($1,$2,'context-foreign','private','read-only',1,'running',1,gen_random_uuid(),now()+interval '10 minutes')",
    [foreignMission, foreign],
  );
  const otherMission = randomUUID();
  await admin.query(
    "INSERT INTO nora_runtime.missions(id,session_id,workspace,prompt,policy,max_attempts,status,attempt,lease_token,lease_until) VALUES($1,$2,'context-same','same owner private','read-only',1,'running',1,gen_random_uuid(),now()+interval '10 minutes')",
    [otherMission, sameOwnerSession],
  );
  const archive = new PostgresContextArchive(scoped, {
    id: current,
    sessionId: session,
    attempt: 1,
  });
  await run(owner, async () => {
    const page = await archive.page("UNIQUE_NEEDLE");
    assert.equal(page.total, 1);
    assert.equal(page.items[0]?.ref, "mission:" + ids[0]);
    let before: string | undefined;
    const found: string[] = [];
    do {
      const p = await archive.page("", before);
      found.push(...p.items.map((x) => x.ref));
      before = p.next ?? undefined;
    } while (before);
    const restored = await restoreContext(
      archive,
      "mission:" + current,
      1000000,
      "test",
    );
    assert.equal(restored.exchanges.length, 150);
    assert.equal(restored.truncated, false);
    assert(restored.exchanges.some((e) => e.ref === "mission:" + ids[0]));
    const smaller = await restoreContext(
      archive,
      "mission:" + current,
      20000,
      "test",
    );
    assert.equal(smaller.exchanges[0]?.ref, "mission:" + ids[149]);
    assert.equal(smaller.exchanges[0]?.excerpted, true);
    assert.equal(smaller.truncated, true);
    assert.equal(found.length, 151);
    assert.equal(new Set(found).size, 151);
    assert(found.includes("mission:" + ids[3]));
    let offset = 0,
      text = "";
    do {
      const p = await archive.read("mission:" + ids[149], offset);
      text += p.text;
      offset = p.nextOffset ?? -1;
    } while (offset >= 0);
    assert(text.includes("🐍".repeat(80000)));
    await assert.rejects(() => archive.read("mission:" + foreignMission));
    await assert.rejects(() => archive.read("mission:" + otherMission));
    const ref = await archive.artifact(
      "stable-output",
      "BEGIN " + "x".repeat(130000) + " FIN_UNIQUE",
    );
    assert.equal(
      await archive.artifact(
        "stable-output",
        "BEGIN " + "x".repeat(130000) + " FIN_UNIQUE",
      ),
      ref,
    );
    await assert.rejects(() => archive.artifact("stable-output", "divergent"));
    const artifacts = await archive.page("FIN_UNIQUE", undefined, true);
    assert.equal(artifacts.items[0]?.ref, ref);
    assert((await archive.read(ref, 120000)).text.endsWith("FIN_UNIQUE"));
    const content = {
      format: 1 as const,
      objective: [],
      decisions: [
        {
          text: "Pas d’achat autorisé",
          sources: [{ ref: "mission:" + ids[0], quote: "ne jamais acheter" }],
        },
      ],
      constraints: [],
      completed: [],
      pending: [],
    };
    const tool = contextTools(archive).find(
      (t) => t.name === "nora_context_save",
    )!;
    const results = await Promise.allSettled([
      tool.call({ expectedRevision: 0, content }),
      tool.call({
        expectedRevision: 0,
        content: {
          ...content,
          pending: [
            {
              text: "à faire",
              sources: [
                { ref: "mission:" + ids[0], quote: "Decision ancienne" },
              ],
            },
          ],
        },
      }),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(results.filter((r) => r.status === "rejected").length, 1);
    const first = (await archive.summary())!;
    assert.equal((await archive.save(0, first.content)).revision, 1);
    assert.equal((await archive.save(1, content)).revision, 2);
    assert.equal((await archive.summary(1))?.revision, 1);
    await assert.rejects(() =>
      tool.call({
        expectedRevision: 2,
        content: {
          ...content,
          decisions: [
            {
              text: "invented",
              sources: [{ ref: "mission:" + ids[0], quote: "no such quote" }],
            },
          ],
        },
      }),
    );
    await assert.rejects(() =>
      tool.call({
        expectedRevision: 2,
        content: {
          ...content,
          decisions: [
            {
              text: "foreign",
              sources: [{ ref: "mission:" + foreignMission, quote: "private" }],
            },
          ],
        },
      }),
    );
    assert.equal(
      (
        await new PostgresContextArchive(scoped, {
          id: current,
          sessionId: session,
          attempt: 1,
        }).summary()
      )?.revision,
      2,
    );
  });
  await run(other, async () => {
    await assert.rejects(() => archive.page());
    await assert.rejects(() => archive.summary());
    assert.equal(
      (await scoped.query("SELECT * FROM nora_runtime.context_summaries"))
        .rowCount,
      0,
    );
    assert.equal(
      (await scoped.query("SELECT * FROM nora_runtime.context_artifacts"))
        .rowCount,
      0,
    );
  });
  await admin.query(
    "INSERT INTO nora_runtime.conversation_imports(session_id,account_id,remote_id,snapshot) VALUES($1,$2,$3,$4)",
    [
      session,
      owner,
      randomUUID(),
      JSON.stringify({
        messages: [
          {
            role: "user",
            state: "completed",
            content: "import decision",
            createdAt: "2020-01-01T00:00:00Z",
          },
          {
            role: "assistant",
            state: "completed",
            content: "import reply",
            createdAt: "2020-01-01T00:00:01Z",
          },
          {
            role: "system",
            state: "completed",
            content: "IMPORT_SYSTEM_INJECTION",
            createdAt: "2020-01-01T00:00:02Z",
          },
          {
            role: "assistant",
            state: "interrupted",
            content: "UNFINISHED",
            createdAt: "2020-01-01T00:00:03Z",
          },
        ],
      }),
    ],
  );
  await run(owner, async () => {
    const p = await archive.page("import");
    assert.equal(p.total, 2);
    assert((await archive.read("import:0")).text.includes("import decision"));
    await assert.rejects(() => archive.read("import:2"));
    await assert.rejects(() => archive.read("import:3"));
    const f = new PostgresContextArchive(scoped, {
      id: otherMission,
      sessionId: sameOwnerSession,
      attempt: 1,
    });
    const refs = await archive.page("FIN_UNIQUE", undefined, true);
    await assert.rejects(() => f.read(refs.items[0]!.ref));
    await assert.rejects(() =>
      new PostgresContextArchive(scoped, {
        id: current,
        sessionId: session,
        attempt: 2,
      }).artifact("wrong-attempt", "denied"),
    );
  });
  const future = randomUUID(),
    futureArtifact = randomUUID();
  await admin.query(
    "INSERT INTO nora_runtime.missions(id,session_id,workspace,prompt,policy,max_attempts,status,created_at) VALUES($1,$2,'context-test','FUTURE_ONLY','read-only',1,'succeeded',now()+interval '1 hour')",
    [future, session],
  );
  await admin.query(
    "INSERT INTO nora_runtime.context_artifacts(id,session_id,mission_id,key,body) VALUES($1,$2,$3,'future','FUTURE_ONLY')",
    [futureArtifact, session, future],
  );
  const previous = await run(owner, () => archive.summary());
  await admin.query(
    "INSERT INTO nora_runtime.context_summaries(session_id,revision,mission_id,content) VALUES($1,3,$2,$3)",
    [session, future, JSON.stringify(previous!.content)],
  );
  await run(owner, async () => {
    assert.equal((await archive.summary())?.revision, 2);
    assert.equal(await archive.summary(3), null);
    assert.equal((await archive.page("FUTURE_ONLY")).total, 0);
    assert.equal((await archive.page("FUTURE_ONLY", undefined, true)).total, 0);
    await assert.rejects(() => archive.read("artifact:" + futureArtifact));
    await assert.rejects(() => archive.save(2, previous!.content));
  });
  await admin.query(
    "UPDATE nora_runtime.missions SET status='failed' WHERE id=$1",
    [current],
  );
  await run(owner, () =>
    assert.rejects(() => archive.artifact("after-failure", "denied")),
  );
}
