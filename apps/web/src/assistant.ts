import { preferences } from "./store.js";
import { state } from "./state.js";
export const assistantPortraits = [
  ["nora", "Original"],
  ["alma", "Alma"],
  ["zoe", "Zoé"],
  ["adam", "Adam"],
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
