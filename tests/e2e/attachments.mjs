import { chromium, expect } from "@playwright/test";
import Fastify from "fastify";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { LocalAttachments } from "../../dist/server/modules/storage/attachments.js";
import { LocalWorkspaces } from "../../dist/server/modules/storage/workspaces.js";
import { Attachments } from "../../dist/server/application/attachments.js";
import { registerAttachments } from "../../dist/server/interfaces/http/attachments.js";
import { fixturePath } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
const root = await mkdtemp(path.join(os.tmpdir(), "nora-attachment-ui-")),
  folder =
    process.env.NORA_ATTACHMENTS_OUTPUT ?? "output/playwright/attachments";
await mkdir(root + "/one");
await mkdir(folder, { recursive: true });
const session = "10000000-0000-4000-8000-000000000001",
  other = "10000000-0000-4000-8000-000000000002",
  owner = "20000000-0000-4000-8000-000000000001";
const store = new LocalAttachments(new LocalWorkspaces(root), process.getgid());
const files = new Attachments(
  {
    session: async (id) => {
      if (![session, other].includes(id)) throw Error("foreign");
      return { workspace: "one" };
    },
  },
  store,
);
const app = Fastify({ logger: false });
registerAttachments(app, files, () => owner);
app.get("/ui/sessions/:id/files", async (req) => {
  const p = String(req.query.path);
  if (!p.startsWith("attachments/" + req.params.id + "/") || p.includes(".."))
    throw Error();
  const b = await readFile(root + "/one/" + p);
  return { kind: "file", base64: b.toString("base64") };
});
app.get("/*", async (req, res) => {
  try {
    const f = path.resolve(
      "apps/web/dist",
      "." + fixturePath(new URL(req.url, "http://fixture").pathname),
    );
    if (!f.startsWith(path.resolve("apps/web/dist") + path.sep)) throw Error();
    res.type(
      {
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".png": "image/png",
        ".html": "text/html",
        ".ttf": "font/ttf",
        ".bcmap": "application/octet-stream",
      }[path.extname(f)] ?? "application/octet-stream",
    );
    return await readFile(f);
  } catch {
    return res.code(404).send();
  }
});
await app.listen({ port: 0, host: "127.0.0.1" });
const origin = process.env.NORA_ATTACHMENTS_ORIGIN ?? app.listeningOrigin;
const browser = await chromium.launch();
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  checks: {},
  errors: [],
};
let posts = 0,
  lostChunk = true,
  holdFirstChunk = true,
  releaseUpload;
