import { assistantName, assistantAvatar } from "./assistant.js";
import { teamMember, teamGalleryStatus } from "./dev-team.js";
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
export function avatar(
  id = "nora",
  className = "",
  labelled = false,
  coordinator = true,
) {
  const primary = id === "nora" && coordinator;
  const person =
    characters.find(([key]) => key === (primary ? assistantAvatar() : id)) ??
    characters[0];
  return `<span class="avatar avatar-${person[0]} ${className}" ${labelled ? `role="img" aria-label="${esc(primary ? assistantName() : person[1])}"` : 'aria-hidden="true"'}></span>`;
}
export function characterGallery() {
  return `<section class="coordinator">${avatar("nora", "", true)}<div><strong>${esc(assistantName())}</strong><p>Ton interlocutrice. Elle coordonne l’équipe.</p></div></section>${teamGalleryStatus()}<div class="character-grid">${characters
    .slice(1)
    .map(([id, name]) => {
      const member = teamMember(id);
      const portrait = `${avatar(id, "", true)}${member ? `<span class="team-name">${name}</span>` : `<figcaption>${name}</figcaption>`}<small>${esc(member?.role ?? "Identité disponible")}</small>${member ? `<span class="team-availability">${member.enabled ? "Disponible" : "Désactivé"}</span>` : ""}`;
      return `<figure>${member ? `<button type="button" class="team-card" data-action="team-open" data-agent="${id}" aria-label="Profil de ${esc(name)}">${portrait}</button>` : portrait}</figure>`;
    })
    .join(
      "",
    )}</div><p class="character-note">${esc(assistantName())} choisit les spécialistes disponibles. Leurs profils et skills s’appliquent aux prochaines délégations.</p>`;
}
