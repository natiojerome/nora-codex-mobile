# Revue du nettoyage UI — 27 novembre 2026

Auto-revue réalisée après implémentation ; ce document ne prétend pas être une
revue indépendante. Base auditée : 9f60949. Specs/plan/audit committés d’abord
dans 85a14e5. Aucun nouveau service métier n’a été ajouté pendant ce lot.

## Diff et invariants relus

Manifeste et destinations ; suppression du fallback en maquette ; anciennes
adresses et paramètre design ; actions du composeur et des menus ; compte,
fournisseur et données privées ; titre des conversations ; CSS des bulles ;
images/icônes et bundle produit ; exports et données locales ; contrôles CI.

Le backend et les formats de stockage restent inchangés. Les clés et sessions
ne sont ni réémises ni publiées. Aucune migration de mission/projet ou suppression
de donnée. Les noms locaux choisis par l’utilisateur restent prioritaires.

## Constats et corrections

| ID | Gravité | Constat | Correction et vérification |
|---|---|---|---|
| R01 | P1 | Normaliser une URL contenant seulement design pouvait laisser un ? vide | Retirer le paramètre puis reconstruire une query seulement si non vide ; liens retirés testés |
| R02 | P1 | Une demande absente pouvait afficher la dernière demande disponible | Respecter l’identifiant demandé, sinon état vide ; identifiant absent testé dans le navigateur |
| R03 | P1 | Édition d’un Prompt sans identifiant ressemblait à une création | État de sélection explicite avec lien réel vers les Prompts ; cas sans identifiant testé |
| R04 | P1 | Les headers de bulles pouvaient écraser auteur/date/actions | Grille dédiée par auteur, nom tronqué avec texte accessible, boutons 44px ; géométrie contrôlée sur cinq viewports |
| R05 | P1 | Le titre de conversation reprenait le préfixe des Prompts moteur | Titre humain enregistré au premier reçu ; nom explicite conservé ; ancien fil sans nom identifié par date |
| R06 | P2 | Identité/illustrations et helpers de maquette arrivaient dans le même module | Exports icons/identity séparés, aucun preview.js ni HTML de maquette dans le produit |
| R07 | P2 | Un nom d’icône inconnu était masqué par une icône de document | Répertoire strict ; les 33 parcours passent sans erreur d’icône |
| R08 | P2 | Les longs mots pouvaient déborder des profils ou messages | Retour à la ligne autorisé, min-width du profil corrigé, conservation du ratio du drone |

| R09 | P1 | Titre et contexte dépassaient ensemble le header fixe sur petit téléphone | Titre et contexte sur une ligne chacun, texte complet accessible ; contrôle des rectangles dans le header ajouté |

| R10 | P1 | Le déploiement statique imposait encore 128 routes ; le premier essai a été arrêté avant activation | Validation par manifeste produit, refus des anciens HTML/preview ; trois tests du garde-fou sur fixtures et build réel |

| R11 | P1 | Le garde de connexion masquait l’état de lien expiré | Écran public d’erreur accessible sans compte, sans accès aux données privées ; scénario après déconnexion et contrôle HTTPS ajoutés |

## Résultats

24 tests backend/MCP/auth/moteur passent ; la suite SQL ordinaire reste ignorée
sans base, et aucun SQL n’a été modifié dans ce lot. La CI rejoue la suite
PostgreSQL isolée et ajoute maintenant les quatre parcours navigateur :
interface produit, compte MCP, fournisseur/modèle et données Projets/Conversations.

Les 33 routes produit sont parcourues à 320×568. Les destinations visibles sont
vérifiées contre le manifeste ; les anciennes routes voix/agents/skills/routines/
workflows/mémoire/notifications/quotas et catalogue ne peuvent ouvrir de maquette.
Logo/drone chargés, aucun PNG manquant constaté dans les parcours contrôlés ;
aucune erreur JS/CSP ni style inline. Bulles avec auteur long et réponse réelle
de fixture vérifiées à 320×568, 360×648, 390×844, 768×1024 et 1440×900.
Fuseau configuré, titre humain, pièce jointe texte, copie, Prompts, archive,
déconnexion et reçu après coupure sont testés. Les tests de données vérifient
également les conflits de version et le second navigateur.

## Limites explicites

Cette revue n’active ni voix, notifications, skills, agents ou automatisations.
La synchronisation des nouveaux messages et le lien projet/workspace restent
hors périmètre, sans entrée trompeuse dans le produit. Les services peuvent
rester configurables sans être déjà autorisés par le compte courant.
La vérification HTTPS finale est consignée dans qualification/ui/station/live.json ; elle ne fabrique
pas de cookie propriétaire pour afficher des données privées.
