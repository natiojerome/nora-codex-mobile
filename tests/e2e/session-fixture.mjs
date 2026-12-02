// In-memory HTTP fixture for the durable conversation resource; production uses PostgreSQL.
export function sessionFixture(
  missions,
  defaultEngine = () => ({
    provider: "chatgpt",
    model: "fixture-model",
    effort: "medium",
  }),
) {
  const records = new Map();
  let execution = {
    defaultPolicy: "read-only",
    availablePolicies: ["read-only", "workspace-write", "yolo"],
  };
  function sync() {
    for (const m of missions) {
      if (!records.has(m.sessionId))
        records.set(m.sessionId, {
          id: m.sessionId,
          workspace: "demo",
          title: (m.displayPrompt ?? m.prompt).slice(0, 120),
          engine: m.engine ?? defaultEngine(),
          createdAt: m.createdAt,
          updatedAt: m.updatedAt ?? m.createdAt,
        });
      const s = records.get(m.sessionId);
      if (s.title === "Nouvelle conversation")
        s.title = (m.displayPrompt ?? m.prompt).slice(0, 120);
    }
  }
  return async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      match = /^\/ui\/sessions\/([a-f0-9-]{36})$/.exec(url.pathname),
      list = url.pathname === "/ui/sessions",
      restore = /^\/ui\/sessions\/([a-f0-9-]{36})\/restore$/.exec(url.pathname);
    if (url.pathname === "/ui/notifications") {
      await route.fulfill({
        json: { items: [], unread: 0, next: null, through: "0" },
      });
      return true;
    }
    if (url.pathname === "/ui/event-rules" || url.pathname === "/ui/webhooks") {
      await route.fulfill({ json: [] });
      return true;
    }
    if (url.pathname === "/ui/automations") {
      await route.fulfill({ json: [] });
      return true;
    }
    if (
      url.pathname === "/ui/telemetry" ||
      url.pathname === "/ui/routing-limits"
    ) {
      await route.fulfill({
        json:
          url.pathname === "/ui/telemetry"
            ? { available: false, limits: [] }
            : {
                version: 0,
                apiAttemptsPerDay: null,
                allowPaidRouting: false,
                reservedToday: 0,
                resetsAt: "2026-12-02T00:00:00Z",
                cooldowns: [],
              },
      });
      return true;
    }
    if (url.pathname === "/ui/conversations/sync") {
      await route.fulfill({
        json: {
          automatic: true,
          conversations: records.size,
          pending: 0,
          errors: 0,
          lastPublishedAt: null,
          bindings: [],
        },
      });
      return true;
    }
    if (url.pathname === "/ui/execution") {
      if (req.method() === "PATCH")
        execution = { ...execution, ...req.postDataJSON() };
      await route.fulfill({ json: execution });
      return true;
    }
    if (!match && !list && !restore) return false;
    sync();
    const send = (body, status = 200) => route.fulfill({ status, json: body });
    if (list) {
      await send({
        items: [...records.values()]
          .filter((s) =>
            url.searchParams.get("trash") === "true"
              ? !!s.deletedAt
              : !s.deletedAt && missions.some((m) => m.sessionId === s.id),
          )
          .map((s) => ({ ...s, prompt: s.title })),
        nextAfter: null,
      });
      return true;
    }
    const id = (match ?? restore)[1],
      method = req.method(),
      body = method === "GET" ? null : req.postDataJSON();
    if (method === "PUT" && !records.has(id))
      records.set(id, {
        id,
        workspace: body.workspace,
        title: "Nouvelle conversation",
        engine: defaultEngine(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    if (restore && records.has(id)) {
      records.get(id).deletedAt = null;
      await send({ id, deletedAt: null });
      return true;
    }
    if (req.method() === "DELETE" && records.has(id)) {
      records.get(id).deletedAt = new Date().toISOString();
      await send({ id, deletedAt: records.get(id).deletedAt });
      return true;
    }
    if (!records.has(id) || records.get(id).deletedAt) {
      await send({ error: { code: "NOT_FOUND" } }, 404);
      return true;
    }
    if (method === "PATCH") Object.assign(records.get(id), body);
    await send(records.get(id));
    return true;
  };
}
