import { state } from "./state.js";
import { route, href } from "./router.js";
import { prompts } from "./store.js";
import { icon } from "./design-kit.js";
import { esc } from "./ui.js";
import { input, empty, link } from "./components.js";
let query = "";
let searchData = new Map<string, string>();
export function filterPrompts(value: string) {
  query = value;
  document
    .querySelectorAll<HTMLElement>("#prompt-list .prompt-item")
    .forEach((node) => {
      node.hidden = !(
        searchData.get(node.dataset.promptId ?? "") ?? ""
      ).includes(query.toLocaleLowerCase("fr-FR"));
    });
}
export function applyPromptFilter() {
  filterPrompts(query);
}
const localNote = () =>
  '<p class="overlay-caption">Prompts enregistrés dans ton profil Nora.</p>';
export function promptList(currentOnly = false) {
  const items = prompts().filter(
    (p) =>
      p.usage === state.promptTab &&
      (!currentOnly ||
        p.scope !== "conversation" ||
        p.sessionId === route().session),
  );
  searchData = new Map(
    items.map((p) => [
      p.id,
      (p.name + " " + p.body).toLocaleLowerCase("fr-FR"),
    ]),
  );
  return (
    localNote() +
    `<div class="segment"><button data-action="prompt-tab" data-tab="insert" class="${state.promptTab === "insert" ? "selected" : ""}">À insérer</button><button data-action="prompt-tab" data-tab="active" class="${state.promptTab === "active" ? "selected" : ""}">Actifs</button></div><label class="field"><span>Rechercher un prompt</span><input id="prompt-search" type="search" value="${esc(query)}" placeholder="Nom ou contenu"></label>` +
    (items.length
      ? `<div id="prompt-list">${items.map((p) => `<section class="card prompt-item" data-prompt-id="${p.id}" data-name="${esc(p.name.toLowerCase())}"><div class="flex between"><h2>${esc(p.name)}</h2><a class="iconbutton" aria-label="Modifier le prompt" href="${href("S111", { prompt: p.id, session: route().session ?? "" })}">${icon("pen", 18)}</a></div><p>${esc(p.body.slice(0, 180))}</p><span class="badge">${p.usage === "insert" ? "À insérer" : "Pour la conversation"}</span><div class="actions">${p.usage === "insert" ? `<button class="button primary" data-action="insert-prompt" data-prompt="${p.id}">Insérer</button>` : `<button class="button soft" data-action="toggle-prompt" data-prompt="${p.id}">${p.active ? "Désactiver" : "Activer"}</button>`}</div></section>`).join("")}</div>`
      : empty(
          "Aucun prompt enregistré",
          "Crée un prompt, puis insère-le dans le brouillon ou active-le pour une conversation.",
        ))
  );
}
export function promptForm(edit: boolean) {
  const p = edit ? prompts().find((x) => x.id === route().prompt) : undefined;
  if (edit && !p)
    return (
      empty(
        "Choisis un prompt à modifier",
        "Ouvre la bibliothèque de prompts.",
      ) + link("S109", "Prompts", "file", { session: route().session ?? "" })
    );
  const openForm = document.querySelector<HTMLFormElement>("#prompt-form");
  const revision =
    openForm && p && openForm.dataset.prompt === p.id
      ? (openForm.dataset.revision ?? String(p.revision ?? 0))
      : String(p?.revision ?? 0);
  return (
    localNote() +
    `<form id="prompt-form" data-prompt="${esc(p?.id ?? "")}" data-revision="${esc(revision)}">${input("name", "Nom du prompt", p?.name ?? "", "text", true)}${input("body", "Contenu du prompt", p?.body ?? "", "textarea", true)}<label class="field"><span>Usage</span><select name="usage"><option value="insert" ${p?.usage !== "active" ? "selected" : ""}>À insérer dans le brouillon</option><option value="active" ${p?.usage === "active" ? "selected" : ""}>Pour la conversation</option></select></label><label class="field"><span>Portée</span><select name="scope"><option value="personal" ${p?.scope !== "conversation" ? "selected" : ""}>Mes conversations de ce profil</option><option value="conversation" ${p?.scope === "conversation" ? "selected" : ""} ${!route().session && !p?.sessionId ? "disabled" : ""}>Cette conversation uniquement</option></select></label><button type="submit" class="button primary">Enregistrer le prompt</button>${p ? `<button type="button" class="button text" data-action="delete-prompt" data-prompt="${p.id}">Supprimer</button>` : ""}</form>`
  );
}
