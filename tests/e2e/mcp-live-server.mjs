import { createServer } from "node:http";
const base = process.argv[2];
if (!/^https:\/\/dev\.natio\.re\/_qa\/mcp\/[a-f0-9]{24}$/.test(base ?? ""))
  throw Error("Fixture base required");
const prefix = new URL(base).pathname,
  nonce = prefix.split("/").at(-1),
  issuer = base + "/auth",
  key = "fixture-key-" + nonce,
  access = "fixture-access-" + nonce;
const challenges = new Map();
let reads = 0,
  writes = 0,
  exchanges = 0;
const server = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 150000) {
      res.writeHead(413);
      res.end();
      return;
    }
  }
  const url = new URL(req.url, "http://localhost"),
    p = url.pathname.startsWith(prefix)
      ? url.pathname.slice(prefix.length)
      : url.pathname;
  const send = (value, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  if (p === "/stats") return send({ reads, writes, exchanges });
  if (p === "/remember") {
    const { state, challenge } = JSON.parse(raw);
    challenges.set("qa-" + state, challenge);
    return send({ ok: true });
  }
  if (p.includes(".well-known/oauth-protected-resource"))
    return send({
      resource: base + "/oauth",
      authorization_servers: [issuer],
      scopes_supported: ["mcp"],
    });
  if (
    p.includes(".well-known/oauth-authorization-server") ||
    p.includes(".well-known/openid-configuration")
  )
    return send({
      issuer,
      authorization_endpoint: "https://example.com/nora-mcp-qa-authorize",
      token_endpoint: base + "/token",
      registration_endpoint: base + "/register",
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      authorization_response_iss_parameter_supported: true,
    });
  if (p === "/register")
    return send({ ...JSON.parse(raw), client_id: "qa-client-" + nonce }, 201);
  if (p === "/token") {
    const form = new URLSearchParams(raw),
      code = form.get("code"),
      expected = challenges.get(code);
    const { createHash } = await import("node:crypto");
    if (
      !expected ||
      createHash("sha256")
        .update(form.get("code_verifier") ?? "")
        .digest("base64url") !== expected
    )
      return send({ error: "invalid_grant" }, 400);
    challenges.delete(code);
    exchanges++;
    return send({
      access_token: access,
      token_type: "Bearer",
      expires_in: 3600,
      scope: "mcp",
    });
  }
  if (p === "/oauth" && req.headers.authorization !== "Bearer " + access) {
    res.setHeader(
      "WWW-Authenticate",
      'Bearer resource_metadata="' +
        base +
        '/.well-known/oauth-protected-resource/oauth"',
    );
    return send({ error: "unauthorized" }, 401);
  }
  if (p === "/bearer" && req.headers.authorization !== "Bearer " + key)
    return send({ error: "unauthorized" }, 401);
  if (req.method !== "POST") {
    res.writeHead(405);
    res.end();
    return;
  }
  const m = JSON.parse(raw);
  if (m.id === undefined) {
    res.writeHead(202);
    res.end();
    return;
  }
  const result = (v) => send({ jsonrpc: "2.0", id: m.id, result: v });
  if (m.method === "initialize")
    return result({
      protocolVersion: "2025-11-25",
      serverInfo: { name: "nora-synthetic-qa", version: "1" },
      capabilities: { tools: {} },
    });
  if (m.method === "tools/list")
    return result({
      tools: [
        {
          name: "fixture_echo",
          description: "Synthetic read-only qualification.",
          inputSchema: {
            type: "object",
            properties: { text: { type: "string" } },
            additionalProperties: false,
          },
          annotations: { readOnlyHint: true },
        },
        {
          name: "fixture_write",
          description: "Synthetic action; never invoked by this qualification.",
          inputSchema: { type: "object" },
          annotations: { readOnlyHint: false },
        },
      ],
    });
  if (m.method === "tools/call") {
    if (m.params.name === "fixture_write") writes++;
    else reads++;
    return result({
      content: [{ type: "text", text: "fixture-ok" }],
      structuredContent: {
        ok: true,
        text: m.params.arguments?.text ?? "",
        reflectedAuthorization: req.headers.authorization ?? "none",
      },
    });
  }
  res.writeHead(404);
  res.end();
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
process.stdout.write(JSON.stringify({ port: server.address().port }) + "\n");
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    server.closeAllConnections();
    server.close(() => process.exit(0));
  });
