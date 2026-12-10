import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fixturePath } from "./routing-fixture.mjs";
import { buildBrowser } from "../../dist/server/interfaces/http/browser.js";
import { BrowserAuth } from "../../dist/server/interfaces/http/browser-auth.js";
import { PrivateValues } from "../../dist/server/application/private-values.js";
import { PrivateFailure } from "../../dist/server/contracts/private-values.js";
import { PrivateFiles } from "../../dist/server/modules/private-values/files/index.js";
const out = "output/playwright/private-values";
await mkdir(out, { recursive: true });
const tmp = await mkdtemp(path.join(os.tmpdir(), "nora-private-ui-")),
  owner = randomUUID(),
  errors = [],
  unknown = [];
let app;
const server = createServer(async (req, res) => {
  try {
    if (req.url.startsWith("/ui/private")) {
      let body = "";
      for await (const b of req) body += b;
      const r = await app.inject({
        method: req.method,
        url: req.url,
        headers: req.headers,
        ...(body ? { payload: body } : {}),
      });
      res.writeHead(r.statusCode, r.headers);
      res.end(r.body);
      return;
    }
    const f = path.resolve(
      "apps/web/dist",
      "." + fixturePath(new URL(req.url, "http://fixture").pathname),
    );
    if (!f.startsWith(path.resolve("apps/web/dist") + path.sep)) throw Error();
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".ttf": "font/ttf",
        ".svg": "image/svg+xml",
      }[path.extname(f)] ?? "application/octet-stream",
    );
    res.end(await readFile(f));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port,
  auth = new BrowserAuth(path.join(tmp, "auth"));
await auth.init();
const token = await auth.issue(owner);
const entries = new Map(),
  appliedEdits = new Map(),
  editOperations = [];
let loseEditAcknowledgment = true;
const vault = {
  configured: async () => true,
  connect: async () => {},
  list: async () => [...entries.values()].map((v) => v.entry),
  create: async (id, label, context, values) => {
    entries.set(id, { entry: { id, label, version: 1, context }, values });
    return { id, version: 1 };
  },
  read: async (id) => entries.get(id).values,
  update: async (id, version, values, operationId) => {
    expect(operationId).toMatch(/^[a-f0-9-]{36}$/i);
    editOperations.push(operationId);
    if (appliedEdits.has(operationId)) {
      expect(appliedEdits.get(operationId)).toEqual({ id, version, values });
      return;
    }
    const v = entries.get(id);
    expect(v.entry.version).toBe(version);
    v.values = values;
    v.entry.version++;
    appliedEdits.set(operationId, { id, version, values });
    if (loseEditAcknowledgment) {
      loseEditAcknowledgment = false;
      throw new PrivateFailure("UNAVAILABLE");
    }
  },
  delete: async (id) => {
    entries.delete(id);
  },
};
const svc = new PrivateValues(
  new PrivateFiles(path.join(tmp, "data")),
  vault,
  () => ({}),
);
app = buildBrowser({
  origin,
  auth,
  accounts: {
    state: () => ({ account: { id: owner, email: "fixture@example.test" } }),
    verifyPassword: async (p) => p === "fixture-pass",
  },
  privateValues: () => svc,
  apiToken: "fixture",
  apiOrigin: "http://127.0.0.1:1",
});
const browser = await chromium.launch();
const context = await browser.newContext({
  extraHTTPHeaders: { Cookie: "__Host-nora-session=" + token },
  permissions: ["clipboard-read", "clipboard-write"],
});
await context.route("**/ui/**", async (route) => {
  const p = new URL(route.request().url()).pathname;
  const send = (json) => route.fulfill({ json });
  if (p.startsWith("/ui/private")) return route.continue();
  if (p === "/ui/session")
    return send({
      authenticated: true,
      accountRequired: true,
      profilePreferences: true,
      profileManagement: true,
      configured: true,
      account: { id: owner, email: "fixture@example.test" },
    });
  if (p === "/ui/preferences")
    return send({
      version: 1,
      data: {
        preferences: { name: "Qualification" },
        prompts: [],
        archived: [],
      },
    });
  if (p === "/ui/engine")
    return send({
      ready: true,
      required: false,
      available: true,
      version: "fixture",
      profile: {
        provider: "chatgpt",
        model: "fixture",
        effort: "low",
        name: "QA",
        timezone: "UTC",
      },
      providers: [
        { id: "chatgpt", name: "ChatGPT", configured: true, connected: true },
      ],
      login: null,
    });
  if (p === "/ui/profiles")
    return send({ items: [{ id: owner, email: "fixture@example.test" }] });
  if (p === "/ui/notifications")
    return send({ items: [], unread: 0, nextAfter: null });
  if (p === "/ui/missions") return send({ items: [], nextAfter: null });
  if (p === "/ui/data/status") return send({ services: [] });
  if (p === "/ui/capabilities")
    return send({ version: 1, engine: { name: "codex" } });
  if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
  unknown.push(p);
  return route.fulfill({
    status: 404,
    json: { error: { code: "UNKNOWN_FIXTURE" } },
  });
});
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(e.message));
const secret = "Synthetic-Private-UI-Value",
  second = "Synthetic-Edited-Value";
