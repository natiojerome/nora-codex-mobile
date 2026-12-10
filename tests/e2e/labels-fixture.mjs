import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fixturePath } from "./routing-fixture.mjs";
const owner = randomUUID(),
  old = randomUUID(),
  session = randomUUID(),
  mission = randomUUID();
const engine = {
    provider: "chatgpt",
    model: "fixture",
    effort: "low",
    name: "Qualification",
    timezone: "UTC",
  },
  records = [
    {
      id: old,
      title:
        "Conversation ancienne avec un nom long pour vérifier les actions dans les archives",
      prompt: "Ancienne demande",
      engine,
      workspace: "demo",
      updatedAt: "2001-01-01",
      createdAt: "2001-01-01",
    },
    {
      id: session,
      title: "Conversation de qualification",
      prompt: "Question visible",
      engine,
      workspace: "demo",
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    },
  ];
let version = 1,
  data = {
    preferences: { name: "Qualification" },
    prompts: [],
    archived: [old],
  },
  fail = false;
const deleted = new Set(),
  receipts = new Set(),
  writes = [];
const server = createServer(async (req, res) => {
  const u = new URL(req.url, "http://fixture"),
    p = u.pathname;
  let body = "";
  for await (const b of req) body += b;
  const send = (json, status = 200) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(json));
  };
  try {
    if (p === "/qa/state")
      return send({
        owner,
        old,
        session,
        mission,
        archived: data.archived,
        writes,
      });
    if (p === "/qa/fail") {
      fail = true;
      return send({ ok: true });
    }
    if (p.startsWith("/ui/")) {
      if (req.method !== "GET")
        writes.push({ path: p, body: JSON.parse(body || "{}") });
      if (p === "/ui/session")
        return send({
          authenticated: true,
          accountRequired: true,
          profilePreferences: true,
          profileManagement: true,
          configured: true,
          account: { id: owner, email: "fixture@example.test" },
        });
      if (p === "/ui/profiles")
        return send({ items: [{ id: owner, email: "fixture@example.test" }] });
      if (p === "/ui/preferences") return send({ version, data });
      if (p.startsWith("/ui/preferences/operations/"))
        return send({ applied: receipts.has(p.split("/").pop()) });
      if (p === "/ui/preferences/operations") {
        if (fail) {
          fail = false;
          return send({ error: { code: "UNAVAILABLE" } }, 503);
        }
        const b = JSON.parse(body),
          o = b.operation;
        if (o.type === "archive")
          data.archived = o.archived
            ? [...new Set([...data.archived, o.id])]
            : data.archived.filter((id) => id !== o.id);
        receipts.add(b.id);
        version++;
        return send({ version, data });
      }
      if (p === "/ui/engine")
        return send({
          ready: true,
          required: false,
          available: true,
          version: "fixture",
          profile: engine,
          providers: [
            {
              id: "chatgpt",
              name: "ChatGPT",
              configured: true,
              connected: true,
            },
          ],
          login: null,
        });
      if (p === "/ui/missions")
        return send({
          items: [
            {
              id: mission,
              sessionId: session,
              workspace: "demo",
              prompt: "Question visible",
              displayPrompt: "Question visible",
              result:
                "Réponse visible pour vérifier le contexte et les boutons de cette conversation.",
              status: "succeeded",
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              engine,
              cancelRequested: false,
            },
          ],
          nextAfter: null,
        });
      if (p === "/ui/sessions")
        return send({
          items: records
            .filter(
              (s) =>
                (u.searchParams.get("trash") === "true"
                  ? deleted.has(s.id)
                  : !deleted.has(s.id)) &&
                (!u.searchParams.has("archived") ||
                  data.archived.includes(s.id) ===
                    (u.searchParams.get("archived") === "true")),
            )
            .map((s) => ({ ...s, archived: data.archived.includes(s.id) })),
          nextAfter: null,
        });
      if (/^\/ui\/sessions\/[a-f0-9-]{36}$/.test(p)) {
        const id = p.split("/").pop(),
          s = records.find((s) => s.id === id);
        if (!s) return send({}, 404);
        if (req.method === "DELETE") {
          deleted.add(id);
          return send({ deleted: true });
        }
        return send(s);
      }
      if (p.endsWith("/restore")) {
        deleted.delete(p.split("/").at(-2));
        return send({ restored: true });
      }
      if (p.endsWith("/shared"))
        return send({
          draft: false,
          authorized: true,
          automatic: true,
          enabled: true,
          remoteId: randomUUID(),
          published: 1,
          publishedMessages: 2,
          lastPublishedAt: null,
          error: null,
        });
      if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
      if (p === "/ui/capabilities")
        return send({ version: 1, engine: { name: "codex" } });
      if (p === "/ui/data/status") return send({ services: [] });
      if (p === "/ui/notifications")
        return send({ items: [], unread: 0, next: null, through: "0" });
      if (p === "/ui/conversations/sync")
        return send({
          automatic: true,
          conversations: 2,
          pending: 0,
          errors: 0,
          lastPublishedAt: null,
          bindings: [],
        });
      if (p === "/ui/conversations")
        return send({ items: [], nextCursor: null });
      if (p === "/ui/projects") return send({ items: [], nextCursor: null });
      if (p === "/ui/tools")
        return send({ items: [], nativeToolsEnumerated: false });
      if (p === "/ui/mcp/connections")
        return send({ items: [], truncated: false });
      if (p === "/ui/mcp/policy")
        return send({ version: 1, projectTools: false, memoryTools: false });
      if (
        p === "/ui/automations" ||
        p === "/ui/event-rules" ||
        p === "/ui/webhooks"
      )
        return send([]);
      if (p === "/ui/private")
        return send({ configured: true, forms: [], entries: [] });
      return send({ error: { code: "QA_UNHANDLED" } }, 404);
    }
    const file = path.resolve("apps/web/dist", "." + fixturePath(p));
    if (!file.startsWith(path.resolve("apps/web/dist") + path.sep))
      return send({}, 403);
    res.setHeader(
      "content-type",
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".ttf": "font/ttf",
        ".svg": "image/svg+xml",
      }[path.extname(file)] ?? "application/octet-stream",
    );
    res.end(await readFile(file));
  } catch {
    send({}, 500);
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
await mkdir("output/playwright/labels", { recursive: true });
await writeFile(
  "output/playwright/labels/fixture.json",
  JSON.stringify({
    origin: "http://127.0.0.1:" + server.address().port,
    owner,
    old,
    session,
    mission,
  }),
);
console.log("Synthetic UI fixture ready");
