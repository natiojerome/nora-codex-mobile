import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { randomUUID } from "node:crypto";
import { McpData } from "../server/modules/mcp-connections/data/client.js";
import { DataFailure } from "../server/contracts/remote-data.js";
import { DeviceAccount } from "../server/modules/accounts/device-account.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
test("MCP data: real SDK HTTP, account isolation, opaque pagination, safe errors and no write retry", async () => {
  const tokenA = "nmc_" + "a".repeat(43),
    tokenB = "nmc_" + "b".repeat(43);
  const owners = new Map([
    [tokenA, "A"],
    [tokenB, "B"],
  ]);
  let writes = 0,
    unavailable = false;
  let catalogMode = "single";
  const server = http.createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const owner = owners.get(
      (req.headers.authorization ?? "").replace("Bearer ", ""),
    );
    if (!owner) {
      res.writeHead(401);
      res.end();
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405);
      res.end();
      return;
    }
    const message = JSON.parse(raw);
    if (message.id === undefined) {
      res.writeHead(202);
      res.end();
      return;
    }
    res.setHeader("Content-Type", "application/json");
    const result = (value: unknown) =>
      res.end(
        JSON.stringify({ jsonrpc: "2.0", id: message.id, result: value }),
      );
    if (message.method === "initialize")
      return result({
        protocolVersion: "2025-11-25",
        serverInfo: { name: "synthetic-data", version: "1" },
        capabilities: { tools: {} },
      });
    if (message.method === "tools/list") {
      if (catalogMode === "many")
        return result({
          tools: Array.from({ length: 400 }, (_, i) => ({
            name: "tool_" + i,
            inputSchema: { type: "object" },
          })),
        });
      if (catalogMode !== "single") {
        const page = Number(message.params?.cursor ?? 0);
        return result({
          tools: [{ name: "tool_" + page, inputSchema: { type: "object" } }],
          ...(catalogMode === "loop" || page < 2
            ? { nextCursor: catalogMode === "loop" ? "0" : String(page + 1) }
            : {}),
        });
      }
      return result({
        tools: [{ name: "projects_search", inputSchema: { type: "object" } }],
      });
    }
    if (message.method === "tools/call") {
      if (message.params.name === "projects_create") {
        writes++;
        if (unavailable) {
          req.socket.destroy();
          return;
        }
      }
      if (message.params.arguments.id === "missing")
        return result({
          isError: true,
          content: [{ type: "text", text: "not found" }],
          structuredContent: {
            error: { code: "NOT_FOUND", message: "safe fixture" },
          },
        });
      const value = {
        items: [{ id: owner, name: "Private " + owner }],
        nextCursor: "opaque_cursor",
        received: message.params.arguments,
      };
      return result({
        content: [{ type: "text", text: JSON.stringify(value) }],
        structuredContent: value,
      });
    }
    res.writeHead(400);
    res.end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const address = server.address();
  if (!address || typeof address === "string") throw Error("No address");
  const origin = "http://127.0.0.1:" + address.port;
  const a = new McpData(
    (name) => ({ url: origin + "/" + name, token: tokenA }),
    origin,
    fetch,
  );
  const b = new McpData(
    (name) => ({ url: origin + "/" + name, token: tokenB }),
    origin,
    fetch,
  );
  try {
    const [left, right] = await Promise.all([
      a.call("projects_search", { cursor: "opaque_cursor" }),
      b.call("projects_search", {}),
    ]);
    assert.equal((left.items as { id: string }[])[0]?.id, "A");
    assert.equal((right.items as { id: string }[])[0]?.id, "B");
    assert.equal((left.received as { cursor: string }).cursor, "opaque_cursor");
    assert(!JSON.stringify(left).includes(tokenA));
    const status = await a.status();
    assert.deepEqual(status.services.map((s) => s.id).sort(), [
      "conversations",
      "library",
      "memory",
      "projects",
      "vault",
      "wallets",
    ]);
    assert(status.services.every((s) => s.connected && s.tools === 1));
    catalogMode = "pages";
    const paged = await a.status();
    assert(paged.services.every((s) => s.tools === 3 && !s.truncated));
    assert.deepEqual(
      paged.services[0]?.toolDetails?.map((t) => t.name),
      ["tool_0", "tool_1", "tool_2"],
    );
    catalogMode = "loop";
    const loop = await a.status();
    assert(loop.services.every((s) => s.tools === 1 && s.truncated));
    catalogMode = "many";
    const many = await a.status();
    assert(many.services.every((s) => s.tools === 300 && s.truncated));
    catalogMode = "single";
    assert.equal(writes, 0);
    await assert.rejects(
      () => a.call("projects_overview", { id: "missing" }),
      (e) => e instanceof DataFailure && e.code === "DATA_NOT_FOUND",
    );
    owners.delete(tokenA);
    await assert.rejects(
      () => a.call("projects_search", {}),
      (e) => e instanceof DataFailure && e.code === "DATA_AUTH_REQUIRED",
    );
    owners.set(tokenA, "A");
    unavailable = true;
    await assert.rejects(
      () =>
        a.call("projects_create", {
          name: "synthetic",
          operationId: randomUUID(),
        }),
      (e) => e instanceof DataFailure && e.code === "DATA_OUTCOME_UNKNOWN",
    );
    assert.equal(writes, 1);
    const malicious = new McpData(
      () => ({ url: "https://untrusted.invalid/projects", token: tokenA }),
      origin,
    );
    await assert.rejects(
      () => malicious.call("projects_search", {}),
      (e) => e instanceof DataFailure && e.code === "DATA_INVALID",
    );
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
});
test("Conversations access: explicit same-owner reauthentication, distinct key, old credentials preserved", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-data-account-"));
  const owner = { id: randomUUID(), email: "fixture@example.test" };
  const origin = "https://mcp.example.test",
    secret = "nmc_" + "s".repeat(43);
  const services = Object.fromEntries(
    ["memory", "projects", "vault"].map((n) => [
      n,
      { url: origin + "/" + n, token: "nmc_" + n[0]!.repeat(43) },
    ]),
  );
  const data = {
    version: 1,
    installationId: randomUUID(),
    server: origin,
    account: owner,
    services,
  };
  await writeFile(
    path.join(folder, "installation.json"),
    JSON.stringify(data),
    { mode: 0o600 },
  );
  let issued = 0,
    closed = 0,
    wrong = false;
  const transport: typeof fetch = async (input, init) => {
    const endpoint = new URL(String(input)).pathname;
    if (endpoint === "/api/auth/login")
      return new Response("{}", {
        headers: {
          "set-cookie":
            "__Host-nora_session=" + "c".repeat(43) + "; Secure; HttpOnly",
        },
      });
    if (endpoint === "/api/me")
      return Response.json({
        user_id: wrong ? randomUUID() : owner.id,
        email: owner.email,
      });
    if (endpoint === "/api/services")
      return Response.json({
        items: [
          {
            id: randomUUID(),
            slug: "conversations",
            route: "/conversations",
            status: "active",
          },
        ],
      });
    if (endpoint === "/api/keys") {
      issued++;
      assert.equal(
        JSON.parse(String(init?.body)).label,
        "Nora conversations " + data.installationId,
      );
      return Response.json({ id: randomUUID(), token: secret });
    }
    if (endpoint === "/api/auth/logout") {
      closed++;
      return Response.json({ ok: true });
    }
    throw Error("Unexpected request; existing grants must not rotate");
  };
  try {
    const account = new DeviceAccount(folder, origin, transport);
    await account.init();
    assert.equal(account.credential("conversations"), null);
    wrong = true;
    assert.equal(
      (await account.connectHistory("synthetic password")).status,
      "wrong_account",
    );
    assert.equal(issued, 0);
    wrong = false;
    assert.equal(
      (await account.connectHistory("synthetic password")).status,
      "connected",
    );
    assert.equal(issued, 1);
    assert.equal(
      (await account.connectHistory("synthetic password")).status,
      "connected",
    );
    assert.equal(issued, 1);
    const saved = JSON.parse(
      await readFile(path.join(folder, "installation.json"), "utf8"),
    );
    for (const name of ["memory", "projects", "vault"])
      assert.deepEqual(saved.services[name], services[name]);
    assert.equal(account.credential("conversations")?.token, secret);
    assert(!JSON.stringify(account.state()).includes(secret));
    assert.equal(closed, 2);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
test("Data gateway: owner cookie and origin required, no arbitrary tool proxy, versions mandatory", async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-data-web-")),
    owner = { id: randomUUID(), email: "fixture@example.test" };
  const auth = new BrowserAuth(folder);
  await auth.init();
  const cookie = auth.cookie(await auth.issue(owner.id));
  let calls = 0;
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    apiOrigin: "http://127.0.0.1:1",
    apiToken: "synthetic",
    accounts: {
      state: () => ({
        required: true,
        configured: true,
        server: "https://mcp.example.test",
        account: owner,
      }),
      connect: async () => ({ status: "unavailable" }),
      start: async () => {
        throw Error();
      },
      poll: async () => ({ status: "expired" }),
      cancel: () => {},
    },
    remoteData: {
      status: async () => ({ services: [] }),
      call: async (method, args) => {
        calls++;
        return { method, args };
      },
    },
  });
  try {
    assert.equal((await app.inject({ url: "/ui/projects" })).statusCode, 401);
    assert.equal(
      (
        await app.inject({
          url: "/ui/projects",
          headers: { cookie: auth.cookie(await auth.issue(randomUUID())) },
        })
      ).statusCode,
      401,
    );
    assert.equal(
      (
        await app.inject({
          url: "/ui/projects?cursor=opaque_cursor",
          headers: { cookie },
        })
      ).statusCode,
      200,
    );
    const id = randomUUID(),
      payload = {
        name: "Synthetic",
        objective: "Verify",
        operationId: randomUUID(),
      };
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/projects",
          headers: { cookie, origin: "https://wrong.invalid" },
          payload,
        })
      ).statusCode,
      403,
    );
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/projects",
          headers: { cookie, origin: "https://nora.test" },
          payload: { ...payload, url: "https://bad.invalid" },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await app.inject({
          method: "PATCH",
          url: "/ui/projects/" + id,
          headers: { cookie, origin: "https://nora.test" },
          payload: { name: "Changed" },
        })
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await app.inject({
          method: "PATCH",
          url: "/ui/projects/" + id,
          headers: { cookie, origin: "https://nora.test" },
          payload: { name: "Changed", expectedVersion: 1 },
        })
      ).statusCode,
      200,
    );
    assert.equal(calls, 2);
  } finally {
    await app.close();
    await rm(folder, { recursive: true, force: true });
  }
});

test("MCP reply size is bounded before parsing an untrusted history response", async () => {
  const data = new McpData(
    () => ({
      url: "https://mcps.natio.re/projects",
      token: "nmc_" + "x".repeat(43),
    }),
    "https://mcps.natio.re",
    async () => new Response("x".repeat(4 * 1024 * 1024 + 1)),
  );
  await assert.rejects(
    () => data.call("projects_search", {}),
    (e) => e instanceof DataFailure && e.code === "DATA_INVALID",
  );
});
