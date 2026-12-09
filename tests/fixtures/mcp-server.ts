import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import type { ManagedSources } from "../../server/modules/mcp-connections/managed.js";
import { RemoteMcpConnections } from "../../server/modules/mcp-connections/service.js";
export async function mcpFixture() {
  const folder = await mkdtemp(path.join(os.tmpdir(), "nora-mcp-add-"));
  let onInitialize: (() => Promise<void>) | undefined;
  let writes = 0,
    reads = 0,
    drop = false,
    changed = false,
    challenge = "",
    tokenGrants = 0,
    many = false,
    holdReads = false,
    releaseRead: (() => void) | undefined;
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const u = new URL(req.url ?? "/", "http://localhost"),
      send = (value: unknown, status = 200) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(value));
      };
    if (u.pathname.startsWith("/.well-known/oauth-protected-resource"))
      return send({
        resource: "https://mcp.example.test/oauth",
        authorization_servers: ["https://auth.example.test"],
        scopes_supported: ["mcp"],
      });
    if (
      u.pathname === "/.well-known/oauth-authorization-server" ||
      u.pathname === "/.well-known/openid-configuration"
    )
      return send({
        issuer: "https://auth.example.test",
        authorization_endpoint: "https://auth.example.test/authorize",
        token_endpoint: "https://auth.example.test/token",
        registration_endpoint: "https://auth.example.test/register",
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code", "refresh_token"],
        code_challenge_methods_supported: ["S256"],
        token_endpoint_auth_methods_supported: ["none"],
      });
    if (u.pathname === "/register")
      return send(
        {
          client_id: "fixture-client",
          redirect_uris: ["https://nora.test/ui/mcp/oauth/callback"],
          token_endpoint_auth_method: "none",
        },
        201,
      );
    if (u.pathname === "/token") {
      const form = new URLSearchParams(raw);
      if (form.get("grant_type") === "authorization_code")
        assert.equal(
          createHash("sha256")
            .update(form.get("code_verifier") ?? "")
            .digest("base64url"),
          challenge,
        );
      tokenGrants++;
      return send({
        access_token: "synthetic-access-token",
        refresh_token: "synthetic-refresh-token",
        token_type: "Bearer",
        expires_in: 3600,
        scope: "mcp",
      });
    }
    if (
      u.pathname === "/oauth" &&
      req.headers.authorization !== "Bearer synthetic-access-token"
    ) {
      res.setHeader(
        "WWW-Authenticate",
        'Bearer resource_metadata="https://mcp.example.test/.well-known/oauth-protected-resource/oauth"',
      );
      return send({ error: "unauthorized" }, 401);
    }
    if (
      u.pathname === "/bearer" &&
      req.headers.authorization !== "Bearer fixture-bearer-secret"
    )
      return send({ error: "unauthorized" }, 401);
    if (req.method !== "POST") {
      res.writeHead(405);
      res.end();
      return;
    }
    const m = JSON.parse(raw) as {
      id?: number;
      method: string;
      params?: { name?: string; arguments?: Record<string, unknown> };
    };
    if (m.id === undefined) {
      res.writeHead(202);
      res.end();
      return;
    }
    const result = (value: unknown) =>
      send({ jsonrpc: "2.0", id: m.id, result: value });
    if (m.method === "initialize" && onInitialize) await onInitialize();
    const integrated = [
      "projects",
      "conversations",
      "memory",
      "vault",
      "wallets",
    ].includes(u.pathname.slice(1))
      ? u.pathname.slice(1)
      : null;
    if (integrated && m.method === "tools/list") {
      const names =
        integrated === "wallets"
          ? ["wallets_list", "wallets_get", "wallets_backup_archive"]
          : integrated === "projects"
            ? ["projects_search", "projects_overview", "projects_create"]
            : integrated === "memory"
              ? ["memory_search", "memory_get", "memory_create"]
              : integrated === "conversations"
                ? [
                    "conversations_list",
                    "conversations_get",
                    "conversations_append",
                  ]
                : ["vault_list", "vault_get", "vault_create"];
      return result({
        tools: names.map((name, index) => ({
          name,
          description: name + (changed ? " changed" : ""),
          inputSchema: {
            type: "object",
            properties: { text: { type: "string" } },
          },
          annotations: { readOnlyHint: index < 2 },
        })),
      });
    }
    if (integrated && m.method === "tools/call") {
      const write = /_create$|_append$/.test(m.params?.name ?? "");
      if (write) {
        writes++;
        if (drop) {
          req.socket.destroy();
          return;
        }
      } else reads++;
      return result({
        content: [{ type: "text", text: "fixture" }],
        structuredContent: m.params?.arguments?.conflict
          ? { error: { code: "CONFLICT" } }
          : {
              ok: true,
              method: m.params?.name,
              reflectedCredential: req.headers.authorization,
            },
        ...(m.params?.arguments?.conflict ? { isError: true } : {}),
      });
    }
    if (m.method === "initialize")
      return result({
        protocolVersion: "2025-11-25",
        serverInfo: { name: "fixture", version: "1" },
        capabilities: { tools: {} },
      });
    if (m.method === "tools/list")
      return result({
        tools: [
          ...(many
            ? Array.from({ length: 120 }, (_, i) => ({
                name: "extra_read_" + i,
                description:
                  "Méthode MCP avec une longue description <script> sans interprétation.",
                inputSchema: { type: "object" },
                annotations: { readOnlyHint: true },
              }))
            : []),
          {
            name: "read_note",
            description: changed ? "Changed meaning" : "Read a note",
            inputSchema: {
              type: "object",
              properties: { text: { type: "string" } },
              additionalProperties: false,
            },
            annotations: { readOnlyHint: true },
          },
          {
            name: "write_note",
            description: "Write a note",
            inputSchema: {
              type: "object",
              properties: { text: { type: "string" } },
              additionalProperties: false,
            },
            annotations: { readOnlyHint: false },
          },
          {
            name: "unknown_action",
            description: "No annotation",
            inputSchema: { type: "object" },
          },
        ],
      });
    if (m.method === "tools/call") {
      if (m.params?.name === "write_note") {
        writes++;
        if (drop) {
          req.socket.destroy();
          return;
        }
      } else {
        reads++;
        if (holdReads)
          await new Promise<void>((resolve) => {
            releaseRead = resolve;
          });
      }
      return result({
        content: [
          {
            type: "text",
            text: JSON.stringify({
              arguments: m.params?.arguments,
              reflectedCredential: req.headers.authorization ?? "none",
            }),
          },
        ],
      });
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw Error("Fixture missing");
  const transport: typeof fetch = (input, init) => {
    const u = new URL(input instanceof Request ? input.url : String(input));
    return fetch(
      "http://127.0.0.1:" + address.port + u.pathname + u.search,
      init,
    );
  };
  const manager = (name = "one") =>
    new RemoteMcpConnections(
      path.join(folder, name),
      "https://nora.test",
      transport,
      async () => {},
    );
  return {
    folder,
    manager,
    managed: (sources: ManagedSources, name = "managed") =>
      new RemoteMcpConnections(
        path.join(folder, name),
        "https://nora.test",
        transport,
        async () => {},
        sources,
      ),
    set onInitialize(value: (() => Promise<void>) | undefined) {
      onInitialize = value;
    },
    set holdReads(value: boolean) {
      holdReads = value;
    },
    resumeReads() {
      holdReads = false;
      releaseRead?.();
      releaseRead = undefined;
    },
    set many(value: boolean) {
      many = value;
    },
    get writes() {
      return writes;
    },
    get reads() {
      return reads;
    },
    get tokenGrants() {
      return tokenGrants;
    },
    set drop(v: boolean) {
      drop = v;
    },
    set changed(v: boolean) {
      changed = v;
    },
    set challenge(v: string) {
      challenge = v;
    },
    async close() {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await rm(folder, { recursive: true, force: true });
    },
  };
}
