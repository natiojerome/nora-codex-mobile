import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fixturePath, sessionInUrl } from "./routing-fixture.mjs";
import { sessionFixture } from "./session-fixture.mjs";
const copyReview = process.argv.includes("--copy-review");
const dist = path.resolve("apps/web/dist"),
  folder = copyReview
    ? "output/playwright/chat-copy"
    : "output/playwright/rich-chat";
const server = createServer(async (req, res) => {
  try {
    const file = path.resolve(
      dist,
      "." + fixturePath(new URL(req.url, "http://fixture").pathname),
    );
    if (!file.startsWith(dist + path.sep)) return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".js": "text/javascript",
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
    res.end(await readFile(file));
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
  rich +
    copyExtras +
    "\n\n![Logo](/assets/logo.png)\n\n![Image externe](https://external.test/image.png)\n\n[Document local](/projects/exemple/rapport.md)",
);
const browser = await chromium.launch(),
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
      send = (body, status = 200) => route.fulfill({ status, json: body });
    if (p === "/ui/session")
      return send({
        authenticated: true,
        accountRequired: true,
        configured: true,
        account: { id: session, email: "fixture@example.test" },
      });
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
  await page.goto(origin + "/conversations/" + session);
  await expect(page.locator(".chat-rich h1")).toContainText(
    "Un résultat lisible",
  );
  await expect(page.locator(".chat-rich strong").first()).toHaveText("gras");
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
  await page.getByRole("button", { name: "Agrandir", exact: true }).click();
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
  await expect(page.locator(".chat-rich img")).toHaveCount(1);
  expect(
    await page
      .locator(".chat-rich img")
      .evaluate((img) => img.complete && img.naturalWidth > 0),
  ).toBe(true);
  await expect(
    page.getByRole("link", { name: "Image externe", exact: true }),
  ).toHaveAttribute("href", "https://external.test/image.png");
  await expect(page.locator('.chat-rich a[href^="/projects"]')).toHaveCount(0);
  const readonly = await page.evaluate(
    async (block) =>
      (await import("/assets/chat-content.js")).renderChatContent(block),
    block(form),
  );
  expect(readonly).toContain("lecture seule");
  expect(readonly).not.toContain("data-chat-form");
  const checklist = await page.evaluate(async () =>
    (await import("/assets/chat-content.js")).renderChatContent(
      "- [x] Fait\n- [ ] À faire",
    ),
  );
  expect(checklist).toContain("☑");
  expect(checklist).toContain("☐");
  expect(checklist).not.toContain("<input");
  report.checks.markdownSanitizedTablesModesAndCodeCopy = true;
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
    const { state } = await import("/assets/state.js");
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
  await expect(page.locator(".attached-files")).toContainText("brouillon.txt");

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
  await expect(page.locator(".attached-files")).toContainText("brouillon.txt");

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
    await page.evaluate(() => sessionStorage.getItem("nora-pending-send")),
  ).toBeNull();
  expect(receipts.size).toBe(3);
  report.checks.conflictingAnswerReconciledByReadingHistoryWithoutReplay = true;

  add('```nora-ui\n{"requestId":"bad","title":"Invalide","questions":[]}\n```');
  await page.reload();
  await expect(page.locator(".chat-code code").last()).toContainText(
    "Invalide",
  );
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
