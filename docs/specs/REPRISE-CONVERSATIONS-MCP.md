# Reprise exécutable des conversations MCP — 1 décembre 2026

## Parcours et portée
Depuis une conversation du compte, « Poursuivre dans Nora » ouvre un overlay
d'aperçu : titre, projet, nombre de messages retenus, limites et provenance.
L'import ne lance pas de LLM. Le fil reste associé à la conversation MCP source :
les anciens messages ne sont pas publiés à nouveau. Une liaison existante ouvre
le fil local, sans duplication ni restauration implicite de la corbeille.

Un instantané borné (64 derniers messages, 64 000 caractères) est conservé comme
historique importé, séparé des missions locales. Les messages ne deviennent ni
de fausses exécutions ni des instructions système. Horodatages source conservés ;
aucune métrique fournisseur/tokens inventée. Les pièces jointes ne sont pas importées : leur nombre est signalé, sans
 téléchargement ou ouverture d’URL. Leur original reste sur le service source. Les messages système/outils/interrompus restent
consultables mais ne sont pas élevés en instructions pour le modèle.

## Identité et validation
Le compte vient du cookie, puis de la portée de l'API interne. Aucun accountId,
workspace arbitraire ou contenu d'instantané fourni par le navigateur.
Le projet nora-projects est relu avec la clé du compte avant préparation du
workspace. Projet absent/inaccessible/archivé ou namespace inconnu : refus sans
repli silencieux. Pas de copie des permissions, clés ou instructions du harness source.
Le nouveau fil utilise le fournisseur/modèle local et démarre en lecture seule.
Les réglages du fil restent configurables ensuite.

Lecture stable par through=lastSequence et pagination contrôlée ; nouvelle lecture
des métadonnées après collecte. Fil vide, archivé, tour valide en cours ou source
modifiée : refus explicite. La validation d'aperçu est vérifiée à la confirmation.
Réponses MCP bornées en octets pour préserver le petit serveur.

## Stockage et reprise
Migration additive, RLS sur l'import ; liaison unique (compte, identifiant distant)
et transaction atomique session/import/liaison. Même source concurrente ou réponse
perdue : relire le reçu/liaison et ouvrir le même UUID. Identifiants connus rendus
au propriétaire seulement. Un import comporte version de format, séquence source,
date d'import, messages conservés, compteur de pièces jointes et troncature.

La première demande reçoit l'historique restauré dans un nouveau thread natif.
Une reprise après changement de modèle/instructions conserve cet historique,
avec les échanges locaux terminés, sous la même borne de contexte.
Avant exécution d'une première demande importée, relire la source ; conflit ou
tour distant actif : arrêt sans appel modèle. La sauvegarde des nouveaux messages
reste protégée par les séquences et reçus existants. Un changement distant après
ce contrôle peut encore produire un conflit à la publication : aucune fusion
automatique, pas de promesse de verrou distribué couvrant toute l'exécution LLM.

## Réception
Tests snapshot/pagination/bornes/roles/projet/identités, imports concurrents et
perte de réponse, RLS et nouveau navigateur, reprise native sans génération,
affichage et actions mobile/tablette/desktop. Vérifier l'absence de republication
de l'historique et l'archivage/restauration cohérents des imports.
Sauvegarde privée, migration/déploiement, contrôle HTTPS, revue et GitHub.
Les essais ne lancent pas de modèle réel ; l'essai MCP utilise uniquement une
conversation synthétique identifiable et archivée à la fin.
