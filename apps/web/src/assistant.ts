import { preferences } from "./store.js";
import { state } from "./state.js";
export const assistantPortraits = [
  ["nora", "Prisme", "Féminin"],
  ["alma", "Sillage", "Féminin"],
  ["zoe", "Sillage", "Masculin"],
  ["adam", "Synthèse", "Humanoïde"],
  ["drone", "Orbit", "Drone"],
  ["visiere", "Vega", "Robot"],
] as const;
export function assistantName() {
  return state.authenticated ? preferences().assistantName : "Nora";
}
export function assistantAvatar() {
  return state.authenticated ? preferences().assistantAvatar : "nora";
}
export function assistantLabel(text: string) {
  return text.replace(/\bNora\b/g, () => assistantName());
}
