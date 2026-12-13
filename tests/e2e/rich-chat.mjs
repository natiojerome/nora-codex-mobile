import { protectedPdf, textPdf } from "./pdf-fixture.mjs";
import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
const pdfReview = process.argv.includes("--pdf-review");
const faithfulReview = process.argv.includes("--faithful-review");
const previewReview =
  pdfReview || faithfulReview || process.argv.includes("--preview-review");
const mediaReview = previewReview || process.argv.includes("--media-review");
const copyReview = process.argv.includes("--copy-review");
const dist = path.resolve("apps/web/dist"),
  folder = pdfReview
    ? "output/playwright/pdf-reader"
    : faithfulReview
      ? "output/playwright/chat-faithful"
      : previewReview
        ? "output/playwright/chat-previews"
        : mediaReview
          ? "output/playwright/chat-media"
          : copyReview
            ? "output/playwright/chat-copy"
            : "output/playwright/rich-chat";
let emulateOldWorker = false,
  oldWorkerResponses = 0;
const server = createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url, "http://fixture");
    // Chromium downloads bypass request interception. Serve this synthetic binary
    // from the fixture HTTP server too; production always uses the authenticated gateway.
    if (previewReview && requestUrl.pathname.endsWith("/files/raw")) {
      res.writeHead(200, {
        "Content-Type": "image/png",
        "Content-Disposition":
          requestUrl.searchParams.get("download") === "true"
            ? "attachment; filename=image.png"
            : "inline; filename=image.png",
      });
      return res.end(await readFile(dist + "/assets/logo.png"));
    }

    const file = path.resolve(
      dist,
      "." + fixturePath(new URL(req.url, "http://fixture").pathname),
    );
    if (!file.startsWith(dist + path.sep)) return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".wasm": "application/wasm",
        ".bcmap": "application/octet-stream",
        ".pfb": "application/octet-stream",
        ".css": "text/css",
        ".html": "text/html",
        ".json": "application/json",
        ".png": "image/png",
        ".webp": "image/webp",
        ".ttf": "font/ttf",
      }[path.extname(file)] ?? "application/octet-stream",
    );
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self';script-src 'self';style-src 'self';img-src 'self' data:;connect-src 'self';base-uri 'none';form-action 'self'",
    );
    const bytes = await readFile(file);
    if (emulateOldWorker && file.endsWith("/pdf.worker.mjs")) {
      oldWorkerResponses++;
      res.end(
        `Object.defineProperty(Promise, "withResolvers", {value:undefined,configurable:true,writable:true});
` + bytes.toString(),
      );
    } else res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port,
  session = "10000000-0000-4000-8000-000000000001";
let clock = Date.now(),
  posts = [],
  loseReply = false,
  conflictReply = false;
let releaseSlow;
let rawPreviewCalls = 0;
let denseFiles = false;
const receipts = new Map(),
  missions = [];
const add = (result) => {
  const m = {
    id: crypto.randomUUID(),
    sessionId: session,
    workspace: "demo",
    prompt: "Montre le résultat",
    engine: { provider: "chatgpt", model: "fixture", effort: "low" },
    status: "succeeded",
    result,
    createdAt: new Date(++clock).toISOString(),
    updatedAt: new Date(clock).toISOString(),
    cancelRequested: false,
  };
  missions.push(m);
  return m;
};
const form = {
  requestId: "choix",
  title: "Choisis le format du résultat",
  questions: [
    {
      id: "constructor",
      label: "Quel format ?",
      type: "single",
      options: [
        { id: "court", label: "Résumé court" },
        { id: "detail", label: "Rapport complet" },
      ],
    },
  ],
};
const multi = {
  requestId: "preferences",
  title: "Préparer le rapport détaillé pour un projet au nom très long",
  submitLabel: "Continuer",
  questions: [
    {
      id: "zones",
      label: "Quelles rubriques ?",
      type: "multiple",
      minSelections: 1,
      maxSelections: 2,
      options: [
        { id: "a", label: "Résultats commerciaux" },
        { id: "b", label: "Prochaines actions" },
        { id: "c", label: "Budget" },
      ],
    },
    { id: "titre", label: "Titre du rapport", type: "text", maxLength: 40 },
    {
      id: "ton",
      label: "Ton souhaité",
      type: "single",
      options: [
        { id: "simple", label: "Simple et direct" },
        { id: "detail", label: "Détaillé" },
      ],
    },
  ],
};
const block = (f) => "```nora-ui\n" + JSON.stringify(f) + "\n```";
const rich =
  '# Un résultat lisible\n\nDu **gras**, de l’*italique*, ~~barré~~ et `du code`.\n\n- Première étape\n- Seconde étape\n\n> Une information importante.\n\n| Projet | Avancement | Prochaine action |\n| --- | --- | --- |\n| Un nom de projet particulièrement long pour vérifier le petit écran | En cours | Préparer une réponse complète |\n| Nora | Terminé | Vérifier les captures |\n\n```ts\nconst message = "une ligne de code très longue qui doit défiler dans son propre bloc sans élargir toute la page";\n```\n\n[Documentation](https://example.test/docs)\n\n<script>window.__xss=1</script><img src="javascript:alert(1)" onerror="window.__xss=2"><button data-action="logout">Déconnexion hostile</button><iframe src="https://evil.test"></iframe>\n\n' +
  block(form);
const command = "printf '%s\\n' 'Nora & Jérôme'\n  echo \"Étape 2\"";
const readyText =
  "Bonjour Jérôme,\n\n  Merci pour ton retour.\n\nÀ bientôt,\nNora";
const inlineText = 'APP_NAME="Nora & Jérôme"';
const copyExtras = copyReview
  ? "\n\n```bash\n" +
    command +
    "\n```\n\n```text\n" +
    readyText +
    "\n```\n\n`" +
    inlineText +
    "`\n\n> Bonjour en citation.\n>\n> Adresse : `nora@example.test`\n>\n> À bientôt."
  : "";
