/** Local-only priority inbox. No external approval or execution. */
export function createJournal({
  state,
  esc,
  icon,
  heading,
  threadRow,
  sheet,
  close,
  render,
  toast,
}) {
  const key = "nora-traverse-journal-v1";
  let decided = false;
  try {
    decided = JSON.parse(localStorage.getItem(key) || "false") === true;
  } catch {}
  function decision() {
    return `<div class="decision-ticket"><span class="folder-label">Site Natio</span><img src="assets/drone.png" alt=""><h2>La page tarifs est prête.</h2><p>Exemple de décision à traiter.</p><div><button class="outline-button" data-action="journal-preview">Voir</button><button class="primary" data-action="journal-validate">Valider</button></div></div>`;
  }
  function renderJournal() {
    return `<p class="journal-date">${icon("routine", 16)}Vendredi 27 novembre · Démo</p>${heading("À trancher", "", `<span class="decision-count">${decided ? 0 : 1}</span>`)}${decided ? '<div class="decision-complete"><strong>Décision validée dans la démo.</strong><p>Aucun projet réel modifié.</p><button class="text-button" data-action="journal-reset">Rejouer l’exemple</button></div>' : decision()}<div class="section-heading"><h2>En cours</h2><a href="#automations?tab=queue">File</a></div><div class="journal-runs"><button data-action="studio-agent" data-id="lin"><span class="run-actor">${icon("agent", 22)}</span><span><strong>Lin</strong><small>Revoit les conversations</small></span><i class="run-pulse"></i>${icon("chevron", 16)}</button><button data-action="studio-agent" data-id="atlas"><span class="run-actor">${icon("agent", 22)}</span><span><strong>Atlas</strong><small>Compare les hébergements</small></span>${icon("chevron", 16)}</button></div><div class="section-heading"><h2>Reprendre</h2><a href="#threads">Tous les fils</a></div>${state.threads
      .slice(0, 2)
      .map((t) => threadRow(t.title, t.project, t.id === state.threadId))
      .join(
        "",
      )}<button class="fab" data-action="new-thread" aria-label="Nouvelle conversation">${icon("plus", 24)}</button>`;
  }
  return {
    render: renderJournal,
    handle(action) {
      if (!action.startsWith("journal-")) return false;
      if (action === "journal-preview")
        sheet(
          "Page tarifs — exemple",
          '<p class="demo-note">Aperçu fictif. Aucune publication externe.</p><h3>Une offre lisible</h3><p>Le projet attend une décision sur la présentation de son offre.</p>',
          "decision-preview",
          '<button class="primary" data-action="journal-validate">Valider dans la démo</button>',
        );
      if (action === "journal-validate" || action === "journal-reset") {
        decided = action === "journal-validate";
        localStorage.setItem(key, JSON.stringify(decided));
        close();
        render();
        toast(
          decided
            ? "Décision enregistrée localement."
            : "Exemple réinitialisé.",
        );
      }
      return true;
    },
  };
}
