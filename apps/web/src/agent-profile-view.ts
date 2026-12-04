import { avatar } from "./avatars.js";
import { icon } from "./design-kit.js";
import { esc } from "./ui.js";
export interface AgentProfileView {
  name: string;
  role: string;
  portrait: string;
  principal?: boolean;
  enabled: boolean;
  mission?: string;
}
export function agentCard(p: AgentProfileView, id: string, action: string) {
  return `<figure class="agent-card"><button type="button" class="team-card" data-action="${action}" data-agent="${esc(id)}" aria-label="Profil de ${esc(p.name)}">${avatar(p.portrait, "", true, p.principal ?? false)}<span class="team-name">${esc(p.name)}</span><small>${esc(p.role)}</small><span class="team-availability">${p.principal ? "Principal" : p.enabled ? "Disponible" : "Désactivé"}</span></button></figure>`;
}
export function agentProfileHero(
  p: AgentProfileView,
  editAction: string,
  locked = false,
) {
  return `<section class="agent-profile-hero">${avatar(p.portrait, "agent-profile-portrait", false, p.principal ?? false)}<div><span class="badge">${p.principal ? "Principal" : p.enabled ? "Disponible" : "Désactivé"}</span><h2>${esc(p.name)}</h2><p>${esc(p.role)}</p></div><button class="iconbutton paper" data-action="${editAction}" aria-label="Modifier l’identité" ${locked ? "disabled" : ""}>${icon("pen", 20)}</button></section>${p.mission ? `<p class="agent-profile-description">${esc(p.mission)}</p>` : ""}`;
}
export function agentSection(
  action: string,
  label: string,
  ico: string,
  detail = "",
  tab = "",
  locked = false,
) {
  return `<button class="route-row agent-section" type="button" ${locked ? "disabled" : ""} data-action="${action}" ${tab ? `data-tab="${tab}"` : ""}><span class="rowicon">${icon(ico, 20)}</span><span><strong>${esc(label)}</strong>${detail ? `<small>${esc(detail)}</small>` : ""}</span>${icon("chevron", 16)}</button>`;
}
