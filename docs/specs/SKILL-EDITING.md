# Édition des skills depuis l’app

État initial : personnalités enregistrables explicitement ; création/import natif,
consultation des instructions, sauvegarde MCP automatique déjà raccordés.
L’édition des skills installés et des méthodes d’équipe manque.

## Contrats et plan

1. Personnalisation des skills intégrés par compte dans le document des réglages
   d’équipe, clé réservée `$skills` (schéma interne v1 : nom -> description,
   instructions). Identités et sélections conservées ; résolution appliquée aux
   prochaines missions. Version commune et reçus idempotents existants réutilisés.
2. Édition native via l’archive sécurisée existante : modifier uniquement SKILL.md,
   conserver ressources, modes exécutables et activation ; vérifier empreinte,
   nom inchangé, isolation compte/projet et garde de concurrence des runs.
   Les paquets système restent en lecture seule.
3. Dialog de modification, validation et erreurs dans le dialog, bouton
   Enregistrer explicite. Conserver le brouillon en cas d’erreur ; réessayer la
   même opération après une réponse incertaine. Pas de sauvegarde à chaque frappe.
4. Export et restauration MCP des personnalisations d’équipe ; conserver les
   dépendances agent/skills, sans restauration implicite de droits.

## Réception

Enregistrement relu après rechargement ; autre compte inchangé ; conflit concurrent
refusé ; répétition idempotente ; paquet natif avec ressources préservé ; contenu
système protégé ; aucune mutation pendant un run ; restauration des instructions
et preuve de publication MCP. Interface mobile 320/390 px et desktop, texte long,
erreur visible sans débordement. Contrôles TS/format/build/tests et PostgreSQL
isolé ; auto-revue documentée. Aucun appel de modèle payant.
