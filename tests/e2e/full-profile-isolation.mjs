import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
const dist = path.resolve("apps/web/dist"),
  folder = "qualification/ui/full-profile-isolation";
const server = createServer(async (req, res) => {
  try {
    const f = path.resolve(
      dist,
      "." + fixturePath(new URL(req.url, "http://localhost").pathname),
    );
    if (!f.startsWith(dist + path.sep)) return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".ttf": "font/ttf",
      }[path.extname(f)] ?? "application/octet-stream",
    );
    res.end(await readFile(f));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true }),
  owner = randomUUID();

const a = { id: owner, email: "alice@example.test" },
  b = { id: randomUUID(), email: "bob@example.test" };
const docs = new Map(
  [a, b].map((account) => [
    account.id,
    { version: 0, data: { prompts: [], preferences: {}, archived: [] } },
  ]),
);
const receipts = new Map(),
  posts = [];
let lose = false;
const syncReads = new Map();
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
async function contextFor(account) {
  const context = await browser.newContext({
    viewport: { width: 320, height: 568 },
  });
  await context.route("**/ui/**", async (r) => {
    const req = r.request(),
      u = new URL(req.url()),
      p = u.pathname,
      send = (json, status = 200) => r.fulfill({ json, status });
    if (p === "/ui/session")
      return send({
        authenticated: true,
        accountRequired: true,
        configured: true,
        account,
        services: ["projects", "memory", "conversations", "vault"],
        profileManagement: true,
        profilePreferences: true,
        legacyAccountId: a.id,
        legacyBrowserOwnerId: a.id,
      });
    if (req.headers()["x-nora-account"] !== account.id)
      return send({ error: { code: "PROFILE_CHANGED" } }, 409);
    if (p === "/ui/engine")
      return send({
        ready: true,
        required: false,
        available: true,
        profile: {
          provider: "chatgpt",
          model: "model-" + account.id,
          effort: "low",
          name: account === a ? "Alice" : "Bob",
          timezone: "UTC",
        },
        providers: [
          { id: "chatgpt", name: "ChatGPT", connected: true, configured: true },
        ],
        login: null,
      });
    if (p === "/ui/capabilities")
      return send({ version: 1, engine: { name: "codex" } });
    if (p === "/ui/preferences") return send(docs.get(account.id));
    if (p.startsWith("/ui/preferences/operations/"))
      return send({
        applied: receipts.has(account.id + ":" + p.split("/").at(-1)),
      });
    if (p === "/ui/preferences/operations") {
      const value = req.postDataJSON(),
        key = account.id + ":" + value.id,
        op = value.operation,
        state = docs.get(account.id);
      posts.push({ account: account.id, value });
      if (!receipts.has(key)) {
        if (op.type === "import" && state.version === 0)
          state.data = {
            ...op.data,
            prompts: op.data.prompts.map((p) => ({ ...p, revision: 1 })),
          };
        if (op.type === "preferences")
          Object.assign(state.data.preferences, op.patch);
        if (op.type === "prompt") {
          const old = state.data.prompts.find((p) => p.id === op.prompt.id);
          if ((old?.revision ?? 0) !== op.expectedRevision)
            return send({ error: { code: "CONFLICT" } }, 409);
          state.data.prompts = [
            ...state.data.prompts.filter((p) => p.id !== op.prompt.id),
            { ...op.prompt, revision: (old?.revision ?? 0) + 1 },
          ];
        }
        if (op.type === "remove-prompt")
          state.data.prompts = state.data.prompts.filter((p) => p.id !== op.id);
        state.version++;
        receipts.set(key, true);
      }
      if (lose && op.type === "prompt") {
        lose = false;
        return r.abort();
      }
      return send(state);
    }
    if (p === "/ui/data/status") return send({ services: [] });
    if (p === "/ui/mcp/policy")
      return send({ projectTools: false, memoryTools: false });
    if (p === "/ui/projects") return send({ items: [], nextCursor: null });
    if (p === "/ui/missions" || p === "/ui/sessions")
      return send({ items: [], nextAfter: null });
    if (p === "/ui/conversations/sync") {
      syncReads.set(account.id, (syncReads.get(account.id) ?? 0) + 1);
      return send({
        automatic: true,
        conversations: 0,
        pending: 0,
        errors: 0,
        bindings: [],
      });
    }
    return send({ error: { code: "NOT_FOUND" } }, 404);
  });
  return context;
}
const ca = await contextFor(a),
  cb = await contextFor(b),
  pa = await ca.newPage(),
  pb = await cb.newPage();
for (const page of [pa, pb])
  page.on("pageerror", (e) => report.errors.push(e.message));
