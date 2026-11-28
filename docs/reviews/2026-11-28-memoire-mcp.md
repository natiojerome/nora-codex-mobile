# Auto-revue — Mémoire MCP

Périmètre : [spec](../specs/MEMOIRE-MCP.md). Revue du diff par l'agent auteur,
pas une revue indépendante. Design Onde conservé, route dédiée /memoire.

## Constats et corrections

- L’audit a révélé un décalage de contrat existant : l’outil modèle Projets
  exposait projectId et le transmettait tel quel alors que le MCP attend id.
  Adaptation corrigée sans changer l’interface du modèle ; régression dédiée
  et lecture réelle de la fiche par cet outil dans la qualification MCP.
- Memory utilise explicitement son propre endpoint/credential. Liste blanche,
  authentification propriétaire et origine restent obligatoires. Pas de proxy
  arbitraire, export massif, secret ou outil d'écriture donné au modèle.
- Création : UUID réutilisé avec exactement le même contenu après coupure ;
  marqueur UUID seul par compte au rechargement. Aucun texte mémoire dans le
  stockage du navigateur. Pas de déduplication sémantique revendiquée.
- Édition : PATCH borné aux quatre champs éditables ; provenance, contexte,
  confiance et portée restent intacts. Conflit/issue inconnue bloque l'écriture ;
  comparaison explicite avec le contenu relu avant choix de continuer.
- Oubli confirmé avec version attendue. Une écriture de résultat inconnu ne peut
  être rejouée aveuglément. Révisions effacées côté MCP ; sauvegardes distinctes.
- Verrou navigateur commun aux dialogs : fermer pendant une écriture ne permet
  pas d'en lancer une autre et le résultat ne rouvre pas le dialog.
- Une seule représentation MCP structurée transmise au modèle. Source/contexte
  visibles, textes échappés dans l'UI, jamais injectés en instructions système.
- Anciennes politiques projectTools relues sans activer implicitement Memory ;
  mises à jour partielles sérialisées, fichier privé et remplacement atomique.
- Empreinte du checkpoint inclut les outils : activation/retrait provoque un
  nouveau thread natif avec historique métier borné, fil Nora inchangé.
- Pagination de révisions confirmée dans l'adaptateur réel : nextCursor contient
  une version décimale, à passer dans beforeVersion ; aucun curseur inventé.
- Extrait de carte corrigé à 320px (retour à la ligne + trois lignes maximum).
  Les sélecteurs de tests historiques ciblent désormais le switch Projets précis.
- Les captures HTTPS mémoire portent uniquement sur le dialog vierge ; aucun
  contenu de mémoire utilisateur n'est publié dans les preuves.

## Limites explicites

Les outils modèle sont expérimentaux côté Codex et en lecture seule. L'acceptation
native et les RPC sont qualifiés sans génération ; aucune obéissance/citation
spontanée du modèle n'est revendiquée. Accès autorisé à toutes les portées du même
compte, pas de partage entre utilisateurs, pas d'autorisation fine par projet.
Les nouveaux réglages n'interrompent pas les demandes déjà en cours.
Pas de copie locale des souvenirs, édition de métadonnées de portée/provenance ou
migration d'un autre harness. Recherche textuelle par mots, pas vectorielle.
La synchronisation des conversations reste un lot distinct : clé Conversations
absente sur cette installation, reprise/outbox/baux non raccordés ; aucune
continuité partagée en écriture annoncée.

## Validation

Voir docs/QUALIFICATION.md et qualification/memory, qualification/native/memory.json,
qualification/ui/onde-product/regression/memory. 44 tests backend, 14 PostgreSQL isolés et douze suites UI réussis. Contrôles
TypeScript/245 frontières, format, builds, trois gardes de publication et unités
systemd réussis. Codex natif accepte les outils sans génération. Cycle réel MCP
synthétique (rejeu, correction, conflit, provenance, révisions paginées, oubli et
GONE) réussi ; fiche Projets lue avec le contrat corrigé. Moteur/passerelle/static
déployés, API et SQL inchangés. Caddy validé ; 37 routes. Contrôle HTTPS en lecture
seule réussi, session QA révoquée, aucune donnée existante modifiée.
