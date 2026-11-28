import { chromium } from "@playwright/test";
import { mkdir, copyFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";
const base = "design/explorations/onde/site",
  out = "qualification/ui/onde";
const groups = [
  [
    "Quotidien et projets",
    [
      ["conversation-390x844", "Conversation", "conversation"],
      ["plan-390", "Plan", "conversation&view=plan"],
      ["today-390", "Aujourd’hui", "today"],
      ["projects-390", "Projets", "projects"],
      ["project-390", "Détail du projet", "project"],
      ["conversations-390", "Conversations", "conversations"],
    ],
  ],
  [
    "Nora et ses outils",
    [
      ["agents-390", "Agents", "agents"],
      ["skills-390", "Skills", "skills"],
      ["prompts-390", "Prompts", "prompts"],
      ["personality-390", "Personnalité Nora", "personality"],
      ["providers-390", "Fournisseurs et modèles", "providers"],
      ["mcps-390", "Connexions MCP", "mcps"],
    ],
  ],
  [
    "Pilotage",
    [
      ["tasks-390", "Tâches récurrentes", "tasks"],
      ["flows-390", "Flows", "flows"],
      ["queue-390", "File des runs", "queue"],
      ["memory-390", "Mémoire", "memory"],
      ["files-390", "Fichiers", "files"],
      ["settings-390", "Réglages", "settings"],
    ],
  ],
  [
    "Compte et navigation",
    [
      ["login-390", "Connexion", "login"],
      ["signup-390", "Créer un compte", "signup"],
      ["onboarding-390", "Fournisseur initial", "onboarding"],
      ["menu-390", "Menu", "conversation&panel=menu"],
      ["quick-prompts-320", "Prompts rapides", "conversation"],
    ],
  ],
];
await mkdir(base + "/previews", { recursive: true });
for (const [, screens] of groups)
  for (const [file] of screens)
    await copyFile(
      out + "/" + file + ".png",
      base + "/previews/" + file + ".png",
    );
const intro =
  '<header class="gallery-head"><a href="./">Nora · Onde</a><h1>Les vues, côte à côte.</h1><p>Les captures viennent de l’interface web. Touche un écran pour l’ouvrir.</p></header>';
const section = ([title, screens]) =>
  "<section><h2>" +
  title +
  '</h2><div class="gallery-grid">' +
  screens
    .map(
      ([file, name, screen]) =>
        '<a class="screen-card" href="./?screen=' +
        screen +
        '"><h3>' +
        name +
        '</h3><img src="previews/' +
        file +
        '.png" alt="' +
        name +
        '" loading="eager"></a>',
    )
    .join("") +
  "</div></section>";
const document = (body) =>
  '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Nora · Toutes les vues</title><link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="gallery.css"><body>' +
  body +
  "</body></html>";
await writeFile(
  base + "/gallery.html",
  document(intro + groups.map(section).join("")),
);
await writeFile(
  base + "/gallery.css",
  `body{padding:32px;max-width:1440px;margin:auto;background:#e8f0ed}.gallery-head{margin-bottom:32px}.gallery-head a{font-size:13px;color:#087f79}.gallery-head h1{font-size:28px;margin-top:16px;letter-spacing:-1px}.gallery-head p{font-size:13px;color:#687f80;margin-top:12px}section{margin-bottom:40px}section>h2{font-size:18px;margin-bottom:16px}.gallery-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}.screen-card{text-decoration:none;min-width:0}.screen-card h3{font-size:13px;margin:0 0 12px}.screen-card img{display:block;width:100%;border:1px solid #cbded5;border-radius:12px;box-shadow:0 4px 12px #173b4008}@media(max-width:700px){body{padding:20px 12px}.gallery-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 12px}.gallery-head h1{font-size:24px}.screen-card h3{font-size:11px}}`,
);
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1240, height: 900 },
    deviceScaleFactor: 1,
  });
  for (let i = 0; i < groups.length; i++) {
    const file = base + "/board-" + i + ".html";
    await writeFile(file, document(intro + section(groups[i])));
    await page.goto(pathToFileURL(path.resolve(file)).href, {
      waitUntil: "networkidle",
    });
    await page.screenshot({
      path: out + "/board-" + (i + 1) + ".png",
      fullPage: true,
    });
  }
} finally {
  await browser.close();
}
