import { WorkspaceFiles } from "../server/application/workspace-files.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { randomBytes, createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
test("Browser access: one-use tickets, persistent sessions, logout and origin boundary", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "neo-web-auth-"));
  const auth = new BrowserAuth(folder);
  await auth.init();
  const ticket = randomBytes(32).toString("hex");
  const file = path.join(
    folder,
    "tickets",
    createHash("sha256").update(ticket).digest("hex"),
  );
  await writeFile(file, JSON.stringify({ expiresAt: Date.now() + 60000 }), {
    mode: 0o600,
  });
  let calls = 0;
  const upstream = http.createServer((req, res) => {
    calls++;
    assert.equal(req.headers.authorization, "Bearer " + "x".repeat(40));
    assert.equal(req.headers.origin, undefined);
    assert.equal(req.headers.cookie, undefined);
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ items: [], nextAfter: null }));
  });
  await new Promise<void>((resolve) =>
    upstream.listen(0, "127.0.0.1", resolve),
  );
  const addr = upstream.address();
  if (!addr || typeof addr === "string") throw Error("Test server missing");
  const app = buildBrowser({
    workspaceFiles: new WorkspaceFiles(
      { session: async () => ({ workspace: "demo" }) as never },
      {
        read: async () => ({
          kind: "directory",
          path: "",
          parent: null,
          entries: [],
          truncated: false,
        }),
      },
    ),
    origin: "https://dev.natio.re",
    auth,
    apiToken: "x".repeat(40),
    apiOrigin: `http://127.0.0.1:${addr.port}`,
  });
  try {
    assert.equal(
      (await app.inject({ method: "GET", url: "/ui/missions" })).statusCode,
      401,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/session",
          payload: { ticket },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/session",
          headers: { origin: "https://evil.example" },
          payload: { ticket },
        })
      ).statusCode,
      403,
    );
    const results = await Promise.all(
      [1, 2].map(() =>
        app.inject({
          method: "POST",
          url: "/ui/session",
          headers: { origin: "https://dev.natio.re" },
          payload: { ticket },
        }),
      ),
    );
    assert.deepEqual(results.map((r) => r.statusCode).sort(), [200, 401]);
    const cookie = String(
      results.find((r) => r.statusCode === 200)!.headers["set-cookie"],
    );
    assert.match(cookie, /Secure; HttpOnly; SameSite=Strict/);
    const session = auth.token(cookie);
    assert.ok(session);
    assert.equal(await new BrowserAuth(folder).valid(session), true);
    const filesPath =
      "/ui/sessions/10000000-0000-4000-8000-000000000001/files?path=report.pdf";
    assert.equal((await app.inject({ url: filesPath })).statusCode, 401);
    assert.equal(
      (
        await app.inject({
          url: filesPath,
          headers: { cookie, origin: "https://evil.example" },
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (await app.inject({ url: filesPath, headers: { cookie } })).statusCode,
      200,
    );

    assert.equal(
      (await app.inject({ url: "/ui/missions", headers: { cookie } }))
        .statusCode,
      200,
    );
    assert.equal(calls, 1);
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/missions",
          headers: { cookie, origin: "https://evil.example" },
          payload: {},
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/logout",
          headers: { cookie, origin: "https://dev.natio.re" },
        })
      ).statusCode,
      200,
    );
    assert.equal(await auth.valid(session), false);
    assert.equal(
      (await app.inject({ url: "/ui/missions", headers: { cookie } }))
        .statusCode,
      401,
    );
  } finally {
    await app.close();
    await new Promise<void>((resolve) => upstream.close(() => resolve()));
    await rm(folder, { recursive: true, force: true });
  }
});
test("Browser state refuses shared permissions", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "neo-perms-"));
  try {
    await mkdir(path.join(folder, "sessions"), { mode: 0o755 });
    await assert.rejects(new BrowserAuth(folder).init());
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
