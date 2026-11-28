import { esc } from "./ui.js";
export const characters = [
  ["nora", "Nora"],
  ["lin", "Lin"],
  ["atlas", "Atlas"],
  ["iris", "Iris"],
  ["milo", "Milo"],
  ["oscar", "Oscar"],
  ["lea", "Léa"],
  ["sacha", "Sacha"],
  ["alma", "Alma"],
  ["jules", "Jules"],
  ["zoe", "Zoé"],
  ["adam", "Adam"],
] as const;
export function avatar(id = "nora", className = "", labelled = false) {
  const person = characters.find(([key]) => key === id) ?? characters[0];
  return `<span class="avatar avatar-${person[0]} ${className}" ${labelled ? `role="img" aria-label="${esc(person[1])}"` : 'aria-hidden="true"'}></span>`;
}
export function characterGallery() {
  return `<section class="coordinator">${avatar("nora", "", true)}<div><strong>Nora</strong><p>Ton interlocutrice. Elle coordonne le reste.</p></div></section><div class="character-grid">${characters
    .slice(1)
    .map(
      ([id, name]) =>
        `<figure>${avatar(id, "", true)}<figcaption>${name}</figcaption><small>Spécialité à définir</small></figure>`,
    )
    .join(
      "",
    )}</div><p class="character-note">Les spécialités seront définies ensuite. Ces identités visuelles ne sont pas des agents en cours d’exécution.</p>`;
}
