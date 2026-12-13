import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { readLocalMcpCatalog } from "../server/modules/mcp-connections/local-catalog.js";
import { BrowserAuth } from "../server/interfaces/http/browser-auth.js";
import { buildBrowser } from "../server/interfaces/http/browser.js";
test("Three local administration catalogues match standard MCP tools/list without credentials", async () => {
  const catalog = await readLocalMcpCatalog(),
    module = catalog.items[0]!;
  assert.equal(catalog.discovery, "build-tools-list");
  assert.equal(module.id, "local:caddy");
  assert.equal(module.exposed, false);
  assert.equal(module.status, "not_exposed");
  for (const module of catalog.items) {
    const transport = new StdioClientTransport({
        command: process.execPath,
        args: [path.resolve("dist/native-admin/stdio.mjs"), "--catalog"],
        env: { NORA_ADMIN_RESOURCE: module.resource },
        stderr: "pipe",
      }),
      client = new Client({ name: "catalog-qualification", version: "1" });
    try {
      await client.connect(transport);
      const tools = (await client.listTools()).tools;
      assert.deepEqual(
        module.toolDetails.map(({ digest: _digest, ...tool }) => tool),
        tools.map((t) => ({
          name: t.name,
          description: t.description ?? "",
          readOnly: t.annotations?.readOnlyHint === true,
          inputSchema: t.inputSchema,
        })),
      );
      assert.deepEqual(
        module.toolDetails.map((t) => t.name),
        [
          "admin_read",
          "admin_plan",
          "admin_apply",
          "admin_operation_get",
          "admin_rollback",
        ],
      );
      assert.equal(module.toolDetails.filter((t) => t.readOnly).length, 3);
      assert.equal(module.serverName, client.getServerVersion()?.name);
      assert(!JSON.stringify(catalog).includes("/etc/"));
      assert(module.toolDetails.every((t) => /^[a-f0-9]{64}$/.test(t.digest)));
    } finally {
      await client.close();
      await transport.close();
    }
  }
  assert.equal(catalog.items.length, 3);
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-local-catalog-"));
  try {
    const file = pathToFileURL(path.join(dir, "catalog.json"));
    await writeFile(
      file,
      JSON.stringify({
        ...catalog,
        items: [{ ...module, status: "connected", exposed: true }],
      }),
    );
    await assert.rejects(() => readLocalMcpCatalog(file));
    await assert.rejects(() =>
      readLocalMcpCatalog(pathToFileURL(path.join(dir, "missing"))),
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("Local MCP inventory is authenticated, origin checked, read only and reports unavailable separately", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nora-local-mcp-http-")),
    auth = new BrowserAuth(dir);
  await auth.init();
  const owner = { id: randomUUID(), email: "fixture@example.test" };
  let fail = false;
  const app = buildBrowser({
    origin: "https://nora.test",
    auth,
    apiToken: "unused-local-catalog-token",
    apiOrigin: "http://127.0.0.1:1",
    localMcps: async () => {
      if (fail) throw Error("private-error-must-not-leak");
      return readLocalMcpCatalog();
    },
    accounts: {
      state: () => ({
        required: true,
        configured: true,
        server: "https://mcp.test",
        account: owner,
      }),
      connect: async () => {
        throw Error("No login");
      },
      cancel: () => {},
      start: async () => {
        throw Error("No login");
      },
      poll: async () => {
        throw Error("No login");
      },
    },
  });
  try {
    assert.equal(
      (await app.inject({ method: "GET", url: "/ui/mcp/local" })).statusCode,
      401,
    );
    const cookie = auth.cookie(await auth.issue(owner.id));
    assert.equal(
      (
        await app.inject({
          method: "GET",
          url: "/ui/mcp/local",
          headers: { cookie, origin: "https://evil.test" },
        })
      ).statusCode,
      403,
    );
    const r = await app.inject({
      method: "GET",
      url: "/ui/mcp/local",
      headers: { cookie },
    });
    assert.equal(r.statusCode, 200);
    assert.equal(r.headers["cache-control"], "no-store");
    assert.equal(r.json().items[0].toolDetails.length, 5);
    assert.equal(
      (
        await app.inject({
          method: "POST",
          url: "/ui/mcp/local",
          headers: { cookie, origin: "https://nora.test" },
          payload: { tool: "proxy_status" },
        })
      ).statusCode,
      404,
    );
    fail = true;
    const bad = await app.inject({
      method: "GET",
      url: "/ui/mcp/local",
      headers: { cookie },
    });
    assert.equal(bad.statusCode, 503);
    assert.equal(bad.json().error.code, "LOCAL_MCP_UNAVAILABLE");
    assert(!bad.body.includes("private-error"));
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  }
});
