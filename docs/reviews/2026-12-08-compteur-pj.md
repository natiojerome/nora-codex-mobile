# Auto-revue — compteur PJ et envoi sans texte

Périmètre : docs/specs/COMPTEUR-PJ-ENVOI-SANS-TEXTE.md. Référence ChatView et
attachment-count de Nora existante relue. Auto-revue du diff ; pas de revue
indépendante revendiquée.

- Rangée retirée, pastille discrète 16 px sur le trombone ; nombre accessible via
  aria-description. Compteur propre au fil, masqué au QG et à zéro.
- Rendu et synchronisation utilisent la même garde. Les appels programmatiques
  gardent les contrôles d’envoi, transfert, réservation et voix. Réponses aux
  formulaires toujours indépendantes du brouillon et des fichiers.
- Libellé neutre pour une PJ seule : respecte les contrats non vides existants,
  sans inventer une demande d’analyse. IDs et clé d’idempotence conservés,
  nettoyage seulement après succès. Aucun changement de schéma ni service.
- Note limites centrée avec marge 12/16/16 px. Visuels 320 et 390 relus : pas de
  texte collé au bord ; noms longs tronqués, aperçu chargé, pied fixe.
- check, build, format:check, 128 tests passés (1 opt-in ignoré), attachments,
  rich-chat, Onde et desktop-routing passés. PJ seules et texte + PJ,
  rechargement/isolation, transfert, réservation, téléchargement et aperçus testés.
  Aucun appel modèle ni modification des fichiers utilisateur réels.

Aucun défaut bloquant relevé. Preuves : output/playwright/attachment-counter.
