> Correctif du 11 décembre : cette intervention utilisait le mauvais serveur.
> Jérôme a précisé que Nora mobile doit utiliser mcps.natio.re. Connexion V4
> retirée, agents/skills et deux connecteurs dédiés restaurés. Cette revue
> décrit la vérification technique passée, pas un choix produit toujours valide.

# Raccordement Infrastructure V4 — auto-revue du 11 décembre 2026

Le blocage venait d'une séparation entre les anciens MCP Hetzner/OVH sans accès
fournisseur et les comptes déjà configurés dans Infrastructure V4. Les deux
accès existants ont été revalidés réellement : actifs et sains. Les clés
fournisseur n'ont pas été extraites ni recopiées et aucune session permanente
OVH n'a été créée.

## Correction et configuration

- Nouvelle connexion du compte natio.jerome@gmail.com vers le MCP Infrastructure
  V4 canonique, avec son accès agent existant transporté directement en mémoire
  entre processus protégés, sans secret dans les arguments, stdout ou le dépôt.
  Création/rafraîchissement/grants via API de l'app, stockage privé standard et
  sauvegarde privée préalable de la configuration.
- Identité service infrastructure admise seulement pour l'origine/chemin V4
  exacts. Un autre hôte ou chemin reste une connexion tierce ; pas de droits
  spécialistes dérivés d'un simple nom.
- Service sélectionnable dans l'éditeur et les schémas de droits. Adam et Sacha
  reconfigurés explicitement sur ce compte via API versionnée, autres réglages
  conservés. Aucun changement de grant par défaut pour les autres comptes.
- Quatre méthodes infrastructure du compte adaptées aux outils V4 : inventaire,
  catalogue, actions, opérations versionnées/idempotentes et issues inconnues.
  Saisies privées, achats plafonnés et absence de double confirmation explicités.
  Modifications conservées par le CRUD des skills du compte ; aucune réécriture
  des personnalisations d'autres comptes ou des snapshots des missions anciennes.
- Deux anciens connecteurs désactivés après preuve du nouvel accès, credentials
  conservés. Autres services et WhatsApp inchangés.

## Preuves et limites

22 outils SDK réellement découverts et sélectionnés ; 13 lectures seules sans
écriture exposée en mode lecture seule. Comptes fournisseurs et catalogue des
localisations Hetzner lus depuis le broker effectif du worker. Droits spécialistes
et nouveau service relus après configuration. Comptes principal et Vapoliquid
restent distincts et doivent être choisis selon la zone gérée.

Contrôles ordinaires : types/frontières817, format et build44routes ;197tests
backend (196réussites/1SQL opt-in ignoré),37PostgreSQL dédiés ; suites UI catalogue
équipe et connexions MCP aux quatre formats. Test ajouté sur identité canonique,
hôte/chemin tiers, lecture seule et retrait de la connexion.

Aucune dépense, création/suppression de serveur, modification de domaine/DNS ou
mutation fournisseur utilisée comme test. Une permission métier visible et un
jeton sain ne prouvent pas à eux seuls la réussite future de chaque action
fournisseur. Aucun essai modèle payant ou certification de tous les modèles.
Parcours HTTPS réel : connexion visible sur390px, service coché pour Adam sur
390/320px, zéro débordement et aucune erreur console avant déconnexion technique
(réponse401 de la lecture encore en vol après révocation attendue). Session
technique déconnectée, fichier de transfert de cookie supprimé.

API/worker/gateway/engine/UI publiés sans migration ni modification du sandbox,
avec porte de file/voix tenue et ancienne release conservée. Auto-revue seulement.

Preuves : output/qualification/infrastructure-v4-2026-12-11.
