import { chromium, expect } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
const folder = path.resolve("design/explorations/traverse/site"),
  out = path.resolve("qualification/ui/traverse");
const server = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, "http://localhost"),
      f = path.resolve(
        folder,
        "." + (u.pathname === "/" ? "/index.html" : u.pathname),
      );
    if (!f.startsWith(folder + path.sep)) return res.writeHead(403).end();
    res.setHeader(
      "Content-Type",
      {
        ".html": "text/html",
        ".css": "text/css",
        ".js": "text/javascript",
        ".png": "image/png",
        ".ttf": "font/ttf",
        ".txt": "text/plain",
      }[path.extname(f)] || "application/octet-stream",
    );
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'self'",
    );
    res.end(await readFile(f));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({ headless: true });
const report = {
  at: new Date().toISOString(),
  passed: false,
  prototype: true,
  apiCalls: 0,
  errors: [],
  screens: [],
  checks: {},
};
try {
  await mkdir(out, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 360, height: 780 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  await context.route("**/ui/**", (r) => {
    report.apiCalls++;
    return r.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /Content Security Policy|Refused to/.test(m.text())
    )
      report.errors.push(m.text());
  });
  const ready = async () => {
    await page.locator("body.ready").waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  const shot = async (name) => {
    await ready();
    await page.evaluate(
      () =>
        document.activeElement instanceof HTMLElement &&
        document.activeElement.blur(),
    );
    const file = path.join(out, name + ".png");
    await page.screenshot({ path: file });
    report.screens.push(path.relative(process.cwd(), file));
  };
  for (const [width, height] of [
    [320, 568],
    [360, 780],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (const view of [
      "conversation",
      "home",
      "threads",
      "projects",
      "prompts",
      "settings",
      "connections",
      "agents",
      "agent?id=lin",
      "skills",
      "skill?id=revue",
      "personas",
      "project?name=Nora",
      "automations",
      "memory",
      "files",
      "preferences",
      "welcome",
      "login",
      "register",
      "providers",
      "chatgpt-connect",
      "chatgpt-wait",
      "chatgpt-expired",
      "api-key?provider=openrouter",
      "setup-model",
      "setup-persona",
      "ready",
    ]) {
      await page.goto(origin + "/#" + view);
      await ready();
      const titles = {
        conversation: "Interface mobile",
        home: "À trancher",
        threads: "Conversations",
        projects: "Projets",
        prompts: "Prompts",
        settings: "Modèles",
        connections: "Connexions",
        agents: "L’équipe",
        agent: "Lin",
        skills: "Skills",
        skill: "Revue de code",
        personas: "Personnalités",
        project: "Nora",
        automations: "Automatisations",
        memory: "Mémoire",
        files: "Fichiers",
        preferences: "Réglages",
        welcome: "Tout commencepar ton espace.",
        login: "Ton compte Nora",
        register: "Créer ton compte",
        providers: "Avec quel moteur ?",
        "chatgpt-connect": "Connecter ChatGPT",
        "chatgpt-wait": "En attente de ton accord",
        "chatgpt-expired": "Autorisation expirée",
        "api-key": "Connecter OpenRouter",
        "setup-model": "Choisis ton modèle",
        "setup-persona": "Quelle Nora ?",
        ready: "Nora est prête.",
      };
      await expect(page.locator(".page h1")).toHaveText(
        titles[view.split("?")[0]],
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(
        await page
          .locator(".page")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      ).toBe(true);
      const imgs = await page
        .locator("img")
        .evaluateAll((xs) => xs.every((i) => i.complete && i.naturalWidth > 0));
      expect(imgs).toBe(true);
      if (width === 360 || width === 320)
        await shot(view.replaceAll(/[^a-z0-9-]/gi, "-") + "-" + width);
      if (width === 1440 && view === "conversation") await shot("desktop");
    }
    await page.goto(origin + "/#conversation");
    await ready();
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const menu = page.locator("#sheet");
    await expect(menu).toBeVisible();
    expect(
      await menu
        .locator(".sheet-body")
        .evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
    ).toBe(true);
    await expect(menu.locator(".traverse-menu-list a")).toHaveCount(4);
    await page
      .locator('[data-action="studio-menu-tab"][data-value="nora"]')
      .click();
    await expect(
      menu.locator('.traverse-menu-list a[href="#agents"]'),
    ).toBeVisible();
    await expect(
      menu.locator('.traverse-menu-list a[href="#skills"]'),
    ).toBeVisible();
    await expect(
      menu.locator('.traverse-menu-list a[href="#personas"]'),
    ).toBeVisible();
    expect(
      await menu
        .locator(".sheet-body")
        .evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
    ).toBe(true);
    if (width === 360 || width === 320) await shot("menu-" + width);
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(
        await menu.evaluate((e) => e.contains(document.activeElement)),
      ).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(menu).not.toBeVisible();
    await page.locator(".model-trigger").click();
    await expect(page.locator("#sheet.models")).toBeVisible();
    const apply = await page
      .getByRole("button", { name: "Utiliser ce modèle", exact: true })
      .boundingBox();
    expect(apply.y + apply.height).toBeLessThanOrEqual(height);
    const effort = await page.locator(".effort .segments").boundingBox(),
      footer = await page.locator("#sheet .sheet-footer").boundingBox();
    expect(effort.y + effort.height).toBeLessThanOrEqual(footer.y);
    if (width === 360 || width === 320) await shot("models-" + width);
    await page.keyboard.press("Escape");
  }
  report.checks.responsiveScreensAndOverlays = true;
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(origin + "/#conversation");
  await ready();
  await page
    .getByRole("button", { name: "Renommer la conversation", exact: true })
    .click();
  await page.getByLabel("Titre", { exact: true }).fill("Nora sur téléphone");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page.reload();
  await ready();
  await expect(page.locator("h1")).toHaveText("Nora sur téléphone");
  report.checks.renamePersists = true;
  await page.locator(".model-trigger").click();
  await page.locator('[data-id="astra"]').click();
  await page.locator('[data-action="effort"][data-value="high"]').click();
  await page
    .getByRole("button", { name: "Utiliser ce modèle", exact: true })
    .click();
  await expect(page.locator(".model-trigger")).toContainText("Astra");
  await page.goto(origin + "/#settings");
  await page.locator(".default-model").click();
  await page.locator('[data-id="sol"]').click();
  await page
    .getByRole("button", { name: "Utiliser ce modèle", exact: true })
    .click();
  await page.goto(origin + "/#conversation");
  await expect(page.locator(".model-trigger")).toContainText("Astra");
  report.checks.defaultSeparateFromConversation = true;
  await page.locator(".model-trigger").click();
  await page.locator('[data-action="provider"]').click();
  await page
    .locator('[data-action="choose-provider"][data-id="openrouter"]')
    .click();
  await page.locator('[data-action="model-filter"][data-value="free"]').click();
  await expect(page.locator(".model-option")).toHaveCount(1);
  await expect(page.locator(".model-option")).toContainText("Nemotron");
  await page.keyboard.press("Escape");
  await expect(page.locator(".model-trigger")).toContainText("Astra");
  report.checks.customProviderAndModelControls = true;
  await page.goto(origin + "/#projects");
  await page
    .getByRole("button", { name: "Nouveau projet", exact: true })
    .click();
  await shot("project-form-320");
  await page.getByLabel("Nom", { exact: true }).fill("Projet test");
  await page
    .getByLabel("Objectif", { exact: true })
    .fill("Valider le parcours");
  await page
    .getByRole("button", { name: "Créer le projet", exact: true })
    .click();
  await expect(page.locator(".traverse-project-row").first()).toContainText(
    "Projet test",
  );
  await page.reload();
  await expect(page.locator(".traverse-project-row").first()).toContainText(
    "Projet test",
  );
  report.checks.customProjectFormAndFab = true;
  await page.goto(origin + "/#threads");
  await page
    .getByRole("button", { name: "Nouvelle conversation", exact: true })
    .click();
  await expect(page.locator("h1")).toHaveText("Nouvelle conversation");
  await page.locator('textarea[name="message"]').fill("Une demande de test");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await page.reload();
  await expect(page.locator(".message")).toContainText("Une demande de test");
  await page.goto(origin + "/#threads");
  await page.getByRole("button", { name: /Nora sur téléphone/ }).click();
  await expect(page.locator("h1")).toHaveText("Nora sur téléphone");
  await expect(page.locator(".model-trigger")).toContainText("Astra");
  report.checks.threadsRemainSeparate = true;
  await page.goto(origin + "/#prompts");
  await page
    .getByRole("button", { name: "Nouveau prompt", exact: true })
    .click();
  await page.getByLabel("Nom", { exact: true }).fill("Mon prompt");
  await page.getByLabel("Prompt", { exact: true }).fill("Sois concis.");
  await page
    .getByRole("button", { name: "Créer le prompt", exact: true })
    .click();
  await expect(page.locator(".prompt-row").last()).toContainText("Mon prompt");
  report.checks.promptForm = true;
  await page.goto(origin + "/#preferences");
  await page
    .getByRole("switch", { name: "Lecture vocale", exact: true })
    .click();
  await expect(
    page.getByRole("switch", { name: "Lecture vocale", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await page.reload();
  await expect(
    page.getByRole("switch", { name: "Lecture vocale", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  report.checks.customSwitches = true;
  await page.goto(origin + "/#agents");
  await expect(page.locator(".agent-card")).toHaveCount(4);
  await page.locator('[data-action="studio-agent"][data-id="lin"]').click();
  await expect(page.locator("h1")).toHaveText("Lin");
  await page.locator('[data-action="studio-agent-model"]').click();
  await page.locator('[data-id="astra"]').click();
  await page
    .getByRole("button", { name: "Utiliser ce modèle", exact: true })
    .click();
  await expect(
    page.locator('[data-action="studio-agent-model"]'),
  ).toContainText("Astra");
  await page.locator('[data-action="studio-agent-skills"]').click();
  await page
    .locator('[data-action="studio-pick-skill"][data-id="veille"]')
    .click();
  await page.getByRole("button", { name: "Terminé", exact: true }).click();
  await expect(page.locator(".chip-wrap")).toContainText("Recherche sourcée");
  await page.reload();
  await expect(page.locator(".chip-wrap")).toContainText("Recherche sourcée");
  report.checks.agentModelAndSkillsPersist = true;
  await page.goto(origin + "/#skills");
  await page.getByLabel("Chercher un skill", { exact: true }).fill("recherche");
  await expect(page.locator(".skill-row")).toHaveCount(1);
  await page.locator(".skill-row").click();
  await page.locator('[data-action="studio-skill-source"]').click();
  await expect(page.locator(".source-code")).toContainText("name: veille");
  await page.keyboard.press("Escape");
  report.checks.skillSearchAndStandardSource = true;
  await page.goto(origin + "/#personas");
  await page
    .locator('[data-action="studio-default-persona"][data-id="complice"]')
    .click();
  await page.getByRole("slider", { name: "Humour", exact: true }).focus();
  await page.keyboard.press("End");
  await page.reload();
  await expect(
    page.getByRole("slider", { name: "Humour", exact: true }),
  ).toHaveValue("5");
  await page.goto(origin + "/#conversation");
  await page.locator('[data-action="studio-thread-persona"]').click();
  await page
    .locator('[data-action="studio-persona-pick"][data-id="capitaine"]')
    .click();
  await page.reload();
  await expect(page.locator(".persona-context")).toContainText("Capitaine");
  report.checks.personalityAndPerThreadScope = true;
  await page.goto(origin + "/#project?name=Nora&tab=team");
  await page.getByRole("radio", { name: "Équipe", exact: true }).click();
  await expect(page.locator(".project-crew")).toContainText("Lin");
  await page.locator('[data-action="studio-project-skills"]').click();
  await page
    .locator('[data-action="studio-pick-skill"][data-id="synthese"]')
    .click();
  await page.getByRole("button", { name: "Terminé", exact: true }).click();
  await expect(page.locator(".chip-wrap")).toContainText("Synthèse courte");
  report.checks.projectTeamAndSkills = true;
  await page.goto(origin + "/#automations");
  await page
    .getByRole("button", { name: "Nouvelle routine", exact: true })
    .click();
  await page.getByLabel("Nom", { exact: true }).fill("Commande de test");
  await page.getByRole("radio", { name: "Commande", exact: true }).click();
  await page.getByLabel("Commande", { exact: true }).fill("git status");
  await page
    .getByRole("button", { name: "Enregistrer la routine", exact: true })
    .click();
  await expect(page.locator(".routine-row").last()).toContainText("Sans LLM");
  await page.getByRole("radio", { name: "Événements", exact: true }).click();
  await page
    .getByRole("button", { name: "Simuler le déclenchement", exact: true })
    .click();
  await expect(page.locator("#sheet")).toContainText(
    "Brouillon de démonstration",
  );
  await page.keyboard.press("Escape");
  await page.getByRole("radio", { name: "File", exact: true }).click();
  const count = Number(await page.locator(".stepper output").innerText());
  await page
    .getByRole("button", { name: "Augmenter le parallélisme", exact: true })
    .click();
  await expect(page.locator(".stepper output")).toHaveText(String(count + 1));
  report.checks.nonLlmRoutineEventsAndQueue = true;
  await page.goto(origin + "/#files");
  await page
    .locator('[data-action="studio-file"][data-name="AGENTS.md"]')
    .click();
  await page
    .getByLabel("Contenu du fichier", { exact: true })
    .fill("# Consignes de démonstration");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await page.reload();
  await page
    .locator('[data-action="studio-file"][data-name="AGENTS.md"]')
    .click();
  await expect(
    page.getByLabel("Contenu du fichier", { exact: true }),
  ).toHaveValue("# Consignes de démonstration");
  await page.keyboard.press("Escape");
  report.checks.localWorkspaceEditor = true;
  await page.goto(origin + "/#personas");
  await page
    .getByRole("button", { name: "Nouvelle personnalité", exact: true })
    .click();
  await page
    .getByLabel("Nom", { exact: true })
    .fill("Sur mesure <img src=x onerror=alert(1)>");
  await page.getByLabel("Ton", { exact: true }).fill("Calme");
  await page
    .getByLabel("Prompt", { exact: true })
    .fill("Reste calme et concise.");
  await page
    .getByRole("button", { name: "Créer la personnalité", exact: true })
    .click();
  await page.reload();
  await expect(
    page.locator('.persona-presets [aria-checked="true"]'),
  ).toContainText("Sur mesure");
  await expect(page.locator("img[onerror]")).toHaveCount(0);
  await page.goto(origin + "/#agents");
  await page.getByRole("button", { name: "Nouvel agent", exact: true }).click();
  await page.getByLabel("Nom", { exact: true }).fill("Vega");
  await page.getByLabel("Rôle", { exact: true }).fill("Documentation");
  await page
    .getByRole("button", { name: "Créer l’agent", exact: true })
    .click();
  await expect(page.locator("h1")).toHaveText("Vega");
  const agentAction = await page
    .locator(".detail-action .primary")
    .boundingBox();
  expect(agentAction.y + agentAction.height).toBeLessThanOrEqual(568);
  await page.goto(origin + "/#skills");
  await page
    .getByRole("button", { name: "Nouveau skill", exact: true })
    .click();
  await page.getByLabel("Nom", { exact: true }).fill("Relire la documentation");
  await page
    .getByLabel("Quand l’utiliser", { exact: true })
    .fill("Quand une documentation change.");
  await page
    .getByLabel("Procédure", { exact: true })
    .fill("Lire les pages et vérifier les liens.");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Relire la documentation");
  await expect(page.locator("img[onerror]")).toHaveCount(0);
  report.checks.customAgentSkillAndPersonalityCreation = true;
  await page.goto(origin + "/#preferences");
  await expect(page.locator("h1")).toHaveText("Réglages");
  const read = page.getByRole("switch", {
    name: "Lecture vocale",
    exact: true,
  });
  await read.click();
  await page
    .getByRole("switch", { name: "Notifications", exact: true })
    .click();
  await page.reload();
  await expect(
    page.getByRole("switch", { name: "Notifications", exact: true }),
  ).toHaveAttribute("aria-checked", "false");
  report.checks.preferencesHaveTheirOwnScreen = true;

  await page.goto(origin + "/#welcome");
  await page.getByRole("button", { name: "Me connecter", exact: true }).click();
  await page.locator('[name="demo-email"]').fill("qa@example.test");
  await page.locator('[name="demo-pass"]').fill("QA_PASSWORD_NOT_REAL");
  await page.getByRole("button", { name: "Me connecter", exact: true }).click();
  await expect(page).toHaveURL(/#providers$/);
  expect(
    await page.evaluate(() => JSON.stringify(Object.entries(localStorage))),
  ).not.toContain("QA_PASSWORD_NOT_REAL");
  expect(
    await page.evaluate(() => JSON.stringify(Object.entries(localStorage))),
  ).not.toContain("qa@example.test");
  await page
    .locator('[data-action="entry-provider"][data-id="chatgpt"]')
    .click();
  await page
    .getByRole("button", { name: "Ouvrir OpenAI", exact: true })
    .click();
  await expect(page).toHaveURL(/chatgpt-wait/);
  await page
    .getByRole("button", { name: "Voir l’expiration", exact: true })
    .click();
  await expect(page.locator("h1")).toHaveText("Autorisation expirée");
  await page
    .getByRole("button", { name: "Réessayer", exact: true })
    .first()
    .click();
  await expect(page.locator("h1")).toHaveText("Connecter ChatGPT");
  await page
    .getByRole("button", { name: "Ouvrir OpenAI", exact: true })
    .click();
  await page.getByRole("button", { name: "J’ai terminé", exact: true }).click();
  await expect(page).toHaveURL(/setup-model/);
  await page.getByRole("radio", { name: /GPT-6.1 Sol/ }).click();
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  await page.getByRole("radio", { name: /Complice/ }).click();
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Nora est prête.");
  report.checks.accountProviderModelAndPersonalityJourney = true;
  await page.goto(origin + "/#login?state=error");
  await expect(page.locator(".entry-error")).toBeVisible();
  await page.locator('[data-action="entry-retry"]').click();
  await expect(page.locator(".entry-error")).toHaveCount(0);
  await page.goto(origin + "/#register");
  await page.locator('[name="demo-pass"]').fill("QA_REGISTER_NOT_REAL");
  await page
    .getByRole("button", { name: "Créer le compte", exact: true })
    .click();
  await expect(page).toHaveURL(/#providers$/);
  expect(
    await page.evaluate(() => JSON.stringify(Object.entries(localStorage))),
  ).not.toContain("QA_REGISTER_NOT_REAL");
  await page
    .locator('[data-action="entry-provider"][data-id="openrouter"]')
    .click();
  await page.locator('[name="demo-key"]').fill("QA_KEY_NOT_REAL");
  await page
    .getByRole("button", { name: "Vérifier la clé", exact: true })
    .click();
  await expect(page).toHaveURL(/setup-model/);
  expect(
    await page.evaluate(() => JSON.stringify(Object.entries(localStorage))),
  ).not.toContain("QA_KEY_NOT_REAL");
  report.checks.demonstrationSecretsNeverPersist = true;
  await page.goto(origin + "/#api-key?provider=openrouter&state=error");
  await expect(page.locator(".entry-error")).toBeVisible();
  await page.locator('[data-action="entry-retry"]').click();
  await expect(page.locator(".entry-error")).toHaveCount(0);
  report.checks.accountAndApiFailuresRecover = true;
  await page.goto(origin + "/#connections?tab=mcp");
  await page
    .getByRole("button", { name: "Ajouter un MCP", exact: true })
    .click();
  await page.getByLabel("Nom", { exact: true }).fill("Serveur test");
  await page
    .getByLabel("URL HTTPS", { exact: true })
    .fill("http://example.test/mcp");
  await page.getByRole("radio", { name: "Variable env", exact: true }).click();
  await page
    .getByLabel("Nom de variable", { exact: true })
    .fill("NORA_TEST_TOKEN");
  await page
    .getByRole("button", { name: "Connecter le MCP", exact: true })
    .click();
  await expect(page.locator('#sheet [role="alert"]')).toBeVisible();
  await page
    .getByLabel("URL HTTPS", { exact: true })
    .fill("https://example.test/mcp");
  await page
    .getByRole("button", { name: "Connecter le MCP", exact: true })
    .click();
  await expect(page.locator(".connection-row").last()).toContainText(
    "Serveur test",
  );
  await page
    .getByRole("button", { name: "Ajouter un MCP", exact: true })
    .click();
  await page.getByLabel("Nom", { exact: true }).fill("OAuth de démo");
  await page
    .getByRole("button", { name: "Connecter le MCP", exact: true })
    .click();
  await expect(page.locator("#sheet")).toContainText("Autoriser ce MCP");
  await page
    .getByRole("button", { name: "Simuler l’accord", exact: true })
    .click();
  await expect(page.locator(".connection-status")).toContainText(
    "Connexion disponible",
  );
  await page.keyboard.press("Escape");
  report.checks.mcpEnvironmentAndOauthConsent = true;
  for (const id of [
    "login",
    "register",
    "providers",
    "chatgpt-wait",
    "api-key?provider=openrouter",
    "setup-model",
    "setup-persona",
    "ready",
  ]) {
    await page.goto(origin + "/#" + id);
    await ready();
    const action = await page
      .locator(".entry-footer button")
      .first()
      .boundingBox();
    if (action) expect(action.y + action.height).toBeLessThanOrEqual(568);
  }
  await page.goto(origin + "/#home");
  await expect(page.locator(".dock")).toHaveCount(0);
  await expect(page.locator(".mode-tabs a")).toHaveText([
    "Journal",
    "Dossiers",
    "Équipe",
  ]);
  await expect(
    page.getByRole("button", { name: "Joindre", exact: true }),
  ).toBeVisible();
  await page.locator('[data-action="journal-preview"]').click();
  await expect(page.locator("#sheet")).toContainText("Aperçu fictif");
  await page.locator('#sheet [data-action="journal-validate"]').click();
  await expect(page.locator(".decision-count")).toHaveText("0");
  await page.reload();
  await expect(page.locator(".decision-complete")).toContainText(
    "Aucun projet réel modifié",
  );
  await page.locator('[data-action="journal-reset"]').click();
  await expect(page.locator(".decision-count")).toHaveText("1");
  await page.locator('.mode-tabs a[href="#agents"]').click();
  await expect(page.locator(".team-workbench")).toBeVisible();
  await expect(page.locator('.mode-tabs [aria-current="page"]')).toHaveText(
    "Équipe",
  );
  await page.locator('.team-roster [data-id="atlas"]').click();
  await expect(page.locator("h1")).toHaveText("Atlas");
  await expect(page.locator(".team-worksheet")).toContainText("Recherche");
  await page.goto(origin + "/#home");
  await page
    .getByRole("textbox", { name: "Écrire à Nora", exact: true })
    .fill("Message depuis le journal");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page).toHaveURL(/#conversation$/);
  await expect(page.locator(".messages")).toContainText(
    "Message depuis le journal",
  );
  await page.reload();
  await expect(page.locator(".messages")).toContainText(
    "Message depuis le journal",
  );
  report.checks.traverseJournalRosterAndUniversalComposer = true;
  for (const [source, name] of [
    ["board.html", "ensemble"],
    ["board-connect.html", "connexions"],
    ["board-access.html", "acces"],
    ["board-errors.html", "erreurs"],
    ["board-work.html", "pilotage"],
    ["board-details.html", "details"],
  ]) {
    const clean = await browser.newContext({
        viewport: { width: 1584, height: 910 },
      }),
      board = await clean.newPage();
    await board.goto(origin + "/" + source);
    await expect(board.locator("iframe")).toHaveCount(4);
    for (const frame of board.frames().slice(1)) {
      await frame.locator("body.ready").waitFor();
      await frame.evaluate(() => document.fonts.ready);
      await frame.evaluate(
        () =>
          document.activeElement instanceof HTMLElement &&
          document.activeElement.blur(),
      );
    }
    await board.screenshot({
      path: path.join(out, name + ".png"),
      fullPage: true,
    });
    report.screens.push("qualification/ui/traverse/" + name + ".png");
    await clean.close();
  }
  expect(report.errors).toEqual([]);
  expect(report.apiCalls).toBe(0);
  report.passed = true;
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
  await writeFile(
    path.join(out, "browser.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(JSON.stringify(report));