let writes = 0;
page.on("request", (req) => {
  if (
    req.method() !== "GET" &&
    !new URL(req.url()).pathname.startsWith("/ui/private")
  )
    writes++;
});
try {
  for (const width of [320, 390, 768, 1440]) {
    const id = randomUUID();
    await svc.request({
      id,
      title:
        "Accès fournisseur avec un nom long pour vérifier la lisibilité et les formulaires privés",
      fields: [
        {
          id: "login",
          label: "Identifiant de connexion",
          type: "text",
          required: true,
        },
        {
          id: "password",
          label: "Mot de passe privé de l’application",
          type: "secret",
          required: true,
        },
      ],
      sessionId: null,
      projectId: null,
    });
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + "/prive/" + id);
    await expect(page.locator("#private-fill-form")).toBeVisible();
    await page.locator("[name=value_login]").fill("fixture@example.test");
    await page.locator("[name=value_password]").fill(secret);
    await expect(page.locator("[name=value_password]")).toHaveAttribute(
      "type",
      "password",
    );
    expect(
      await page
        .locator("#settings")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: out + "/form-" + width + ".png" });
    await page.locator("#private-fill-form [name=retain]").check();
    await page.locator("button[form=private-fill-form]").click();
    await expect(page.locator("#settings")).not.toBeVisible();
    await expect(page.locator(".private-request")).toContainText(
      "Informations reçues",
    );
    expect((await svc.form(id)).status).toBe("received");
    await page.goto(origin + "/prive");
    await expect(
      page.locator(".private-row").filter({ hasText: "Accès fournisseur" }),
    ).toHaveCount([320, 390, 768, 1440].indexOf(width) + 1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.screenshot({ path: out + "/list-" + width + ".png" });
  }
  await page.locator("[data-action=private-read]").first().click();
  await expect(page.locator("#private-reauth-form")).toBeVisible();
  await page.locator("[name=password]").fill("wrong");
  await page.locator("button[form=private-reauth-form]").click();
  await expect(page.locator("#settings [role=alert]")).toContainText(
    "incorrect",
  );
  await page.locator("[name=password]").fill("fixture-pass");
  await page.locator("button[form=private-reauth-form]").click();
  await expect(page.locator("#private-edit-form")).toBeVisible();
  await expect(page.locator("[name=value_password]")).toHaveValue(secret);
  await page
    .locator(".private-value-field")
    .last()
    .locator("[data-action=private-copy]")
    .click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    secret,
  );
  await page
    .locator(".private-value-field")
    .last()
    .locator("[data-action=private-toggle]")
    .click();
  await expect(page.locator("[name=value_password]")).toHaveAttribute(
    "type",
    "text",
  );
  const editOperation = await page
    .locator("#private-edit-form")
    .getAttribute("data-operation-id");
  await page.locator("[name=value_password]").fill(second);
  await page.locator("button[form=private-edit-form]").click();
  await expect(page.locator(".private-form-error")).not.toHaveText("");
  await expect(page.locator("[name=value_password]")).toHaveValue(second);
  await expect(page.locator("#private-edit-form")).toHaveAttribute(
    "data-operation-id",
    editOperation,
  );
  await page.locator("button[form=private-edit-form]").click();
  await expect(page.locator("#settings")).not.toBeVisible();
  expect(editOperations).toEqual([editOperation, editOperation]);
  await page.locator("[data-action=private-read]").first().click();
  await expect(page.locator("[name=value_password]")).toHaveValue(second);
  await page.locator("[data-action=private-delete]").click();
  await page.locator("button[form=private-delete-form]").click();
  await expect(page.locator(".private-row")).toHaveCount(3);
  expect(
    await page.evaluate(() =>
      JSON.stringify({ ...localStorage, ...sessionStorage }),
    ),
  ).not.toContain(secret);
  expect(
    await readFile(path.join(tmp, "data/forms.json"), "utf8"),
  ).not.toContain(secret);
  const pending = [...entries.values()][0];
  pending.entry.deleting = true;
  pending.entry.version++;
  await context.setExtraHTTPHeaders({
    Cookie: "__Host-nora-session=" + (await auth.issue(owner)),
  });
  await page.locator("[data-action=private-refresh]").click();
  await expect(
    page.getByRole("button", { name: "Terminer la suppression" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Terminer la suppression" }).click();
  await page.locator("button[form=private-delete-form]").click();
  await expect(page.locator("#private-reauth-form")).toBeVisible();
  await page.locator("[name=password]").fill("fixture-pass");
  await page.locator("button[form=private-reauth-form]").click();
  await expect(page.locator(".private-row")).toHaveCount(2);
  expect(writes).toBe(0);
  expect(errors).toEqual([]);
  expect(unknown).toEqual([]);
  await writeFile(
    out + "/report.json",
    JSON.stringify(
      {
        passed: true,
        realGatewayAndDomain: true,
        fixtureVault: true,
        widths: [320, 390, 768, 1440],
        reauthDeniedAndAccepted: true,
        copyEditDelete: true,
        lostEditAcknowledgmentReusesOperationAndPreservesValues: true,
        interruptedDeleteReauthAndResume: true,
        noChatWrites: true,
        noPersistentPlaintext: true,
        errors,
        unknown,
      },
      null,
      2,
    ),
  );
} finally {
  await context.close();
  await browser.close();
  await auth.logout(token);
  await app.close();
  await new Promise((r) => server.close(r));
  await rm(tmp, { recursive: true, force: true });
}
