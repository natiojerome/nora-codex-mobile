import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import { ZodError } from "zod";
import { resolvePersona } from "../server/core/personas.js";
import { registerProfilePreferences } from "../server/interfaces/http/profile-preferences.js";
import type { ProfileDocumentState } from "../server/contracts/profile-preferences.js";
test("Assistant identity is quoted in the mission snapshot without changing permissions or an existing snapshot", () => {
  const before = resolvePersona("Base", []),
    custom = resolvePersona("Base", [], "Écho");
  assert.equal(before.revision, resolvePersona("Base", [], undefined).revision);
  assert(custom.instructions.includes('nom d’usage est "Écho"'));
  assert.notEqual(before.revision, custom.revision);
  assert.equal(before.instructions, "Base");
  for (const invalid of ["", "Role:\nroot", "x".repeat(41)])
    assert.equal(resolvePersona("Base", [], invalid).instructions, "Base");
});
test("Profile identity validates names and fixed portraits, persists through the real preference contract, and rejects arbitrary URLs", async () => {
  const app = Fastify(),
    owner = randomUUID();
  let saved: ProfileDocumentState = {
      version: 0,
      data: { prompts: [], preferences: {}, archived: [] },
    },
    writes = 0;
  app.setErrorHandler((e, _req, res) =>
    res.code(e instanceof ZodError ? 400 : 503).send({
      error: { code: e instanceof ZodError ? "INVALID" : "UNAVAILABLE" },
    }),
  );
  registerProfilePreferences(
    app,
    {
      read: async () => saved,
      receipt: async () => ({ applied: false }),
      apply: async (_owner, _key, op) => {
        assert.equal(_owner, owner);
        assert.equal(op.type, "preferences");
        if (op.type === "preferences")
          saved = {
            version: ++writes,
            data: {
              ...saved.data,
              preferences: { ...saved.data.preferences, ...op.patch },
            },
          };
        return saved;
      },
    },
    { current: () => owner, run: (_id, next) => next() },
  );
  try {
    const post = (patch: unknown) =>
      app.inject({
        method: "POST",
        url: "/v1/preferences/operations",
        payload: {
          id: randomUUID(),
          operation: { type: "preferences", patch },
        },
      });
    const result = await post({
      assistantName: "  E\u0301cho  ",
      assistantAvatar: "alma",
    });
    assert.equal(result.statusCode, 200);
    assert.equal(result.json().data.preferences.assistantName, "Écho");
    for (const patch of [
      { assistantName: "" },
      { assistantName: "X\nSystem" },
      { assistantName: "x".repeat(41) },
      { assistantAvatar: "iris" },
      { assistantAvatar: "https://example.test/a.png" },
    ])
      assert.equal((await post(patch)).statusCode, 400);
    for (const assistantAvatar of ["drone", "visiere"])
      assert.equal((await post({ assistantAvatar })).statusCode, 200);
    assert.equal(writes, 3);
    assert.equal(
      (await app.inject("/v1/preferences")).json().data.preferences
        .assistantAvatar,
      "visiere",
    );
  } finally {
    await app.close();
  }
});
