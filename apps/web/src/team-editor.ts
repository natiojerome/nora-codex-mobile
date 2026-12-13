import { instructionDocument } from "./instruction-document.js";
import { policyLabels } from "./execution.js";
import { agentProfileHero, agentSection } from "./agent-profile-view.js";
import { icon } from "./design-kit.js";
import { avatar, characters } from "./avatars.js";
import { assistantName } from "./assistant.js";
import { esc } from "./ui.js";
import { guideLabels, type Editor, type Skill } from "./team-profile.js";
function input(name: string, label: string, value: string, max: number) {
  return (
    '<label class="field"><span>' +
    label +
    '</span><input name="' +
    name +
    '" maxlength="' +
    max +
    '" value="' +
    esc(value) +
    '"></label>'
  );
}
function area(name: string, label: string, value: string, max: number) {
  return (
    '<label class="field"><span>' +
    label +
    '</span><textarea name="' +
    name +
    '" rows="3" maxlength="' +
    max +
    '">' +
    esc(value) +
    "</textarea></label>"
  );
}
export function teamEditorHtml(e: Editor, skills: Skill[]) {
  const d = e.draft,
    locked = e.busy || !!e.pending;
  const footer = e.pending
    ? '<button class="button primary" data-action="team-reconcile" ' +
      (e.busy ? "disabled" : "") +
      '>Vérifier l’enregistrement</button><button class="button soft" data-action="team-retry" ' +
      (e.busy ? "disabled" : "") +
      ">Réessayer la même opération</button>"
    : e.needsRead
      ? e.latest
        ? '<button class="button primary" data-action="team-confirm-draft">Conserver mon édition</button>'
        : '<button class="button soft" data-action="team-reread">Relire la version actuelle</button>'
      : '<button type="button" class="button primary" data-action="team-save" ' +
        (e.busy ? 'disabled aria-busy="true"' : "") +
        ">" +
        (e.busy
          ? "Enregistrement…"
          : e.intent === "create"
            ? "Créer l’agent"
            : "Enregistrer") +
        "</button>";
  if (e.intent === "delete" || e.intent === "restore")
    return {
      body:
        "<p>" +
        esc(
          e.intent === "delete"
            ? "Retirer " +
                d.name +
                " de cette équipe ? Les missions et rapports existants restent conservés."
            : "Restaurer " + d.name + " dans cette équipe ?",
        ) +
        "</p>" +
        (e.error ? '<p role="alert">' + esc(e.error) + "</p>" : ""),
      footer:
        e.pending || e.needsRead
          ? footer
          : '<button class="button primary" data-action="team-commit" ' +
            (locked ? "disabled" : "") +
            ">" +
            (e.intent === "delete" ? "Supprimer de mon équipe" : "Restaurer") +
            "</button>",
    };
  if (e.view && !e.pending && !e.needsRead)
    return {
      body:
        agentProfileHero(
          {
            name: d.name,
            role: d.role,
            portrait: d.avatar,
            enabled: d.enabled,
            mission: d.guide.mission,
          },
          "team-edit",
        ) +
        '<div class="agent-profile-sections">' +
        agentSection(
          "team-tab",
          "Personnalité",
          "persona",
          "Style et posture",
          "style",
        ) +
        agentSection(
          "team-tab",
          "Outils et skills",
          "puzzle",
          d.skills.length +
            (d.skills.length === 1
              ? " skill sélectionné"
              : " skills sélectionnés"),
          "skills",
        ) +
        agentSection(
          "team-tab",
          "Exécution",
          "cpu",
          (d.routing.mode === "inherit"
            ? "Modèle hérité"
            : "Modèle personnalisé") +
            " · " +
            (d.executionPolicy === "inherit"
              ? "Droits hérités"
              : policyLabels[d.executionPolicy]),
          "execution",
        ) +
        "</div>" +
        instructionDocument(d.personality, "Personnalité complète") +
        '<details class="agent-instructions"><summary>Rôle complet</summary>' +
        Object.entries(guideLabels)
          .map(([key, label]) =>
            instructionDocument(
              d.guide[key as keyof typeof guideLabels],
              label,
            ),
          )
          .join("") +
        "</details>" +
        skills
          .filter((s) => d.skills.includes(s.name))
          .map(
            (s) =>
              '<details class="agent-instructions"><summary>' +
              esc(s.name) +
              "</summary><p>" +
              esc(s.description) +
              "</p>" +
              instructionDocument(s.instructions) +
              "</details>",
          )
          .join(""),
      footer:
        '<button class="button primary" data-action="team-edit">Modifier le profil</button>',
    };
  const skillsHtml =
    '<fieldset class="team-skills"><legend>Skills de l’équipe</legend>' +
    skills
      .map(
        (s) =>
          '<section class="team-skill"><label class="team-switch"><span><strong>' +
          esc(s.name) +
          "</strong><small>" +
          esc(s.description) +
          '</small></span><input name="team-skill" type="checkbox" value="' +
          esc(s.name) +
          '" ' +
          (d.skills.includes(s.name) ? "checked" : "") +
          '></label><details><summary>Lire le skill</summary><pre class="team-skill-content">' +
          esc(s.instructions) +
          "</pre></details></section>",
      )
      .join("") +
    "</fieldset>";
  const model =
    '<section class="team-model-summary"><span><strong>Modèle</strong><small>' +
    esc(
      d.routing.mode === "inherit"
        ? "Hérite de la conversation"
        : d.routing.mode === "free"
          ? "Gratuit strict · OpenRouter"
          : d.routing.engine.provider + " · " + d.routing.engine.model,
    ) +
    '</small></span><button type="button" class="iconbutton paper" data-action="team-route" aria-label="Choisir le modèle">' +
    icon("cpu", 20) +
    "</button></section>";
  let fields = "";
  if (e.legacy)
    fields =
      model +
      area("personality", "Personnalité", d.personality, 5000) +
      skillsHtml;
  else if (e.tab === "profile")
    fields =
      input("name", "Nom", d.name, 50) +
      input("role", "Rôle", d.role, 100) +
      '<fieldset class="team-portraits"><legend>Portrait</legend><div class="team-portrait-options">' +
      characters
        .slice(1)
        .map(
          ([id, name]) =>
            '<label class="team-portrait-option"><input type="radio" name="avatar" value="' +
            id +
            '" ' +
            (d.avatar === id ? "checked" : "") +
            ">" +
            avatar(id, "", false, false) +
            "<span>" +
            name +
            "</span></label>",
        )
        .join("") +
      "</div></fieldset>";
  else if (e.tab === "mission")
    fields = Object.entries(guideLabels)
      .map(([k, label]) =>
        area(
          "guide-" + k,
          label +
            (["exclusions", "examples"].includes(k) ? " · facultatif" : ""),
          d.guide[k as keyof typeof guideLabels],
          1800,
        ),
      )
      .join("");
  else if (e.tab === "style")
    fields =
      area("personality", "Personnalité et posture", d.personality, 5000) +
      '<details class="agent-advanced"><summary>Instructions avancées</summary>' +
      Object.entries(guideLabels)
        .map(([k, label]) =>
          area(
            "guide-" + k,
            label,
            d.guide[k as keyof typeof guideLabels],
            1800,
          ),
        )
        .join("") +
      "</details>";
  else if (e.tab === "skills")
    fields =
      '<fieldset class="team-skills"><legend>Services MCP autorisés</legend>' +
      Object.entries({
        billing: "Facturation",
        mail: "Mail",
        github: "GitHub",
        hetzner: "Hetzner",
        ovhcloud: "OVHcloud",
        search: "Recherche",
        memory: "Mémoire",
        projects: "Projets",
        library: "Bibliothèque",
        wallets: "Wallets",
        conversations: "Conversations",
        vault: "Coffre-fort",
        whatsapp: "WhatsApp",
        caddy: "Caddy local",
        ufw: "Pare-feu UFW local",
        automations: "Tâches récurrentes locales",
      })
        .map(
          ([id, label]) =>
            '<label class="team-switch"><span>' +
            label +
            '</span><input type="checkbox" name="team-tool-service" value="' +
            id +
            '" ' +
            (d.toolServices.includes(id) ? "checked" : "") +
            "></label>",
        )
        .join("") +
      '</fieldset><p class="hint">Seuls les outils déjà autorisés au compte et à la mission sont transmis. Une sélection ne connecte aucun service.</p>' +
      skillsHtml;
  else
    fields =
      model +
      '<label class="field"><span>Mode d’exécution</span><select name="executionPolicy">' +
      Object.entries({
        inherit: "Hériter de la demande",
        "read-only": "Lecture seule",
        "workspace-write": "Écriture du projet",
        yolo: "YOLO",
      })
        .map(
          ([value, label]) =>
            '<option value="' +
            value +
            '" ' +
            (d.executionPolicy === value ? "selected" : "") +
            ">" +
            label +
            "</option>",
        )
        .join("") +
      '</select></label><p class="hint">Au plus les droits de la demande confiée. Un spécialiste ne peut pas les élargir.</p>';
  const tabs = e.legacy
    ? ""
    : '<div class="segment team-tabs" role="group" aria-label="Fiche de l’agent">' +
      Object.entries({
        profile: "Profil",
        style: "Style",
        skills: "Outils et skills",
        execution: "Exécution",
      })
        .map(
          ([k, label]) =>
            '<button type="button" data-action="team-tab" data-tab="' +
            k +
            '" class="' +
            (e.tab === k ? "selected" : "") +
            '" aria-pressed="' +
            (e.tab === k) +
            '">' +
            label +
            "</button>",
        )
        .join("") +
      "</div>";
  const body =
    '<div class="agent-edit-heading">' +
    (e.intent === "update"
      ? '<button class="button text" data-action="team-profile-view">Annuler l’édition</button>'
      : "") +
    "</div>" +
    tabs +
    (e.error
      ? '<p role="alert" class="account-error">' + esc(e.error) + "</p>"
      : "") +
    (e.latest
      ? '<details class="team-latest"><summary>Version actuelle du profil</summary><p>' +
        esc(e.latest.name) +
        " · " +
        esc(e.latest.role) +
        "</p>" +
        Object.entries(guideLabels)
          .flatMap(([key, label]) => {
            const value = e.latest?.guide?.[key as keyof typeof guideLabels];
            return value
              ? [
                  "<h3>" +
                    label +
                    '</h3><p class="preserve-lines">' +
                    esc(value) +
                    "</p>",
                ]
              : [];
          })
          .join("") +
        '<h3>Personnalité</h3><p class="preserve-lines">' +
        esc(e.latest.personality) +
        "</p></details>"
      : "") +
    '<form id="team-profile-form" data-agent="' +
    esc(e.id) +
    '" ' +
    (locked ? 'inert aria-busy="true"' : "") +
    ">" +
    (e.tab === "profile" || e.legacy
      ? '<label class="team-switch"><span><strong>Disponible pour ' +
        esc(assistantName()) +
        '</strong></span><input name="enabled" type="checkbox" ' +
        (d.enabled ? "checked" : "") +
        "></label>"
      : "") +
    fields +
    "</form>" +
    (!e.legacy && !locked && e.intent === "update"
      ? '<div class="team-secondary"><button class="button soft" data-action="team-export">Exporter AGENTS.md</button><button class="button text" data-action="team-delete">Supprimer de mon équipe</button></div>'
      : "");
  return { body, footer };
}
