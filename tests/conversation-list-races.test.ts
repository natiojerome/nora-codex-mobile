import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
test("Conversation listing ignores responses from the previous archive mode and clears its cursor", async () => {
  const entry = new URL(
      "../../apps/web/dist/assets/conversations.js",
      import.meta.url,
    ),
    source = await readFile(entry, "utf8"),
    stateRef = source.match(/from "(\.\/state.js[^\"]*)"/)![1]!,
    storeRef = source.match(/from "(\.\/store.js[^\"]*)"/)![1]!;
  const storage = new Map<string, string>();
  Object.assign(globalThis, {
    location: {
      pathname: "/conversations",
      search: "",
      hash: "",
      origin: "https://fixture.test",
    },
    document: new EventTarget(),
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
      removeItem: (k: string) => storage.delete(k),
    },
  });
  Object.assign(globalThis, { sessionStorage: localStorage });
  const original = globalThis.fetch;
  try {
    const { state } = await import(new URL(stateRef, entry).href),
      store = await import(new URL(storeRef, entry).href),
      c = await import(entry.href);
    state.authenticated = true;
    state.account = { account: { id: "10000000-0000-4000-8000-000000000001" } };
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          version: 1,
          data: { preferences: {}, prompts: [], archived: [] },
        }),
      );
    await store.hydrateStore(true);
    c.selectConversationList(false);
    let release!: (r: Response) => void;
    globalThis.fetch = async () =>
      new Promise<Response>((r) => {
        release = r;
      });
    const pending = c.loadSessions();
    Object.assign(location, { search: "?archives=true" });
    c.selectConversationList(false);
    release(
      new Response(
        JSON.stringify({
          items: [
            { id: "10000000-0000-4000-8000-000000000002", archived: false },
          ],
          nextAfter: "10000000-0000-4000-8000-000000000003",
        }),
      ),
    );
    await pending;
    assert.equal(c.conversations.items.length, 0);
    assert.equal(c.conversations.next, null);
    // A previous page cursor cannot be reused after changing list mode.
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          items: [{ id: "archive" }],
          nextAfter: "archive-cursor",
        }),
      );
    await c.loadSessions();
    assert.equal(c.conversations.next, "archive-cursor");
    Object.assign(location, { search: "" });
    c.selectConversationList(false);
    assert.equal(c.conversations.next, null);
    assert.equal(c.conversations.items.length, 0);
    // Account changes also invalidate a response even without a new list request.
    globalThis.fetch = async () =>
      new Promise<Response>((r) => {
        release = r;
      });
    const accountRead = c.loadSessions();
    state.account = { account: { id: "20000000-0000-4000-8000-000000000001" } };
    release(
      new Response(
        JSON.stringify({ items: [{ id: "previous-owner" }], nextAfter: null }),
      ),
    );
    await accountRead;
    assert.equal(c.conversations.items.length, 0);
  } finally {
    globalThis.fetch = original;
  }
});
