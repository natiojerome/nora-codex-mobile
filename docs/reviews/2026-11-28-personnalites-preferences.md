# Auto-revue — personnalités et préférences

## Frontières et portée

Contrats et résolution dans contracts/core, orchestration dans application, fichiers
Markdown dans un adaptateur distinct, SQL limité au snapshot de mission ; assemblage app.
Un profil nommé par portée, sans bibliothèque partagée ou rôle d’agent inventé. Le socle
Nora reste le fichier d’instructions existant. Markdown/YAML versionné exportable, format
Nora documenté et non présenté comme une API native universelle.

## Invariants revus

- Installation → projet → conversation, préférence par champ, modes inherit/base/custom.
  Base rétablit le profil Nora, les préférences restent héritées séparément. Sans surcharge,
  les instructions sont exactement celles d’avant ; aucune permission déduite du texte.
- Contexte construit depuis la session persistée. Le navigateur ne fournit ni workspace,
  chemin ni snapshot. Profil projet absent sur un fil personnel, erreur pour session inconnue.
- Source privée, propriétaire API, dossiers 0700 et fichiers 0600, symlinks refusés. YAML
  strict et borné, alias/doublons/tags inconnus refusés ; erreur ne vaut pas profil vide.
- Écriture atomique et fsync, verrou local et CAS. Saisie conservée en conflit ; relecture
  affiche la version actuelle avant remplacement explicite. Après réponse inconnue, égalité
  de la version relue confirme la mutation sans la rejouer.
- Snapshot complet socle/personnalité figé dans la transaction SQL après le reçu
  d’idempotence et le verrou de session ; retry et autre tentative conservent ce snapshot.
  L’API des missions en retire le texte privé, conserve versions/provenance/préférences.
- Snapshot appliqué par developerInstructions, empreinte dans les checkpoints. Changement
  effectif → nouveau thread natif et restauration bornée de l’historique métier, sans changer
  le fil Nora. recoveryPending respecté même hors mode protégé ; pas de perte silencieuse
  après interruption avant le démarrage du tour. Ancien profil développeur non repris.
- Socle/personnalité gelés ; AGENTS.md, SKILL.md et instructions internes du modèle ne sont
  pas versionnés par ce snapshot. Les anciennes réponses restent en historique et peuvent
  influencer le modèle. Les anciens runs sans snapshot gardent le comportement historique.
- Préférences d’appareil et fournisseur/modèle séparés. Entrée globale depuis Réglages
  explicitement sans contexte de l’ancien fil ; entrée depuis le fil conserve son identité.
  Overlay et scope explicites, aucun nouveau menu principal ou contrôle fictif.

## Publication et limites

API seule reçoit ReadWritePaths sur /var/lib/nora/personas et dossier privé provisionné
avant restart. Le moteur n’accède pas aux sources ; le worker lui transmet le snapshot
sélectionné. Aucun changement d’AppArmor, permissions natives ou capacité/budget modèle.
Migration additive après sauvegarde privée ; anciennes données et fichiers non réécrits.
Qualification réelle du schéma Codex installé et thread acceptant les instructions, sans
turn/start ni génération ; cela ne prouve pas l’obéissance d’un modèle au style demandé.

Le verrou de fichiers est local au processus API. Un opérateur modifiant les mêmes fichiers
entre le dernier contrôle et rename n’est pas couvert par un verrou distribué. Les changements
faits par Nora sont sérialisés ; aucune promesse de synchronisation MCP dans ce lot.
Auto-revue, aucune revue indépendante revendiquée.

## Réception

39 tests backend, 14 PostgreSQL isolés et onze suites UI réussis. Vérification du schéma
installé et thread natif sans génération réussie. Contrôle du processus API déployé :
profil de conversation temporaire écrit/relu, permissions vérifiées et contexte retiré.
Migration après sauvegarde privée, publication et contrôle HTTPS sans sauvegarder les
réglages utilisateur. Captures éditeur 320/390/1440 relues ; session QA révoquée.
