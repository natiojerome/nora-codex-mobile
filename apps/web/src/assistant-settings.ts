import { assistantPortraits } from "./assistant.js";
import { avatar } from "./avatars.js";
import { esc } from "./ui.js";
export function assistantFields(
  name: string,
  portrait: string,
  inProfile = false,
) {
  return `<fieldset class="assistant-identity-fields"><legend>${inProfile ? "Identité" : "Ton assistante"}</legend><label class="field"><span>${inProfile ? "Nom" : "Son nom"}</span><input name="assistantName" required maxlength="40" autocomplete="off" value="${esc(name)}"></label><fieldset class="assistant-portraits"><legend>Son avatar</legend><div class="assistant-portrait-grid">${assistantPortraits.map(([id, label, variant]) => `<label class="assistant-portrait"><input type="radio" name="assistantAvatar" value="${id}" ${portrait === id ? "checked" : ""} required>${avatar("assistant:" + id, "", false, false)}<span>${label}<small>${variant}</small></span></label>`).join("")}</div></fieldset></fieldset>`;
}
