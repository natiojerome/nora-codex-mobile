import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import { z } from "zod";
import { registerResumeConversations } from "../server/interfaces/http/resume-conversations.js";
import { ImportFailure } from "../server/contracts/conversation-import.js";
test("Resume HTTP: strict client intent, source/project validation, canonical receipt after lost response and no seed replay", async () => {
  const app = Fastify(),
    id = randomUUID(),
    owner = randomUUID(),
    local = randomUUID();
  const messages = [
    {
      id: randomUUID(),
      sequence: 1,
      role: "user",
      state: "completed",
      content: "Context",
      createdAt: new Date().toISOString(),
      attachments: [],
    },
  ];
  let receipt: { sessionId: string; deleted: boolean } | null = null,
    version = 1,
    posts = 0,
    fail = true;
  const remoteCalls: string[] = [];
  app.setErrorHandler((e, _, res) =>
    res
      .code(
        e instanceof z.ZodError ? 400 : e instanceof ImportFailure ? 409 : 503,
      )
      .send({
        error: { code: e instanceof ImportFailure ? e.code : "UNAVAILABLE" },
      }),
  );
  const guard = registerResumeConversations(app, {
    owner: () => owner,
    personal: async () => "demo",
    data: {
      status: async () => ({ services: [] }),
      call: async (method) => {
        remoteCalls.push(method);
        if (method === "conversations_get")
          return {
            id,
            title: "Source",
            version,
            lastSequence: 1,
            status: "active",
            projectRef: null,
            lastTurn: null,
          };
        if (method === "conversations_messages")
          return { items: messages, throughSequence: 1, nextAfter: null };
        throw Error("Unexpected remote mutation");
      },
    },
    setup: {
      status: async () =>
        ({
          profile: { provider: "chatgpt", model: "local-model", effort: "low" },
          ready: true,
        }) as never,
      models: async () => [],
      login: async () => ({}),
      cancel: async () => ({}),
      key: async () => ({}),
      save: async () => {
        throw Error("not used");
      },
    },
    api: async (method, path, body) => {
      if (path.startsWith("/v1/conversation-import-state/")) return null;
      if (method === "GET") return receipt;
      posts++;
      const b = body as {
        history: { through: number };
        engine: { model: string };
        binding: { workspace: string };
      };
      assert.equal(b.history.through, 1);
      assert.equal(b.engine.model, "local-model");
      assert.equal(b.binding.workspace, "demo");
      receipt = { sessionId: local, deleted: false };
      if (fail) {
        fail = false;
        throw Error("lost local commit response");
      }
      return receipt;
    },
  });
  try {
    const path = "/ui/shared-conversations/" + id + "/resume";
    assert.equal((await app.inject({ url: path })).json().messages, 1);
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: path,
          payload: { version: 1, through: 1, accountId: randomUUID() },
        })
      ).statusCode,
      400,
    );
    version = 2;
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: path,
          payload: { version: 1, through: 1 },
        })
      ).json().error.code,
      "IMPORT_SOURCE_CHANGED",
    );
    assert.equal(posts, 0);
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: path,
          payload: { version: 2, through: 1 },
        })
      ).statusCode,
      503,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: path,
          payload: { version: 2, through: 1 },
        })
      ).json().sessionId,
      local,
    );
    assert.equal(posts, 1);
    assert(
      remoteCalls.every((m) =>
        ["conversations_get", "conversations_messages"].includes(m),
      ),
    );
    await guard(randomUUID(), randomUUID());
  } finally {
    await app.close();
  }
});
