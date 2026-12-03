import { assistantName, assistantAvatar } from "./assistant.js";
import { teamGallery } from "./dev-team.js";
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
  const explicit = id.startsWith("assistant:"),
    primary = (id === "nora" && coordinator) || explicit;
  const portrait = explicit ? id.slice(10) : assistantAvatar();
  const person =
    characters.find(([key]) => key === (primary ? portrait : id)) ??
    characters[0];
  return (
    '<span class="avatar avatar-' +
    person[0] +
    " " +
    (primary ? "avatar-assistant-" + portrait : "") +
    " " +
    className +
    '" ' +
    (labelled
      ? 'role="img" aria-label="' +
        esc(primary ? assistantName() : person[1]) +
        '"'
      : 'aria-hidden="true"') +
    "></span>"
  );
}
export function characterGallery() {
  return teamGallery();
}
