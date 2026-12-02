import { randomUUID } from "node:crypto";
import Fastify from "fastify";
import { registerProfilePreferences } from "../../dist/server/interfaces/http/profile-preferences.js";
import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
const dist = path.resolve("apps/web/dist");
const server = createServer(async (req, res) => {
  try {
    const p = new URL(req.url, "http://localhost").pathname,
      f = path.resolve(dist, "." + fixturePath(p));
    if (!f.startsWith(dist + path.sep)) return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".html": "text/html",
        ".ttf": "font/ttf",
      }[path.extname(f)] ?? "application/octet-stream",
    );
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self';script-src 'self';style-src 'self';img-src 'self' data:;connect-src 'self';frame-ancestors 'none';base-uri 'none';form-action 'self'",
    );
    res.end(await readFile(f));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));

const origin = "http://127.0.0.1:" + server.address().port,
  browser = await chromium.launch({ headless: true });

const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
const folder = "qualification/ui/profile-startup";
await mkdir(folder, { recursive: true });
try {
  for (const scenario of [
    "legacy",
    "pending",
    "unavailable",
    "unknown",
    "receipt",
    "invalid-only",
    "repair-lost",
    "malformed-types",
  ]) {
    const owner = randomUUID(),
      prefix = "nora-station-v1:profile:" + owner + ":";
    let document = {
        version: 0,
        data: { prompts: [], preferences: {}, archived: [] },
      },
      engineReads = 0,
      rejected = 0,
      posted = [];
    const receipts = new Set();
    const api = Fastify();
    registerProfilePreferences(
      api,
      {
        read: async () => document,
        receipt: async (_owner, key) => ({ applied: receipts.has(key) }),
        apply: async (_owner, key, op) => {
          posted.push({ key, op });
          if (!receipts.has(key)) {
            document = { version: document.version + 1, data: op.data };
            receipts.add(key);
          }
          return document;
        },
      },
      { current: () => owner, run: (_id, next) => next() },
    );
    api.setErrorHandler((e, _req, res) =>
      res.code(400).send({ error: { code: "INVALID" } }),
    );
    const context = await browser.newContext({
      viewport: { width: 390, height: 800 },
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => report.errors.push(e.message));
    const old = {
      prompts: [],
      preferences: {
        name: "Test",
        scale: "large",
        reduceMotion: false,
        voice: true,
      },
      archived: [],
    };
    if (["unknown", "receipt"].includes(scenario)) delete old.preferences.voice;
    if (scenario === "invalid-only") {
      old.prompts = [{ id: "old-placeholder", body: "Keep this original" }];
      old.preferences = { voice: true };
      old.archived = ["new"];
    }
    if (scenario === "malformed-types") {
      old.preferences = { name: "Test", scale: ["large"], reduceMotion: "yes" };
      old.prompts = [
        {
          id: randomUUID(),
          name: "Old",
          body: "Preserve",
          usage: ["insert"],
          scope: "personal",
          active: false,
          updatedAt: new Date().toISOString(),
        },
      ];
    }
    const operation = {
      id: randomUUID(),
      operation: { type: "import", data: old },
    };
    if (scenario === "receipt") {
      receipts.add(operation.id);
      document = { version: 1, data: old };
    }
    await context.addInitScript(
      ({ prefix, owner, old, operation, scenario }) => {
        if (localStorage.getItem("seeded")) return;
        localStorage.setItem("seeded", "yes");
        localStorage.setItem(prefix + "prompts", JSON.stringify(old.prompts));
        localStorage.setItem(prefix + "archived", JSON.stringify(old.archived));
        localStorage.setItem(
          prefix + "preferences",
          JSON.stringify(old.preferences),
        );
        if (["pending", "unknown", "receipt", "repair-lost"].includes(scenario))
          localStorage.setItem(
            prefix + "pending-operations",
            JSON.stringify([operation]),
          );
      },
      { prefix, owner, old, operation, scenario },
    );
    const sessions = sessionFixture([], () => ({
      provider: "chatgpt",
      model: "fixture",
      effort: "low",
    }));
    await context.route("**/ui/**", async (r) => {
      const req = r.request(),
        url = new URL(req.url()),
        p = url.pathname,
        send = (json, status = 200) => r.fulfill({ json, status });
      if (p === "/ui/session")
        return send({
          authenticated: true,
          configured: true,
          accountRequired: true,
          profilePreferences: true,
          account: { id: owner, email: "fixture@example.test" },
        });
      if (p.startsWith("/ui/preferences")) {
        if (scenario === "unavailable" && p === "/ui/preferences")
          return send({ error: { code: "UNAVAILABLE" } }, 503);
        if (scenario === "unknown" && req.method() === "POST")
          return send({ error: { code: "UNAVAILABLE" } }, 503);
        const response = await api.inject({
          method: req.method(),
          url: p.replace("/ui/", "/v1/"),
          ...(req.method() === "POST" ? { payload: req.postDataJSON() } : {}),
        });
        if (
          scenario === "repair-lost" &&
          req.method() === "POST" &&
          response.statusCode === 200
        )
          return r.abort();
        if (response.statusCode === 400) rejected++;
        return send(response.json(), response.statusCode);
      }
      if (p === "/ui/engine") {
        engineReads++;
        return send({
          ready: true,
          required: false,
          available: true,
          profile: {
            provider: "chatgpt",
            model: "fixture",
            effort: "low",
            name: "Test",
            timezone: "UTC",
          },
          providers: [],
          login: null,
        });
      }
      if (await sessions(r)) return;
      if (req.method() !== "GET") {
        report.modelCalls++;
        return r.abort();
      }
      if (p === "/ui/capabilities")
        return send({ version: 1, engine: { name: "codex" } });
      if (p === "/ui/missions") return send({ items: [], nextAfter: null });
      return send({ error: { code: "NOT_FOUND" } }, 404);
    });
    await page.goto(origin + "/");
    await expect(page.locator('[data-screen="S003"]')).toBeVisible();
    expect(engineReads).toBeGreaterThan(0);
    if (["legacy", "pending", "repair-lost"].includes(scenario)) {
      expect(document.data.preferences).toEqual({
        name: "Test",
        scale: "large",
        reduceMotion: false,
      });
      expect(posted.length).toBe(1);
      if (scenario === "legacy") expect(rejected).toBe(0);
      if (["pending", "unknown", "receipt", "repair-lost"].includes(scenario))
        expect(posted[0].key).not.toBe(operation.id);
      const backup = await page.evaluate(
        (prefix) =>
          Object.keys(localStorage)
            .filter((k) => k.startsWith(prefix) && k.includes("backup"))
            .map((k) => localStorage.getItem(k)),
        prefix,
      );
      expect(backup.some((v) => v.includes('"voice":true'))).toBe(true);
      await page.reload();
      await expect(page.locator('[data-screen="S003"]')).toBeVisible();
      expect(posted.length).toBe(1);
    }
    const pending = await page.evaluate(
      (prefix) =>
        JSON.parse(localStorage.getItem(prefix + "pending-operations") ?? "[]"),
      prefix,
    );
    if (scenario === "unknown") {
      expect(pending).toEqual([operation]);
      expect(posted.length).toBe(0);
    }
    if (scenario === "receipt") {
      expect(pending).toEqual([]);
      expect(posted.length).toBe(0);
    }
    if (scenario === "invalid-only") {
      expect(posted.length).toBe(0);
      const backup = await page.evaluate(
        (prefix) => JSON.parse(localStorage.getItem(prefix + "legacy-backup")),
        prefix,
      );
      expect(backup).toEqual(old);
    }
    if (scenario === "malformed-types") {
      expect(document.data.preferences).toEqual({ name: "Test" });
      expect(document.data.prompts).toEqual([]);
      expect(rejected).toBe(0);
      const backup = await page.evaluate(
        (prefix) => JSON.parse(localStorage.getItem(prefix + "legacy-backup")),
        prefix,
      );
      expect(backup).toEqual(old);
    }
    report.checks[scenario] = true;
    await context.close();
    await api.close();
  }
  expect(report.modelCalls).toBe(0);
  expect(report.errors).toEqual([]);
  report.passed = true;
} catch (e) {
  report.failure = e.message;
  throw e;
} finally {
  await writeFile(folder + "/report.json", JSON.stringify(report, null, 2));
  await browser.close();
  await new Promise((r) => server.close(r));
}
console.log(JSON.stringify(report));
