# Identité visuelle des agents — référence historique v1

> Remplacée pour les noms et attributions par [Identités v2](../identite-v2/CHARTE.md) : douze prénoms, spécialités à décider. Les anciennes fonctions ci-dessous ne constituent plus la proposition courante.

Demande du 28 novembre 2026 : Aparté est très apprécié pour l’interaction avec Nora
et le suivi des projets, mais trop chargé. Définir d’abord noms, rôles, portraits
et icônes, puis proposer une composition plus légère. Cette charte est une
proposition cohérente, pas une validation finale des nouveaux portraits.

## Contrat d’usage
Nora reste seule interlocutrice : voir docs/specs/INTERLOCUTRICE-UNIQUE.md.
Les spécialistes et sous-agents apparaissent dans le suivi facultatif En coulisses
et les réglages avancés. Aucun portrait d’agent ne crée une destination de chat.
Le logo Nora identifie l’application ; son portrait identifie l’assistante.
Focus, Complice, Capitaine sont des tons, pas d’autres personnages ou identités.

## Distribution initiale, non limitative
| ID | Nom affiché | Type et rôle | Forme et accent |
| --- | --- | --- | --- |
| nora | Nora | Assistante et coordinatrice ; demande, synthèse, délégation, résultats | Drone blanc ovoïde approuvé, ailettes latérales, anneaux orange, visière noire et deux yeux cyan |
| lin | Lin | Spécialiste développement ; code, intégrations, corrections | Tête anguleuse, visière en V, accent orange cuivré |
| atlas | Atlas | Spécialiste recherche ; sources, comparaison, vérification documentaire | Tête haute, grandes lunettes rondes, accent sauge |
| iris | Iris | Spécialiste analyse ; données, calculs, diagnostic et synthèse structurée | Tête ovale, deux antennes fines, accent prune |
| testeur | Testeur | Profil de sous-agent de validation ; tests et preuves observables | Petite tête carrée cyan, un bandeau horizontal, capot court |
| relecteur | Relecteur | Profil de sous-agent de revue ; cohérence et défauts du livrable | Petite tête rectangulaire miel, lunettes rectangulaires distinctes d’Atlas |

Les sous-agents sont délégués selon la mission, par Nora ou un spécialiste. Leur
parent n’est pas fixé à Lin par le dessin. Plusieurs instances d’un profil doivent
avoir des identifiants métier distincts et une mission/parent explicites dans le
suivi. Ces six profils ne constituent pas une limite de produit.

## Famille graphique et déclinaisons
Porcelaine blanche et visière sombre communes, petits accents identitaires,
volumes et lumière cohérents avec le drone Nora existant. Portraits sans décor,
pose frontale ou trois-quarts constante, cadrage de tête et épaules minimal.
L’icône est une silhouette simplifiée de la même tête, lisible à petite taille et
en monochrome ; elle n’est ni un CPU, ni un puzzle, ni une lettre de remplacement.
Ne pas permuter les portraits entre personnages ou réinventer leur forme à chaque
écran. Le portrait approuvé de Nora reste la référence, sans remplacement implicite.

La couleur identitaire ne code pas l’état. Prêt, En cours, En attente, À reprendre
utilisent un badge/texte séparé ; un personnage vert ne signifie pas disponible.
Les icônes de fonction restent distinctes : CPU=modèle LLM, puzzle=skill,
document=prompt, personne/étoile=personnalité, prise=connexion, horloge=routine,
éclair=événement. Les rôles sont métier, pas liés à un fournisseur/modèle précis.

## Livrables et limites
Planche visuelle de portraits/icônes à produire avant les nouveaux écrans. Les
icônes de la planche sont des concepts raster, pas des SVG ni un sprite qualifié.
Les portraits de spécialistes v1 sont proposés ; la direction devra être retenue
puis déclinée en assets réutilisables, avec tests de contraste et tailles réelles.
Les anciens prototypes restent historiques et ne font pas autorité sur cette v1.


## Planche réalisée
portraits-et-icones.png illustre les six identités, portraits et variantes couleur/
monochrome. Génération image_gen.imagegen intégrée, références : portrait Nora
approuvé et silhouettes Essaim. Prompts conservés dans prompts.json.
Les variantes ne sont pas des glyphes vectoriels ni des fichiers déjà qualifiés
à seize pixels. Vectorisation et export des portraits individuels à réaliser
après choix de la direction ; ne pas utiliser des recadrages non revus comme assets
finaux. Répéter le nom à côté du portrait en suivi, ou fournir un nom accessible
si l’icône est seule ; ne pas dupliquer inutilement un libellé au lecteur d’écran.
