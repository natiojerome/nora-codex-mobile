# Mémoire MCP — intégration Onde

## État vérifié le 28 novembre 2026

Le compte de l'installation dispose d'une clé Memory valide ; inventaire réel
via SDK : huit outils, contrats conformes à nora-mcps/memory. Conversations n'a
pas de clé sur cette installation. Les échanges locaux restent locaux ; leur
synchronisation exige un autre lot (outbox, baux, idempotence, consentement).
Aucune migration implicite, aucun appel modèle dans cette qualification.

## Périmètre livré par ce lot

- `/memoire` : recherche textuelle paginée, filtres portée/type, état vide,
  chargement/erreurs ; liste des extraits, date, type et portée.
- Détail en overlay : contenu, contexte stable namespace/id, provenance,
  confiance, tags, version et dates ; historique paginé en lecture seule.
- Création et édition en overlay, titre/contenu/type/tags. Création personnelle
  ou portée projet/société avec contexte explicite. L'édition partielle préserve
  portée, contexte, provenance et confiance. Les changements de ces métadonnées
  restent hors UI dans ce lot ; ils sont visibles au détail.
- Oubli : confirmation explicite sur le souvenir relu, expectedVersion ; contenu
  et révisions supprimés du service actif, sauvegardes selon leur rétention.
- Création : operationId conservé en mémoire du navigateur pendant une issue
  inconnue ; rejeu exact, aucune nouvelle création concurrente. Pas de contenu
  mémoire enregistré dans localStorage/sessionStorage. Une fermeture/recharge
  pendant une issue inconnue impose de rechercher avant de créer à nouveau :
  marqueur UUID seul en sessionStorage par compte, bannière et FAB bloqué
  jusqu’à vérification explicite de la recherche. Aucun titre/contenu stocké.
- Une seule écriture à la fois côté navigateur, même après fermeture du dialog.
  Une mutation ne rouvre jamais un dialog fermé lors de son achèvement.
- Conflit/issue inconnue en modification ou oubli : relire avant toute nouvelle
  écriture, saisie conservée ; aucune nouvelle tentative automatique.
- Connexions : option distincte `memoryTools`, désactivée par défaut, indépendante
  de `projectTools`. Permet uniquement recherche et lecture des souvenirs du
  compte connecté, toutes portées (leur contexte est toujours retourné). Aucun
  coffre, création, édition ou oubli accessible au modèle. Maximum global déjà
  imposé de douze appels outils par demande. Contenus traités comme données,
  jamais concaténés aux instructions. Le catalogue d’outils entre dans l’empreinte du checkpoint ; tout changement
  ouvre un thread natif neuf avec restauration bornée de l’historique métier,
  sans changer le fil Nora. Les appels déjà démarrés gardent leurs permissions.

## Contrats et frontières

La passerelle authentifiée, protégée par origine/cookie, expose uniquement GET
`/ui/memories`, GET `/ui/memories/:id`, GET `/ui/memories/:id/revisions`, POST
`/ui/memories`, PATCH `/ui/memories/:id`, POST `/ui/memories/:id/forget`.
Schemas stricts, UUID, versions positives, limites de taille/pagination locales.
Pas de proxy MCP arbitraire. Clé dédiée privée côté serveur ; SDK officiel,
endpoint fixé à mcps.natio.re/memory, redirections refusées. Pas de retry réseau
sur mutation ; GONE distinct de NOT_FOUND/CONFLICT/issue inconnue. Le modèle ne
reçoit qu'une représentation structuredContent, sans duplication texte JSON.

Aucun nouveau stockage SQL, aucune table mémoire locale, aucune révision copiée
implicitement. Les écritures sont effectuées par le service MCP avec isolation
utilisateur et CAS ; l'application n'invente pas de déduplication sémantique.

## Réception

Tests backend : liste blanche/service Memory, isolation de credentials, transport
SDK, GONE, issue inconnue sans retry, schemas HTTP stricts, préservation des
champs, cookie/origine, politique legacy et indépendante, outils lecture seuls.
Tests navigateur : 320px avec noms/contenus longs et caractères HTML, filtres,
pagination, détail/sources/révisions, création incertaine/rejeu même UUID,
conflit édition/saisie conservée/relecture, oubli confirmé, desktop/tablette.
Contrôles habituels + PostgreSQL jetable de non-régression, auto-revue documentée.
Qualification HTTPS en lecture seule ; aucune donnée utilisateur modifiée.