const legacy = {
  id: randomUUID(),
  name: "Ancien prompt A",
  body: "Texte uniquement A",
  usage: "insert",
  scope: "personal",
  active: false,
  updatedAt: new Date().toISOString(),
};
await ca.addInitScript(
  ({ legacy }) => {
    if (!localStorage.getItem("legacy-seeded")) {
      localStorage.setItem("nora-station-v1:prompts", JSON.stringify([legacy]));
      localStorage.setItem(
        "nora-station-v1:preferences",
        JSON.stringify({ name: "Alice", scale: "normal", reduceMotion: false }),
      );
      localStorage.setItem("legacy-seeded", "yes");
    }
  },
  { legacy },
);
try {
  await mkdir(folder, { recursive: true });
  await Promise.all([
    pa.goto(origin + "/prompts"),
    pb.goto(origin + "/prompts"),
  ]);
  await expect(pa.locator("#prompt-list")).toContainText("Ancien prompt A");
  await expect(
    pb.getByRole("heading", { name: "Aucun prompt enregistré", exact: true }),
  ).toBeVisible();
  expect(docs.get(a.id).data.prompts.length).toBe(1);
  expect(docs.get(b.id).data.prompts.length).toBe(0);
  await pa.goto(origin + "/prompts/nouveau");
  await pa.locator('#prompt-form [name="name"]').fill("Prompt A sauvegardé");
  await pa
    .locator('#prompt-form [name="body"]')
    .fill("Un contenu privé du profil A");
  lose = true;
  await pa.evaluate(() => {
    const form = document.querySelector("#prompt-form");
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(pa.locator("#prompt-list")).toContainText("Prompt A sauvegardé");
  expect(docs.get(a.id).data.prompts.length).toBe(2);
  expect(
    posts.filter(
      (p) =>
        p.account === a.id &&
        p.value.operation.type === "prompt" &&
        p.value.operation.prompt.name === "Prompt A sauvegardé",
    ).length,
  ).toBe(1);
  expect(docs.get(b.id).data.prompts.length).toBe(0);
  const ca2 = await contextFor(a),
    pa2 = await ca2.newPage();
  await pa2.goto(origin + "/prompts");
  await expect(pa2.locator("#prompt-list")).toContainText(
    "Prompt A sauvegardé",
  );
  await pb.goto(origin + "/prompts/nouveau");
  await pb.locator('#prompt-form [name="name"]').fill("Prompt B");
  await pb.locator('#prompt-form [name="body"]').fill("Privé B");
  await pb
    .getByRole("button", { name: "Enregistrer le prompt", exact: true })
    .click();
  await expect(pb.locator("#prompt-list")).toContainText("Prompt B");
  await expect(pa.locator("#prompt-list")).not.toContainText("Prompt B");

  const promptId = docs
    .get(a.id)
    .data.prompts.find((p) => p.name === "Prompt A sauvegardé").id;
  await pa.goto(origin + "/prompts/" + promptId + "/modifier");
  await pa
    .locator('#prompt-form [name="body"]')
    .fill("Brouillon concurrent à conserver");
  const peer = await ca.newPage();
  await peer.goto(origin + "/prompts/" + promptId + "/modifier");
  await peer
    .locator('#prompt-form [name="body"]')
    .fill("Version validée dans l’autre onglet");
  await peer
    .getByRole("button", { name: "Enregistrer le prompt", exact: true })
    .click();
  await expect(peer.locator("#prompt-list")).toBeVisible();
  const conflict = pa.waitForResponse(
    (r) =>
      r.url().endsWith("/ui/preferences/operations") &&
      r.request().method() === "POST",
  );
  await pa
    .getByRole("button", { name: "Enregistrer le prompt", exact: true })
    .click();
  expect((await conflict).status()).toBe(409);
  await expect(
    pa.locator("#prompt-form [data-prompt-error][role=alert]"),
  ).toBeVisible();
  expect(docs.get(a.id).data.prompts.find((p) => p.id === promptId).body).toBe(
    "Version validée dans l’autre onglet",
  );
  await expect(pa.locator('#prompt-form [name="body"]')).toHaveValue(
    "Brouillon concurrent à conserver",
  );
  await pa.goto(origin + "/reglages");
  await pa.locator('[data-action="profile-pending"]').click();
  await expect(pa.locator("#settings")).toContainText(
    "Brouillon concurrent à conserver",
  );
  await pa.locator('[data-action="profile-discard"]').click();
  await pa.locator('[data-action="profile-discard-confirm"]').click();
  await expect(pa.locator('[data-action="profile-pending"]')).toHaveCount(0);
  await peer.close();
  await pa.goto(origin + "/reglages");
  await pa
    .locator('#preferences-form [name="name"]')
    .fill("Alice synchronisée");
  await pa.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await pa2.goto(origin + "/reglages");
  await expect(pa2.locator('#preferences-form [name="name"]')).toHaveValue(
    "Alice synchronisée",
  );
  await pb.goto(origin + "/reglages");
  await expect(pb.locator('#preferences-form [name="name"]')).not.toHaveValue(
    "Alice synchronisée",
  );
  for (const width of [320, 390, 768, 1440]) {
    await pa.setViewportSize({ width, height: width < 600 ? 568 : 900 });
    expect(
      await pa.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await pa.screenshot({
      path: folder + "/preferences-" + width + ".png",
      fullPage: true,
    });
  }
  await pb.bringToFront();
  await pb.goto(origin + "/conversations");
  await expect.poll(() => syncReads.get(b.id) ?? 0).toBeGreaterThan(0);
  await pb.evaluate(() =>
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    }),
  );
  const readsWhileVisible = syncReads.get(b.id);
  await pb.waitForTimeout(6500);
  expect(syncReads.get(b.id)).toBe(readsWhileVisible);
  await pb.evaluate(() => {
    delete document.hidden;
  });
  await expect
    .poll(() => syncReads.get(b.id), { timeout: 10000 })
    .toBeGreaterThan(readsWhileVisible);
  await ca2.close();
  expect(
    posts.filter(
      (p) => p.value.operation.type === "import" && p.account === a.id,
    ).length,
  ).toBe(1);
  expect(report.errors).toEqual([]);
  report.checks = {
    simultaneousProfiles: true,
    sharedBrowserConflictPreservesDraft: true,
    rapidSubmitCreatesOneOperation: true,
    syncPollingPausesWhileHidden: true,
    legacyImportOnce: true,
    cleanBrowserReadsServerPrompts: true,
    lostResponseReceiptWithoutDuplicate: true,
    preferencesFollowAccount: true,
    otherProfileNeverSeesPromptsOrName: true,
    accountIntentHeaderEnforced: true,
    fourFormats: true,
  };
  report.passed = true;
} finally {
  await browser.close();
  server.close();
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