const source = add(
  (previewReview ? "![Aperçu local](/projects/exemple/image.png)\n\n" : "") +
    rich +
    copyExtras +
    "\n\n![Logo](/assets/logo.png)\n\n![Image externe](https://external.test/image.png)\n\n[Document local](/projects/exemple/rapport.md)",
);
const browser = await chromium.launch(
    mediaReview ? { channel: "chromium" } : {},
  ),
  context = await browser.newContext({
    viewport: { width: 390, height: 780 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
const report = {
  passed: false,
  fixtureOnly: true,
  modelCalls: 0,
  errors: [],
  checks: {},
};
try {
  await mkdir(folder, { recursive: true });
  const sessions = sessionFixture(missions);
  await context.route("**/ui/**", async (route) => {
    if (await sessions(route)) return;
    const req = route.request(),
      u = new URL(req.url()),
      p = u.pathname,
      send = (body, status = 200) =>
        route.fulfill({
          status,
          json:
            body?.kind === "directory"
              ? {
                  ...body,
                  entries: [
                    ...body.entries,
                    ...(denseFiles && !body.path
                      ? Array.from({ length: 24 }, (_, i) => ({
                          name: `Rapport de qualification avec un nom long ${i + 1}.md`,
                          path: `rapport-${i + 1}.md`,
                          kind: "file",
                        }))
                      : []),
                  ].map((e) => ({
                    ...e,
                    ...(e.kind === "file" ? { bytes: 4096 } : {}),
                    modifiedAt: "2026-12-08T09:00:00.000Z",
                  })),
                }
              : body,
        });
    if (p === "/ui/session")
      return send({
        authenticated: true,
        accountRequired: true,
        configured: true,
        account: { id: session, email: "fixture@example.test" },
      });
    if (p.endsWith("/files/raw")) {
      if (
        previewReview &&
        u.searchParams.get("download") !== "true" &&
        ++rawPreviewCalls === 1
      )
        return send({ error: { code: "FILE_BUSY" } }, 429);
      const image = await readFile(dist + "/assets/logo.png");
      return route.fulfill({
        status: 200,
        body: image,
        headers: {
          "Content-Type": "image/png",
          "Content-Disposition":
            u.searchParams.get("download") === "true"
              ? "attachment; filename=image.png"
              : "inline; filename=image.png",
        },
      });
    }
    if (p.endsWith("/files")) {
      const filePath = u.searchParams.get("path") ?? "";
      if (filePath === "slow")
        await new Promise((r) => {
          releaseSlow = r;
        });
      if (filePath.includes("missing"))
        return send({ error: { code: "FILE_NOT_FOUND" } }, 404);
      if (filePath === "huge")
        return send({ error: { code: "FILE_TOO_LARGE" } }, 413);
      if (filePath === "denied")
        return send({ error: { code: "FILE_DENIED" } }, 403);
      if (!filePath)
        return send({
          kind: "directory",
          path: "",
          parent: null,
          entries: [
            {
              name: "Rapport PDF avec un nom très long pour vérifier le mobile.pdf",
              path: "rapport.pdf",
              kind: "file",
            },
            { name: "Texte de contrôle.md", path: "rapport.md", kind: "file" },
            { name: "Dossier médias", path: "media", kind: "directory" },
          ],
          truncated: false,
        });
      if (filePath === "media")
        return send({
          kind: "directory",
          path: "media",
          parent: "",
          entries: [],
          truncated: false,
        });
      const pdf = filePath.endsWith(".pdf"),
        image = filePath.endsWith(".png");
      const bytes =
        filePath === "texte.pdf"
          ? textPdf()
          : filePath === "broken.pdf"
            ? Buffer.from("%PDF-1.7 invalid qualification")
            : filePath === "password.pdf"
              ? protectedPdf()
              : image
                ? await readFile(dist + "/assets/logo.png")
                : pdf
                  ? await readFile("design/station-claire/chapitres/01.pdf")
                  : Buffer.from("Bonjour é\n<script>alert(1)</script>");
      return send({
        kind: "file",
        path: filePath,
        parent: "",
        name: image
          ? "Image de contrôle.png"
          : pdf
            ? "Rapport de contrôle.pdf"
            : "rapport.md",
        mime: image ? "image/png" : pdf ? "application/pdf" : "text/plain",
        bytes: bytes.length,
        base64: bytes.toString("base64"),
      });
    }
    if (p === "/ui/engine")
      return send({
        ready: true,
        required: false,
        available: true,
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
        login: null,
      });
    if (p === "/ui/capabilities")
      return send({ version: 1, engine: { name: "codex" } });
    if (p === "/ui/missions" && req.method() === "GET")
      return send({
        items: missions.filter(
          (m) =>
            !u.searchParams.get("sessionId") ||
            m.sessionId === u.searchParams.get("sessionId"),
        ),
        nextAfter: null,
      });
    if (p === "/ui/receipt") {
      const mission = receipts.get(req.headers()["idempotency-key"]);
      if (mission && !missions.some((m) => m.id === mission.id))
        missions.push(mission);
      return send(
        mission ? { status: "accepted", mission } : { status: "unknown" },
      );
    }
    if (p === "/ui/missions" && req.method() === "POST") {
      const body = req.postDataJSON(),
        key = req.headers()["idempotency-key"];
      posts.push({ body, key });
      let m = receipts.get(key);
      if (!m) {
        m = {
          ...body,
          id: crypto.randomUUID(),
          sessionId: body.sessionId,
          status: "succeeded",
          result: "Merci, réponse reçue.",
          createdAt: new Date(++clock).toISOString(),
          updatedAt: new Date(clock).toISOString(),
          cancelRequested: false,
        };
        receipts.set(key, m);
      }
      if (conflictReply) {
        conflictReply = false;
        m.prompt += "\nRéponse déjà envoyée depuis un autre onglet";
        if (!missions.some((x) => x.id === m.id)) missions.push(m);
        return send(
          {
            error: {
              code: "IDEMPOTENCY_CONFLICT",
              message: "Une autre réponse utilise déjà ce reçu.",
            },
          },
          409,
        );
      }
      if (loseReply) {
        loseReply = false;
        return route.abort();
      }
      if (!missions.some((x) => x.id === m.id)) missions.push(m);
      return send(m, 201);
    }
    if (p.endsWith("/events")) return send({ items: [], nextAfter: null });
    if (p === "/ui/data/status") return send({ services: [] });
    if (p === "/ui/team") return send({ version: 0, agents: [] });
    return send({ error: { code: "NOT_FOUND" } }, 404);
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__xss = undefined;
  });

  page.on("pageerror", (e) => report.errors.push(e.message));
  const pdfRequests = [],
    pdfCspErrors = [];
  page.on("request", (r) => {
    if (
      r.url().includes("/vendor/pdfjs/") ||
      new URL(r.url()).pathname.endsWith("/pdf-reader.js")
    )
      pdfRequests.push(r.url());
  });
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /Content Security Policy|EvalError|Refused/.test(message.text())
    )
      pdfCspErrors.push(message.text());
  });
  await page.goto(origin + "/conversations/" + session);
  await expect(page.locator(".chat-rich h1")).toContainText(
    "Un résultat lisible",
  );
  await expect(page.locator(".chat-rich p strong").first()).toHaveText("gras");
  await expect(page.locator(".chat-rich table")).toHaveCount(1);
  await expect(page.locator(".chat-form")).toHaveCount(1);
  await expect(
    page.locator(".chat-rich script,.chat-rich iframe,.chat-rich [onerror]"),
  ).toHaveCount(0);
  await expect(page.locator(".chat-rich [data-action=logout]")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 780 : 960 });
    await page.locator(".chat-table-toolbar").scrollIntoViewIfNeeded();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: folder + "/markdown-" + width + ".png",
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 320, height: 780 });
  await page.locator("[data-action=chat-table-open]").click();
  await expect(page.locator(".chat-table-cards")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cartes", exact: true }),
  ).toHaveClass("selected");
  await expect(page.locator(".chat-table-card")).toHaveCount(2);
  await page.getByRole("button", { name: "Tableau", exact: true }).click();
  await expect(page.locator("#settings table")).toHaveCount(1);
  await page.getByRole("button", { name: "Cartes", exact: true }).click();
  await page.screenshot({
    path: folder + "/table-cards-320.png",
    fullPage: true,
  });
  await page.keyboard.press("Escape");
  await page.locator(".chat-code [data-action=chat-copy-code]").first().click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "const message",
  );
  await expect(page.locator(".chat-rich img")).toHaveCount(
    previewReview ? 2 : 1,
  );
  expect(
    await page
      .locator(".chat-rich img")
      .first()
      .evaluate((img) => img.complete && img.naturalWidth > 0),
  ).toBe(true);
  await expect(
    page.getByRole("link", { name: "Image externe", exact: true }),
  ).toHaveAttribute("href", "https://external.test/image.png");
  await expect(page.locator('.chat-rich a[href^="/projects"]')).toHaveCount(0);
  const readonly = await page.evaluate(
    async (block) =>
      (
        await import(
          document.scripts[0].src.replace("/main.js", "/chat-content.js")
        )
      ).renderChatContent(block),
    block(form),
  );
  expect(readonly).toContain("lecture seule");
  expect(readonly).not.toContain("data-chat-form");
  const checklist = await page.evaluate(async () =>
    (
      await import(
        document.scripts[0].src.replace("/main.js", "/chat-content.js")
      )
    ).renderChatContent("- [x] Fait\n- [ ] À faire"),
  );
  expect(checklist).toContain("☑");
  expect(checklist).toContain("☐");
  expect(checklist).not.toContain("<input");
  report.checks.markdownSanitizedTablesModesAndCodeCopy = true;
  if (pdfReview) expect(pdfRequests).toHaveLength(0);
  if (previewReview) {
    await page.setViewportSize({ width: 390, height: 780 });
    const preview = page.locator('.chat-image-preview img[src*="/files/raw?"]');
    await preview.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        preview.evaluate((img) => img.complete && img.naturalWidth > 0),
      )
      .toBe(true);
    await page.screenshot({
      path: folder + "/inline-preview-390.png",
      fullPage: true,
    });
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator(".chat-image:has(.chat-image-preview) a[download]").click(),
    ]);
    expect(download.suggestedFilename()).toBe("image.png");
    expect(await readFile(await download.path())).toEqual(
      await readFile(dist + "/assets/logo.png"),
    );
    expect(await download.failure()).toBeNull();
    expect(rawPreviewCalls).toBeGreaterThan(1);
    await page
      .getByRole("button", {
        name: "Ouvrir Aperçu local dans les fichiers",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Explorateur de fichiers" }),
    ).toBeVisible();
    await expect(
      page.locator("#settings .file-media-preview img"),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 320, height: 780 });
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page
      .locator("#navigation-menu [data-action=chat-file-explorer]")
      .click();
    await expect(
      page.getByRole("dialog", { name: "Explorateur de fichiers" }),
    ).toBeVisible();
    await expect(page.locator(".chat-file-list li")).toHaveCount(3);
    await page.locator("#chat-file-filter").fill("contrôle");
    await expect(page.locator(".chat-file-list li:visible")).toHaveCount(1);
    await page.locator("#chat-file-filter").fill("absent");
    await expect(page.locator("#chat-file-no-results")).toBeVisible();
    await page.locator("#chat-file-filter").fill("");
    await page
      .getByRole("button", { name: "Dossier · Dossier médias", exact: true })
      .click();
    await expect(page.locator(".chat-file-breadcrumbs")).toContainText("media");
    await page
      .locator(".chat-file-breadcrumbs")
      .getByRole("button", { name: "Dossier", exact: true })
      .click();
    await expect(page.locator(".chat-file-list li")).toHaveCount(3);
    await page.getByRole("button", { name: "Actualiser", exact: true }).click();
    await expect(page.locator(".chat-file-list li")).toHaveCount(3);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 780 : 960 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: folder + "/explorer-" + width + ".png",
        fullPage: true,
      });
    }
    await page.getByRole("button", { name: "Dossiers", exact: true }).click();
    await expect(page.locator("#settings")).toContainText(
      "Dossiers des conversations",
    );
    await page
      .getByRole("button", { name: "Dossier · Espace personnel", exact: true })
      .click();
    await expect(page.locator("#chat-file-filter")).toBeVisible();
    await page.keyboard.press("Escape");
    await page
      .locator(".desktop-sidebar [data-action=chat-file-explorer]")
      .click();
    await expect(page.locator("#chat-file-filter")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 320, height: 780 });
    await page
      .locator(".conversation-controls [data-action=chat-file-explorer]")
      .click();
    await expect(page.locator("#chat-file-filter")).toBeVisible();
    await page.keyboard.press("Escape");
    expect(new URL(page.url()).pathname).toContain(session);
    const nested = await page.evaluate(async () => {
      const { renderChatContent } = await import(
        document.scripts[0].src.replace("/main.js", "/chat-content.js")
      );
      const t = document.createElement("template");
      t.innerHTML = renderChatContent(
        "[![lié](/assets/logo.png)](https://example.test)",
      );
      return t.content.querySelectorAll("a button").length;
    });
    expect(nested).toBe(0);
    report.checks.inlineWorkspaceImageBeforeClickAndExplorerFromMenuDesktopAndHeader = true;
    report.checks.breadcrumbsDirectoryFilterRefreshAndWorkspaceChoice = true;
  }
  if (mediaReview) {
    await page
      .locator(
        ".chat-image:not(:has(.chat-image-preview)) [data-action=chat-image-toggle]",
      )
      .first()
      .click();
    await expect(
      page.locator('.chat-image img[src*="/assets/"]').first(),
    ).toBeHidden();
    expect(
      await page.evaluate(async () => {
        return (
          await import(
            "/assets/chat-content.js" +
              new URL(document.querySelector('script[type="module"]').src)
                .search
          )
        )
          .renderChatContent("![Logo](/assets/logo.png)")
          .includes("markdown-image-shell collapsed");
      }),
    ).toBe(true);
    await page
      .locator(
        ".chat-image:not(:has(.chat-image-preview)) [data-action=chat-image-toggle]",
      )
      .first()
      .click();
    await expect(
      page.locator('.chat-image img[src*="/assets/"]').first(),
    ).toBeVisible();
    await page
      .locator(
        ".chat-image:not(:has(.chat-image-preview)) [data-action=chat-image-open]",
      )
      .first()
      .click();
    await expect(page.locator(".chat-image-stage img")).toBeVisible();
    await page
      .getByRole("button", { name: "Taille réelle", exact: true })
      .click();
    await expect(page.locator(".chat-image-stage")).toHaveClass(/actual-size/);
    const [imageDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#settings a[download]").click(),
    ]);
    expect(await imageDownload.failure()).toBeNull();
    await page
      .getByRole("button", { name: "Adapter à l’écran", exact: true })
      .click();
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 780 : 960 });
      await page.screenshot({
        path: folder + "/image-" + width + ".png",
        fullPage: true,
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.keyboard.press("Escape");
    await page
      .getByRole("button", { name: "Document local", exact: true })
      .click();
    await expect(page.locator(".chat-file-text")).toHaveText(
      "Bonjour é\n<script>alert(1)</script>",
    );
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    await page
      .getByRole("button", { name: "Copier le texte", exact: true })
      .click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "Bonjour é\n<script>alert(1)</script>",
    );
    await page.getByRole("button", { name: "Retour", exact: true }).click();
    await page.getByRole("button", { name: /Rapport PDF avec/ }).click();
    await expect(
      page.getByRole("link", { name: "Ouvrir le PDF", exact: true }),
    ).toHaveAttribute("href", /^blob:/);
    if (pdfReview) {
      const reader = page.locator("#chat-pdf-reader"),
        canvas = reader.locator("canvas");
      await expect(canvas).toBeVisible();
      expect(
        await canvas.evaluate((c) => {
          const x = c.getContext("2d"),
            d = x.getImageData(0, 0, c.width, c.height).data;
          let colored = 0;
          for (let i = 0; i < d.length; i += 40)
            if (d[i + 3] && (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245))
              colored++;
          return colored > 10;
        }),
      ).toBe(true);
      await expect(reader.locator("#pdf-page-count")).toHaveText(
        /^1 \/ [2-9][0-9]*$/,
      );
      await expect(
        reader.getByRole("button", { name: "Page précédente", exact: true }),
      ).toBeDisabled();
      await page
        .getByRole("button", { name: "Page suivante", exact: true })
        .click();
      await expect(canvas).toHaveAttribute("aria-label", /^Page 2 /);
      await expect(reader.locator("#pdf-page-count")).toHaveText(/^2 \/ /);
      await page
        .getByRole("button", { name: "Page précédente", exact: true })
        .click();
      await expect(canvas).toHaveAttribute("aria-label", /^Page 1 /);
      const before = await canvas.evaluate((c) => c.width);
      await reader
        .getByRole("button", { name: "Agrandir", exact: true })
        .click();
      await expect
        .poll(() => canvas.evaluate((c) => c.width))
        .toBeGreaterThan(before);
      await reader
        .getByRole("button", { name: "Réduire", exact: true })
        .click();
      await expect(reader).toHaveAttribute("data-zoom", "1");
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: width < 700 ? 780 : 960 });
        await page
          .getByRole("button", { name: "Ajuster à la largeur", exact: true })
          .click();
        await expect
          .poll(() =>
            reader.evaluate((root) => {
              const c = root.querySelector("canvas");
              return !!c && c.getBoundingClientRect().width <= root.clientWidth;
            }),
          )
          .toBe(true);
        await page.screenshot({
          path: folder + `/reader-${width}.png`,
          fullPage: true,
        });
      }
      expect(
        page
          .workers()
          .some((w) => new URL(w.url()).pathname.endsWith("/pdf.worker.mjs")),
      ).toBe(true);
      expect(pdfCspErrors).toEqual([]);
      report.checks.realPdfPagesCanvasZoomResizeAndDeferredWorker = true;
    }
    const [pdfDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.locator("#settings a[download]").click(),
    ]);
    expect(pdfDownload.suggestedFilename()).toBe("Rapport de contrôle.pdf");
    const pdfPath = await pdfDownload.path();
    expect((await readFile(pdfPath)).subarray(0, 5).toString()).toBe("%PDF-");
    const [pdfTab] = await Promise.all([
      page.waitForEvent("popup"),
      page.getByRole("link", { name: "Ouvrir le PDF", exact: true }).click(),
    ]);
    await expect.poll(() => pdfTab.url()).toMatch(/^blob:/);
    await pdfTab.close();
    expect(await pdfDownload.failure()).toBeNull();
    await page.keyboard.press("Escape");
    await page.evaluate(async (session) => {
      const target = document.createElement("button");
      target.dataset.session = session;
      target.dataset.path = "slow";
      window.__filePending = (
        await import(
          document.scripts[0].src.replace("/main.js", "/chat-media.js")
        )
      ).chatMediaAction("chat-file-open", target);
    }, session);
    await expect(page.locator("#settings [role=status]")).toContainText(
      "Chargement",
    );
    await expect.poll(() => typeof releaseSlow).toBe("function");
    await page.keyboard.press("Escape");
    releaseSlow();
    await page.evaluate(() => window.__filePending);
    await expect(page.locator("#settings")).not.toBeVisible();
    const originalImage = await page
      .locator(".chat-image:not(:has(.chat-image-preview)) img")
      .first()
      .getAttribute("src");
    let imageRetries = 0;
    await page.route("**/assets/review-missing.png", (r) => {
      imageRetries++;
      return r.fulfill({ status: 404, body: "missing" });
    });
    await page
      .locator(".chat-image:not(:has(.chat-image-preview)) img")
      .first()
      .evaluate((img) => {
        img.src = "/assets/review-missing.png";
      });
    await expect(
      page.locator(".chat-image.has-error .chat-image-error").first(),
    ).toBeVisible();
    await page
      .locator(
        ".chat-image:not(:has(.chat-image-preview)) [data-action=chat-image-open]",
      )
      .first()
      .click();
    await expect(page.locator("#settings [role=alert]")).toBeVisible();
    const beforeRetry = imageRetries;
    await page.getByRole("button", { name: "Réessayer", exact: true }).click();
    await expect.poll(() => imageRetries).toBeGreaterThan(beforeRetry);
    await page.screenshot({ path: folder + "/image-error.png" });
    await page.keyboard.press("Escape");
    await page
      .locator(".chat-image:not(:has(.chat-image-preview)) img")
      .first()
      .evaluate((img, src) => {
        img.src = src;
      }, originalImage);
    // Read projection and actual voice action, with a browser synthesis stub: no model/audio service.
    await page.evaluate(() => {
      window.__spoken = [];
      window.speechSynthesis.speak = (u) => window.__spoken.push(u.text);
      window.speechSynthesis.cancel = () => {};
    });
    await page
      .locator(`[data-action=voice-read][data-mission="${source.id}"]`)
      .click();
    const spoken = await page.evaluate(() => window.__spoken[0]);
    expect(spoken).toContain("Un résultat lisible");
    expect(spoken).not.toContain("requestId");
    expect(spoken).not.toContain("```nora-ui");
    expect(spoken).not.toContain("chat-copy");
    expect(spoken).not.toContain("const message");
    await page
      .locator(`[data-action=voice-read][data-mission="${source.id}"]`)
      .click();
    const projection = await page.evaluate(async () => {
      const { chatSpeechText } = await import(
        document.scripts[0].src.replace("/main.js", "/chat-content.js")
      );
      return chatSpeechText(
        "# Titre\n\n**Bonjour** [ami](https://example.test/secret)\n\n```sh\nrm -rf example\n```\n\n```nora-ui\n" +
          JSON.stringify({
            requestId: "x",
            title: "Choix utile",
            questions: [
              {
                id: "q",
                type: "single",
                label: "Quel format ?",
                options: [
                  { id: "a", label: "Court" },
                  { id: "b", label: "Long" },
                ],
              },
            ],
          }) +
          "\n```",
      );
    });
    expect(projection).toContain("Choix utile");
    expect(projection).toContain("Quel format ?");
    expect(projection).toContain("Court");
    expect(projection).not.toMatch(
      /https:|rm -rf|requestId|Copier|lecture seule/,
    );
    // Open synthetic local targets through the same module and verify error states.
    for (const [path, message] of [
      ["missing", "déplacé ou supprimé"],
      ["huge", "8 Mio"],
      ["denied", "pas accessible"],
    ]) {
      await page.evaluate(
        async ({ session, path }) => {
          const target = document.createElement("button");
          target.dataset.session = session;
          target.dataset.path = path;
          await (
            await import(
              "/assets/chat-media.js" +
                new URL(document.querySelector('script[type="module"]').src)
                  .search
            )
          ).chatMediaAction("chat-file-open", target);
        },
        { session, path },
      );
      await expect(page.locator("#settings [role=alert]")).toContainText(
        message,
      );
      await page.keyboard.press("Escape");
    }
    await page.evaluate(async (session) => {
      const target = document.createElement("button");
      target.dataset.session = session;
      target.dataset.path = "picture.png";
      await (
        await import(
          document.scripts[0].src.replace("/main.js", "/chat-media.js")
        )
      ).chatMediaAction("chat-file-open", target);
    }, session);
    await expect(
      page.locator("#settings .file-media-preview img"),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 780 : 960 });
      await page
        .getByRole("button", { name: "Document local", exact: true })
        .click();
      await page.getByRole("button", { name: "Retour", exact: true }).click();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: folder + "/files-" + width + ".png",
        fullPage: true,
      });
      await page.keyboard.press("Escape");
    }
    expect(posts).toHaveLength(0);
    report.checks.imagesCollapseZoomDownloadAndFilesTextPdfDirectoryErrors = true;
    report.checks.voiceReadsReadableProjectionWithoutCommandsOrFormJson = true;
    await page.setViewportSize({ width: 320, height: 780 });
  }

  if (pdfReview) {
    const open = async (targetPage, path) => {
      await targetPage.evaluate(
        async ({ session, path }) => {
          const button = document.createElement("button");
          button.dataset.session = session;
          button.dataset.path = path;
          await (
            await import(
              "/assets/chat-media.js" +
                new URL(document.querySelector('script[type="module"]').src)
                  .search
            )
          ).chatMediaAction("chat-file-open", button);
        },
        { session, path },
      );
    };
    await open(page, "texte.pdf");
    await expect(page.locator("#chat-pdf-reader canvas")).toBeVisible();
    await expect(page.locator("#chat-pdf-reader .textLayer")).toContainText(
      "Nora PDF selection",
    );
    await page.keyboard.press("Escape");
    for (const [path, message] of [
      ["broken.pdf", "Lecture du PDF impossible"],
      ["password.pdf", "mot de passe"],
    ]) {
      await open(page, path);
      await expect(page.locator("#chat-pdf-reader [role=alert]")).toContainText(
        message,
      );
      await expect(
        page.getByRole("link", { name: "Ouvrir le PDF", exact: true }),
      ).toBeVisible();
      await expect(
        page.locator(".file-preview-actions a[download]"),
      ).toBeVisible();
      await page.screenshot({ path: folder + `/${path}.png` });
      await page.keyboard.press("Escape");
      await expect
        .poll(
          () =>
            page
              .workers()
              .filter((w) =>
                new URL(w.url()).pathname.endsWith("/pdf.worker.mjs"),
              ).length,
        )
        .toBe(0);
    }
    emulateOldWorker = true;
    const compatibility = await context.newPage();
    compatibility.on("pageerror", (e) => report.errors.push(e.message));
    await compatibility.goto(origin + "/conversations/" + session);
    await expect(compatibility.locator(".chat-rich h1")).toBeVisible();
    await compatibility.evaluate(() =>
      Object.defineProperty(Promise, "withResolvers", {
        value: undefined,
        configurable: true,
        writable: true,
      }),
    );
    await open(compatibility, "rapport.pdf");
    await expect(
      compatibility.locator("#chat-pdf-reader canvas"),
    ).toBeVisible();
    expect(oldWorkerResponses).toBeGreaterThan(0);
    const actualWorker = compatibility
      .workers()
      .find((w) => new URL(w.url()).pathname.endsWith("/pdf.worker.mjs"));
    expect(actualWorker).toBeTruthy();
    const { version: buildVersion } = JSON.parse(
      await readFile("apps/web/dist/build.json", "utf8"),
    );
    expect(new URL(actualWorker.url()).searchParams.get("v")).toBe(
      buildVersion,
    );
    report.checks.pdfWorkerMatchesBuildVersion = true;
    expect(
      await actualWorker.evaluate(() => typeof Promise.withResolvers),
    ).toBe("function");
    report.checks.windowAndRealWorkerWithoutPromiseWithResolvers = true;
    await compatibility.keyboard.press("Escape");
    await compatibility.close();
    emulateOldWorker = false;
    for (const resource of ["pdf.mjs", "pdf.worker.mjs"]) {
      const failed = await context.newPage();
      failed.on("pageerror", (e) => report.errors.push(e.message));
      await failed.route(
        (url) => url.pathname.endsWith("/vendor/pdfjs/" + resource),
        (r) => r.abort(),
      );
      await failed.goto(origin + "/conversations/" + session);
      await expect(failed.locator(".chat-rich h1")).toBeVisible();
      await open(failed, "rapport.pdf");
      await expect(
        failed.locator("#chat-pdf-reader [role=alert]"),
      ).toBeVisible();
      await expect(
        failed.getByRole("link", { name: "Ouvrir le PDF", exact: true }),
      ).toBeVisible();
      await expect(
        failed.locator(".file-preview-actions a[download]"),
      ).toBeVisible();
      await failed.keyboard.press("Escape");
      await expect(failed.locator("#prompt")).toBeVisible();
      await failed.close();
    }
    await open(page, "rapport.pdf");
    await page.keyboard.press("Escape");
    await expect
      .poll(
        () =>
          page
            .workers()
            .filter((w) =>
              new URL(w.url()).pathname.endsWith("/pdf.worker.mjs"),
            ).length,
      )
      .toBe(0);
    await expect(page.locator("#prompt")).toBeVisible();
    report.checks.corruptProtectedDependencyFailureCompatibilityAndCloseRelease = true;
  }
  if (copyReview) {
    await page
      .locator(".chat-table [data-action=chat-copy-table]")
      .first()
      .click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "Projet\tAvancement\tProchaine action\nUn nom de projet particulièrement long pour vérifier le petit écran\tEn cours\tPréparer une réponse complète\nNora\tTerminé\tVérifier les captures",
    );
    const commandBlock = page
      .locator(".chat-code")
      .filter({ has: page.locator("code", { hasText: "printf" }) });
    const commandCopy = commandBlock.locator("[data-action=chat-copy-code]");
    await commandCopy.click();
    await commandCopy.click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      command,
    );
    await expect(commandCopy).toHaveText("Copié");
    await expect(commandCopy).toHaveText("Copier", { timeout: 3000 });
    await expect(commandCopy).not.toHaveAttribute("aria-label", "Copié");
    const textBlock = page
      .locator(".chat-code")
      .filter({ has: page.locator("code", { hasText: "Bonjour Jérôme" }) });
    await textBlock.locator("[data-action=chat-copy-code]").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      readyText,
    );
    const inline = page
      .locator(".chat-inline-code")
      .filter({ has: page.locator("code", { hasText: "APP_NAME=" }) });
    await inline.locator("button").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      inlineText,
    );
    const quote = page
      .locator("blockquote")
      .filter({ hasText: "Bonjour en citation." });
    await quote.locator(":scope > .chat-quote-copy").click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "Bonjour en citation.\n\nAdresse : nora@example.test\n\nÀ bientôt.",
    );
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 780 : 960 });
      await textBlock.scrollIntoViewIfNeeded();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: folder + "/copy-" + width + ".png",
        fullPage: true,
      });
    }
    await page.evaluate(() => {
      window.__clipboardNative = navigator.clipboard;
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async () => {
            throw new DOMException("Refus de test", "NotAllowedError");
          },
        },
        configurable: true,
      });
    });
    await commandCopy.click();
    await expect(page.locator("#chat-copy-manual")).toHaveValue(command);
    await expect(page.locator("#chat-copy-manual")).toHaveAttribute(
      "readonly",
      "",
    );
    expect(
      await page
        .locator("#chat-copy-manual")
        .evaluate(
          (n) => n.selectionStart === 0 && n.selectionEnd === n.value.length,
        ),
    ).toBe(true);
    await page.setViewportSize({ width: 320, height: 780 });
    await page.screenshot({ path: folder + "/manual-320.png", fullPage: true });
    await page.keyboard.press("Escape");
    await page.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: window.__clipboardNative,
        configurable: true,
      }),
    );
    await expect(commandCopy).toHaveText("Copier");
    expect(posts).toHaveLength(0);
    report.checks.preciseCodeInlineQuoteCopyFeedbackAndManualFallback = true;
  }

  await page.locator("#prompt").fill("Mon brouillon à conserver");
  // Seed the already-attached fixture state; native file picker qualification is separate.
  await page.evaluate(async () => {
    const { state } = await import(
      document.scripts[0].src.replace("/main.js", "/state.js")
    );
    state.attachments = [
      {
        id: "fixture-attachment",
        name: "brouillon.txt",
        text: "texte de pièce jointe à conserver",
        bytes: 40,
      },
    ];
    (
      await import(document.querySelector('script[type="module"]').src)
    ).render();
  });
  await expect(page.locator(".attachment-count")).toHaveText("1");

  await page
    .getByRole("button", { name: "Résumé court", exact: true })
    .evaluate((button) => {
      button.click();
      button.click();
    });
  await expect.poll(() => posts.length).toBe(1);
  expect(posts[0].body.sessionId).toBe(session);
  expect(posts[0].body.prompt).toContain(
    "nora-interaction-response:" + source.id + ":choix",
  );
  expect(posts[0].body.prompt).not.toContain("Mon brouillon");
  expect(posts[0].body.prompt).not.toContain("texte de pièce jointe");
  await expect(page.locator(".attachment-count")).toHaveText("1");

  await expect(page.locator("#prompt")).toHaveValue(
    "Mon brouillon à conserver",
  );
  await expect(page.locator(".chat-form.resolved")).toContainText(
    "Réponse envoyée",
  );
  await page.reload();
  await expect(page.locator(".chat-form.resolved")).toContainText(
    "Réponse envoyée",
  );
  expect(posts).toHaveLength(1);
  report.checks.quickChoiceSameThreadPreservedDraftAndReload = true;
  add(block(multi));
  await page.reload();
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  await expect(page.locator(".chat-form-error").last()).toContainText(
    "Quelles rubriques",
  );
  expect(posts).toHaveLength(1);
  await expect(page.locator(".chat-form input:checked")).toHaveCount(0);
  await page.locator("input[name=zones][value=a]").check();
  await page.locator("input[name=zones][value=b]").check();
  await page.locator("input[name=zones][value=c]").check();
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  await expect(page.locator(".chat-form-error").last()).toContainText(
    "1 à 2 choix",
  );
  expect(posts).toHaveLength(1);
  await page.locator("input[name=zones][value=c]").uncheck();

  await page.locator("input[name=titre]").fill("Un rapport utile");
  await page.locator("input[name=ton][value=simple]").check();
  // Trigger an ordinary preference/navigation rerender without sending the form.
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("input[name=titre]")).toHaveValue(
    "Un rapport utile",
  );
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width < 700 ? 780 : 960 });
    await page.locator(".chat-form").last().scrollIntoViewIfNeeded();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: folder + "/form-" + width + ".png",
      fullPage: true,
    });
  }
  loseReply = true;
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  await expect(
    page.locator(".chat-form [data-action=verify-send]"),
  ).toBeVisible();
  const key = posts.at(-1).key;
  expect(key).toMatch(/^[a-f0-9-]{36}$/);
  await page.locator(".chat-form [data-action=verify-send]").click();
  await expect(page.locator(".chat-form.resolved")).toHaveCount(2);
  expect(posts.at(-1).key).toBe(key);
  expect(receipts.size).toBe(2);
  await expect(page.locator("#prompt")).toHaveValue(
    "Mon brouillon à conserver",
  );
  report.checks.validationPollingAndUnknownSendUsesSameReceipt = true;
  add(block({ ...form, requestId: "conflit" }));
  await page.reload();
  conflictReply = true;
  await page.getByRole("button", { name: "Résumé court", exact: true }).click();
  await expect(page.locator(".chat-form.resolved")).toHaveCount(3);
  expect(
    await page.evaluate(
      () =>
        Object.keys(sessionStorage).find((k) =>
          k.startsWith("nora-pending-send"),
        ) ?? null,
    ),
  ).toBeNull();
  expect(receipts.size).toBe(3);
  report.checks.conflictingAnswerReconciledByReadingHistoryWithoutReplay = true;

  add('```nora-ui\n{"requestId":"bad","title":"Invalide","questions":[]}\n```');
  await page.reload();
  await expect(page.locator(".chat-code code").last()).toContainText(
    "Invalide",
  );
  if (faithfulReview) {
    const photos = await page.evaluate(() =>
      [
        [1280, 720],
        [720, 1280],
      ].map(([w, h]) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const x = c.getContext("2d");
        x.fillStyle = "#dceee8";
        x.fillRect(0, 0, w, h);
        x.fillStyle = "#2d6d91";
        x.fillRect(w * 0.08, h * 0.08, w * 0.84, h * 0.5);
        x.fillStyle = "#176b5c";
        x.beginPath();
        x.moveTo(0, h);
        x.lineTo(w * 0.45, h * 0.35);
        x.lineTo(w, h);
        x.fill();
        x.fillStyle = "#f3b590";
        x.beginPath();
        x.arc(w * 0.75, h * 0.25, Math.min(w, h) * 0.08, 0, Math.PI * 2);
        x.fill();
        return c.toDataURL("image/png");
      }),
    );
    source.result = `![Paysage de qualification au nom volontairement très long pour vérifier la troncature](${photos[0]})\n\n![Portrait de qualification](${photos[1]})`;
    await page.reload();
    await expect(page.locator(".markdown-image-shell")).toHaveCount(2);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 780 : 960 });
      for (const [index, name] of [
        [0, "landscape"],
        [1, "portrait"],
      ]) {
        const card = page.locator(".markdown-image-shell").nth(index);
        await card.scrollIntoViewIfNeeded();
        const geometry = await card.evaluate((el) => {
          const bar = el.querySelector(".markdown-image-toolbar"),
            img = el.querySelector("img");
          return {
            toolbar: bar.getBoundingClientRect().height,
            actions: bar.textContent.trim(),
            image: img.getBoundingClientRect().height,
            overflow: el.scrollWidth > el.clientWidth,
          };
        });
        expect(geometry.toolbar).toBe(41);
        expect(geometry.actions).not.toMatch(/Télécharger|Réduire|Agrandir/);
        expect(geometry.image).toBeLessThanOrEqual(
          Math.min((width < 700 ? 780 : 960) * 0.62, 560) + 1,
        );
        expect(geometry.overflow).toBe(false);
        expect(
          await card.evaluate(
            (el) =>
              el.getBoundingClientRect().height <=
              el.closest(".content").clientHeight,
          ),
        ).toBe(true);
        await page.screenshot({
          path: folder + `/${name}-${width}.png`,
          fullPage: true,
        });
      }
    }
    const card = page.locator(".markdown-image-shell").last();
    await card
      .locator(".markdown-image-toolbar [data-action=chat-image-toggle]")
      .click();
    await expect(card.locator(".markdown-image-preview")).toBeHidden();
    await expect(card.locator(".markdown-image-reopen")).toBeVisible();
    await card.locator(".markdown-image-reopen").click();
    await expect(card.locator(".markdown-image-preview")).toBeVisible();
    denseFiles = true;
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 700 ? 780 : 960 });
      await page
        .locator(".conversation-controls [data-action=chat-file-explorer]")
        .click();
      await expect(page.locator(".file-entry")).toHaveCount(27);
      const measurements = await page.locator("#settings").evaluate((el) => ({
        header: el
          .querySelector(".file-explorer-heading")
          .getBoundingClientRect().height,
        crumb: el.querySelector(".file-breadcrumb").getBoundingClientRect()
          .height,
        row: el.querySelector(".file-entry").getBoundingClientRect().height,
        footer: el
          .querySelector(".file-explorer-footer")
          .getBoundingClientRect().height,
        width: el.getBoundingClientRect().width,
        overflow: el.scrollWidth > el.clientWidth,
      }));
      expect(measurements.header).toBe(62);
      expect(measurements.crumb).toBe(42);
      expect(measurements.row).toBe(64);
      expect(measurements.footer).toBe(42);
      expect(measurements.width).toBe(
        width < 680 ? width : Math.min(720, width * 0.96),
      );
      expect(measurements.overflow).toBe(false);
      await page.screenshot({
        path: folder + `/dense-explorer-${width}.png`,
        fullPage: true,
      });
      await page.locator("#chat-file-filter").fill("qualification");
      await expect(page.locator("#chat-file-count")).toHaveText("24 éléments");
      await page.locator("#chat-file-filter").fill("contrôle");
      await expect(page.locator("#chat-file-count")).toHaveText("1 élément");
      await page
        .getByRole("button", { name: "Texte de contrôle.md", exact: true })
        .click();
      await expect(page.locator(".file-preview")).toBeVisible();
      await expect(page.locator("#settings .markdown-image-shell")).toHaveCount(
        0,
      );
      await page.screenshot({
        path: folder + `/text-preview-${width}.png`,
        fullPage: true,
      });
      await page.getByRole("button", { name: "Retour", exact: true }).click();
      await expect(page.locator("#chat-file-filter")).toHaveValue("contrôle");
      await expect(page.locator("#chat-file-count")).toHaveText("1 élément");
      await page.keyboard.press("Escape");
    }
    report.checks.referenceImageCardsAndDenseExplorerGeometry = true;
  }
  expect(report.errors).toEqual([]);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    folder + "/browser.json",
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
