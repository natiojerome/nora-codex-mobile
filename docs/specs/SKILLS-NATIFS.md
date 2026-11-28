# Lot 1 — skills natifs : découverte et activation

## Source et décision

Architecture portable, STRUCTURE.md, INTERLOCUTRICE-UNIQUE.md et design Onde validé.
Utiliser SKILL.md et les API publiques de Codex, sans recopier les instructions dans un
registre propriétaire. Liste native déjà observée : cinq skills système, aucun turn lancé.
Documentation officielle : https://learn.chatgpt.com/docs/app-server#skills (consultée28nov2026).

## Contrat

Port NativeSkills indépendant de HTTP : list(workspace), set(workspace,id,enabled,revision).
Contrôleur privé du moteur → client Unix borné → passerelle propriétaire → /skills dans Nora.
Aucun chemin fourni par le navigateur ; id opaque issu d’un skill réellement découvert
pour un workspace résolu dans la racine autorisée. Chemins absolus natifs non exposés.
Sources autorisées : CODEX_HOME et racine de workspaces. Symlinks hors racines refusés.
Révision opaque inclut catalogue et métadonnées du config.toml pour détecter les changements
concurrents, y compris retour à la même valeur. Pas de remplacement silencieux d’une édition.

GET /ui/skills?workspace=<id> → workspace, revision, items(id/name/description/scope/enabled),
warnings génériques et indicateur de troncature ; maximum300 éléments.
POST /ui/skills/config → workspace, id, enabled, revision. Validation stricte et origine/cookie
propriétaire imposés. Garde de mutation commune aux changements de configuration moteur,
refus si des runs attendent ou tournent. Modification native, relecture et retour du nouvel état.

Erreurs : INVALID400, NOT_FOUND404, CONFLICT409, BUSY_RUNS409, UNSUPPORTED422,
UNAVAILABLE503, OUTCOME_UNKNOWN503. L’UI conserve recherche/filtre, affiche une erreur et
propose de relire le catalogue ; aucune relance automatique d’une mutation incertaine.
Les descriptions sont échappées, les erreurs et icônes natives ne sont pas des URLs à ouvrir.

## Sémantique d’activation

Un réglage d’installation visant le chemin du skill natif. Un skill de workspace reste propre
à sa découverte, il ne devient pas global. Pris en compte aux prochains chargements ; désactiver
ne retire pas des instructions déjà présentes dans un historique. Pas d’annulation d’un run.
Activer ne garantit pas les dépendances, ne lance aucun script et ne donne aucun droit.
Ce lot n’installe/importe/supprime aucun skill dans l’installation utilisateur.

## UI

Route /skills (avec contexte conversation conservé dans l’URL quand il existe),
menu mobile/desktop, liste réelle, recherche/filtres fixes, détails en overlay,
switch avec loader et état enregistré après réponse serveur. Catalogue vide et panne distincts.
La portée du réglage et la limite sur l’historique sont indiquées. Nora reste l’interlocutrice.
Pas de changement de design ni de compétences attribuées aux personnages.

## Tests de réception

- Adaptateur avec vraie frontière RPC : liste bornée, chemins refusés, id opaque, versions,
  conflit, changement hors bande, concurrence, busy, résultat inconnu ; aucun turn/start.
- HTTP privé + Unix + passerelle : auth/origine, schémas, erreurs et absence de chemins/secrets.
- Codex installé dans HOME/CODEX_HOME et workspace temporaires : SKILL.md inchangé,
  on/off visible puis persisté après réouverture d’un autre app-server, aucun LLM.
- PostgreSQL isolé après changement API, régressions fournisseur/permissions.
- Navigateur : chargement, recherche, filtres, switch, échec/conflit et reprise, mobile/desktop.
- Site déployé : lecture du vrai catalogue, UI et permissions, aucune mutation utilisateur.
