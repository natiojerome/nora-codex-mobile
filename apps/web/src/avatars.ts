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
  return `<p class="character-note">Les visages de l’équipe. Les spécialités seront définies ensuite ; tu échanges toujours avec Nora.</p><div class="character-grid">${characters.map(([id, name]) => `<figure>${avatar(id, "", true)}<figcaption>${name}</figcaption></figure>`).join("")}</div><p class="character-note">Identités visuelles · Ce catalogue ne représente pas des agents en cours d’exécution.</p>`;
}