const missions = [
  {
    id: randomUUID(),
    sessionId: session,
    workspace: "one",
    prompt:
      "Conversation de qualification avec réponse visible et un titre volontairement long",
    displayPrompt:
      "Conversation de qualification avec réponse visible et un titre volontairement long",
    status: "succeeded",
    result: "Tu peux joindre les fichiers à analyser.",
    createdAt: "2026-12-08T10:00:00Z",
    updatedAt: "2026-12-08T10:00:01Z",
    engine: { provider: "chatgpt", model: "fixture", effort: "low" },
    cancelRequested: false,
  },
];
missions.push({
  ...missions[0],
  id: randomUUID(),
  sessionId: other,
  prompt: "Autre conversation",
  displayPrompt: "Autre conversation",
});
const sessions = sessionFixture(missions);
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    acceptDownloads: true,
  });
  await ctx.route("**/ui/**", async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      p = u.pathname,
      send = (json) => route.fulfill({ json });
    if (/\/attachments(?:\/|$)/.test(p) || p.endsWith("/files")) {
      if (
        req.method() === "POST" &&
        req.postDataJSON().action === "chunk" &&
        holdFirstChunk
      ) {
        holdFirstChunk = false;
        await new Promise((r) => {
          releaseUpload = r;
          setTimeout(r, 10000);
        });
      }
      if (
        req.method() === "POST" &&
        req.postDataJSON().action === "chunk" &&
        lostChunk
      ) {
        lostChunk = false;
        await route.fetch({ url: app.listeningOrigin + p + u.search });
        return route.abort("failed");
      }
      if (process.env.NORA_ATTACHMENTS_ORIGIN) {
        const response = await route.fetch({
          url: app.listeningOrigin + p + u.search,
        });
        return route.fulfill({ response });
      }
      return route.continue();
    }
    if (await sessions(route)) return;
    if (p === "/ui/session")
      return send({
        authenticated: true,
        accountRequired: true,
        configured: true,
        persistentAttachments: true,
        account: { id: owner, email: "fixture@example.test" },
      });
    if (p === "/ui/engine")
      return send({
        ready: true,
        required: false,
        profile: {
          provider: "chatgpt",
          model: "fixture",
          effort: "low",
          name: "Jérôme",
          timezone: "UTC",
        },
        providers: [
          { id: "chatgpt", name: "ChatGPT", connected: true, configured: true },
        ],
      });
    if (p === "/ui/engine/models")
      return send([
        {
          id: "fixture",
          name: "fixture",
          efforts: ["low"],
          defaultEffort: "low",
          isDefault: true,
        },
      ]);
    if (p === "/ui/capabilities")
      return send({ version: 1, engine: { name: "codex" } });
    if (p === "/ui/data/status") return send({ services: [] });
    if (p === "/ui/missions" && req.method() === "GET")
      return send({
        items: missions.filter(
          (m) =>
            !u.searchParams.get("sessionId") ||
            m.sessionId === u.searchParams.get("sessionId"),
        ),
        nextAfter: null,
      });
    if (p === "/ui/missions" && req.method() === "POST") {
      posts++;
      const b = req.postDataJSON(),
        key = req.headers()["idempotency-key"];
      const text = await files.reserve(b.sessionId, b.attachmentIds ?? [], key);
      const mission = {
        ...b,
        id: randomUUID(),
        prompt: b.prompt + text,
        status: "succeeded",
        result: "Fichiers reçus pour qualification.",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        cancelRequested: false,
      };
      missions.push(mission);
      await files.run(b.sessionId, {
        action: "sent",
        ids: b.attachmentIds ?? [],
        key,
        missionId: mission.id,
      });
      return route.fulfill({ status: 201, json: mission });
    }
    if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
    return send({});
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  await page.goto(origin + "/conversations/" + session);
  await expect(page.locator(".bubble.nora")).toBeVisible();
  await page
    .locator("#prompt")
    .fill("Analyse ces fichiers et conserve mon brouillon.");
  await page
    .getByRole("button", { name: "Joindre des fichiers", exact: true })
    .click();
  await expect(page.locator("#settings.attachment-manager")).toBeVisible();
  await expect(page.locator(".attachment-manager-limits")).toHaveCSS(
    "text-align",
    "center",
  );
  await expect(page.locator(".attachment-manager-limits")).toHaveCSS(
    "margin-left",
    "16px",
  );
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 900],
    [1440, 1000],
  ]) {
    await page.setViewportSize({ width, height });
    const manager = page.locator("#settings.attachment-manager");
    await expect(manager).toBeVisible();
    await expect
      .poll(async () => Math.round((await manager.boundingBox()).height))
      .toBe(height);
    const box = await manager.boundingBox();
    expect(Math.round(box.width)).toBe(width < 680 ? width : 520);
    expect(Math.round(box.x + box.width)).toBe(width);
    await expect(manager.locator(".attachment-manager-empty")).toBeVisible();
    await expect(
      manager.getByRole("button", { name: "Terminer", exact: true }),
    ).toBeVisible();
    await page.screenshot({ path: folder + "/empty-" + width + ".png" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const text = Buffer.from("grand,contenu\n".repeat(100000)),
    pdf = await readFile("design/station-claire/chapitres/01.pdf"),
    png = await readFile("apps/web/dist/assets/logo.png");
  const picker = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Ajouter des fichiers", exact: true })
    .click();
  await (
    await picker
  ).setFiles([
    {
      name: "Données volumineuses au nom très long pour vérifier les alignements.csv",
      mimeType: "text/csv",
      buffer: text,
    },
    { name: "Rapport.pdf", mimeType: "application/pdf", buffer: pdf },
    { name: "Image.png", mimeType: "image/png", buffer: png },
  ]);
  await expect(page.locator(".attachment-manager-row.uploading")).toBeVisible();
  await expect(page.locator(".attachment-manager-head small")).toContainText(
    "Upload",
  );
  await expect(
    page.getByRole("button", { name: "Ajouter des fichiers", exact: true }),
  ).toBeDisabled();
  await page.screenshot({ path: folder + "/upload-390.png" });
  await page.getByRole("button", { name: "Terminer", exact: true }).click();
  await expect(page.locator("#settings")).not.toBeVisible();
  await expect(page).toHaveURL(origin + "/conversations/" + session);
  await expect(page.locator("#prompt")).toHaveValue(
    "Analyse ces fichiers et conserve mon brouillon.",
  );
  await page
    .getByRole("button", { name: "Joindre des fichiers", exact: true })
    .click();
  await expect(page.locator("#settings.attachment-manager")).toBeVisible();
  await expect(page.locator(".attachment-manager-row.uploading")).toBeVisible();
  await expect(page.locator("#composer .send")).toBeDisabled();
  releaseUpload();
  await expect(page.locator(".attachment-row")).toHaveCount(3, {
    timeout: 45000,
  });
  await expect(
    page.locator(".attachment-row").filter({ hasText: "Transfert incomplet" }),
  ).toHaveCount(0);
  await expect(page.locator("[role=alert]")).toHaveCount(0);
  const staged = (await store.run("one", session, { action: "list" })).items;
  expect(staged).toHaveLength(3);
  expect(lostChunk).toBe(false);
  expect(posts).toBe(0);
  report.checks.largeTextPdfImageAndLostChunkNoDuplicate = true;
  await expect(page.locator(".attachment-manager-row img")).toHaveCount(1);
  await expect(
    page
      .locator(".attachment-manager-copy strong")
      .filter({ hasText: "Données volumineuses" }),
  ).toHaveCSS("text-overflow", "ellipsis");
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 900],
    [1440, 1000],
  ]) {
    await page.setViewportSize({ width, height });
    await page
      .locator("#settings .overlay-body")
      .evaluate((el) => (el.scrollTop = 0));
    await expect
      .poll(() =>
        page
          .locator(".attachment-manager-row img")
          .evaluate((el) => el.complete && el.naturalWidth > 0),
      )
      .toBe(true);
    await page.screenshot({ path: folder + "/files-" + width + ".png" });
  }
  const extras = [];
  for (let i = 0; i < 17; i++) {
    const id = randomUUID();
    extras.push(id);
    await store.run("one", session, {
      action: "begin",
      id,
      name: "Fichier de qualification " + i + ".txt",
      size: 0,
    });
    await store.run("one", session, { action: "finish", id });
  }
  await page.reload();
  await expect(page.locator(".attachment-manager-row")).toHaveCount(20);
  await expect(
    page.getByRole("button", { name: "Ajouter des fichiers", exact: true }),
  ).toBeDisabled();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 900],
    [1440, 1000],
  ]) {
    await page.setViewportSize({ width, height });
    const manager = page.locator("#settings.attachment-manager");
    await expect
      .poll(async () => Math.round((await manager.boundingBox()).height))
      .toBe(height);
    const head = await manager.locator("header").boundingBox(),
      foot = await manager.locator("footer").boundingBox();
    await manager
      .locator(".overlay-body")
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    expect(await manager.locator("header").boundingBox()).toEqual(head);
    expect(await manager.locator("footer").boundingBox()).toEqual(foot);
    const first = await manager
      .locator(".attachment-manager-row")
      .first()
      .boundingBox();
    expect(Math.round(first.height)).toBe(62);
    expect(
      await manager.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await page.screenshot({ path: folder + "/filled-" + width + ".png" });
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.mouse.click(30, 300);
  await expect(page.locator("#settings")).not.toBeVisible();
  await expect(page).toHaveURL(origin + "/conversations/" + session);
  await expect(page.locator("#prompt")).toHaveValue(
    "Analyse ces fichiers et conserve mon brouillon.",
  );
  await page
    .getByRole("button", { name: "Joindre des fichiers", exact: true })
    .click();
  await expect(page.locator("#settings.attachment-manager")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#settings")).not.toBeVisible();
  await expect(page).toHaveURL(origin + "/conversations/" + session);
  for (const id of extras)
    await store.run("one", session, { action: "remove", id });
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .getByRole("button", { name: "Joindre des fichiers", exact: true })
    .click();
  await expect(page.locator("#settings.attachment-manager")).toBeVisible();
  await expect(page.locator(".attachment-manager-row")).toHaveCount(3);
  const reserved = staged.find((r) => r.name === "Rapport.pdf"),
    reservation = randomUUID();
  await store.run("one", session, {
    action: "reserve",
    ids: [reserved.id],
    key: reservation,
  });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Retirer Rapport.pdf", exact: true }),
  ).toBeDisabled();
  await expect(
    page.locator(".attachment-manager-row").filter({ hasText: "Rapport.pdf" }),
  ).toContainText("Envoi à vérifier");
  await expect(page.locator("#composer .send")).toBeDisabled();
  await page.screenshot({ path: folder + "/reserved-390.png" });
  await store.run("one", session, {
    action: "release",
    ids: [reserved.id],
    key: reservation,
  });
  await page.reload();
  report.checks.referenceDrawerEmptyProgressDenseListFixedFooterAndCloseMethods = true;

  await page.reload();
  await expect(page.locator(".attachment-row")).toHaveCount(3);
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(page.locator("#prompt")).toHaveValue(
    "Analyse ces fichiers et conserve mon brouillon.",
  );
  await page.goto(origin + "/conversations/" + other);
  await expect(page.locator(".attached-files")).toHaveCount(0);
  await page.goto(origin + "/conversations/" + session);
  await expect(page.locator(".attachment-count")).toHaveText("3");
  await expect(page.locator(".attached-files")).toHaveCount(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    const badge = await page.locator(".attachment-count").boundingBox();
    expect(badge.x).toBeGreaterThanOrEqual(0);
    expect(badge.x + badge.width).toBeLessThanOrEqual(width);
    await page.screenshot({ path: folder + "/counter-" + width + ".png" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  report.checks.reloadAndConversationDraftIsolation = true;
  await page
    .getByRole("button", { name: "Joindre des fichiers", exact: true })
    .click();
  await expect(page.locator("#settings.attachment-manager")).toBeVisible();
  const overPicker = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Ajouter des fichiers", exact: true })
    .click();
  await (
    await overPicker
  ).setFiles({
    name: "Trop gros.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.alloc(50000001),
  });
  await expect(page.locator(".field-error")).toContainText("50 Mo");
  expect(
    (await store.run("one", session, { action: "list" })).items,
  ).toHaveLength(3);
  report.checks.overLimitRejectedBeforeTransfer = true;
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.locator("#prompt").fill("");
  await expect(page.locator("#composer .send")).toBeEnabled();
  await page.locator("#prompt").fill("   ");
  await expect(page.locator("#composer .send")).toBeEnabled();
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.locator(".message-attachment")).toHaveCount(3);
  expect(missions.at(-1).displayPrompt).toBe("Pièces jointes");
  expect(missions.at(-1).attachmentIds).toHaveLength(3);
  await expect(page.locator(".attachment-count")).toHaveCount(0);
  await expect(page.locator("#composer .send")).toBeDisabled();
  report.checks.attachmentOnlySendAndCounterReset = true;
  expect(posts).toBe(1);
  expect(missions.at(-1).prompt).not.toContain("grand,contenu");
  expect(missions.at(-1).prompt).toContain("NORA_ATTACHMENTS_V1");
  await page.reload();
  await expect(page.locator(".message-attachment")).toHaveCount(3);
  await expect(page.locator(".attached-files")).toHaveCount(0);
  report.checks.sentOriginalsRetainedAndNoBinaryInPrompt = true;
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: /Télécharger Données/ }).click();
  const d = await download;
  expect(
    createHash("sha256")
      .update(await readFile(await d.path()))
      .digest("hex"),
  ).toBe(createHash("sha256").update(text).digest("hex"));
  report.checks.exactOriginalDownload = true;
  await page.getByRole("button", { name: "Rapport.pdf", exact: true }).click();
  await expect(page.locator(".pdf-reader canvas")).toBeVisible({
    timeout: 20000,
  });
  await expect(page.getByRole("link", { name: /Télécharger ·/ })).toBeVisible();
  await page.screenshot({ path: folder + "/pdf-390.png" });
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page
    .getByRole("button", { name: "Ouvrir Image.png", exact: true })
    .click();
  await expect(page.locator(".file-media-preview img")).toBeVisible();
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  report.checks.pdfReaderAndImagePreview = true;
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: folder + "/history-" + width + ".png" });
  }
  await page
    .getByRole("button", { name: "Joindre des fichiers", exact: true })
    .click();
  await expect(page.locator("#settings.attachment-manager")).toBeVisible();
  const removePicker = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Ajouter des fichiers", exact: true })
    .click();
  await (
    await removePicker
  ).setFiles({
    name: "À retirer.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("retirer"),
  });
  await expect(page.locator(".attachment-row")).toContainText("À retirer.txt");
  await expect(page.locator(".attachment-manager-row.uploading")).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: "Retirer À retirer.txt", exact: true })
    .click();
  await expect(page.locator(".attachment-row")).toHaveCount(0);
  report.checks.withdrawDraftButRetainSentOriginals = true;
  await page.getByRole("button", { name: "Terminer", exact: true }).click();
  await expect(page.locator(".attachment-count")).toHaveCount(0);
  await expect(page.locator("#composer .send")).toBeDisabled();
  await page
    .getByRole("button", { name: "Joindre des fichiers", exact: true })
    .click();
  const textPicker = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Ajouter des fichiers", exact: true })
    .click();
  await (
    await textPicker
  ).setFiles({
    name: "Avec texte.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("test"),
  });
  await expect(page.locator(".attachment-manager-row.uploading")).toHaveCount(
    0,
  );
  await expect(page.locator(".attachment-row")).toHaveCount(1);
  await page.getByRole("button", { name: "Terminer", exact: true }).click();
  await expect(page.locator(".attachment-count")).toHaveText("1");
  await page.locator("#prompt").fill("Lis ce document.");
  await page.locator("#composer .send").click();
  await expect(page.locator(".message-attachment")).toHaveCount(4);
  expect(posts).toBe(2);
  expect(missions.at(-1).displayPrompt).toBe("Lis ce document.");
  await expect(page.locator(".attachment-count")).toHaveCount(0);
  report.checks.textAndAttachmentSend = true;
  expect(report.errors).toEqual([]);
  report.passed = true;
} catch (e) {
  report.failure = String(e);
  throw e;
} finally {
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  await browser.close();
  await app.close();
  await rm(root, { recursive: true, force: true });
}
console.log(JSON.stringify(report));
