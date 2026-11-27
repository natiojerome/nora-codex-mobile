# Audit UI avant retrait — 27 novembre 2026

Base lue : 9f60949 ; aucun code produit modifié pendant cet audit.
Sources : apps/web/src/{catalog,main,pages,components,actions,remote-data}.ts,
build.mjs, renderer/components.mjs, tokens.css, captures qualification/ui/station.

## Constats

| Priorité | Défaut | Preuve | Traitement spécifié |
|---|---|---|---|
| P0 | Maquettes présentées dans le parcours normal | main.render appelle preview si route non live ou rendu absent ; 59 aperçus encore servis | Manifeste réel, aucun fallback maquette |
| P0 | Actions sans fonction visible | Micro dans le composeur, CTA voix au QG, Photo dans les pièces jointes ; handlers ouvrent un écran d’indisponibilité ou une notification | Retrait complet des contrôles et destinations |
| P0 | Notifications trompeuses | Handler demande une permission sans mécanisme de livraison | Retirer écran et action |
| P0 | Menus mixtes | Agents, Skills, routines, workflows et mémoire accessibles malgré services absents | Navigation issue des seules routes produit |
| P1 | Indicateurs vides | Contexte/quota/reset et tokens affichent des tirets ; détails renvoient à une absence de données | Retirer ces instruments |
| P1 | Titre technique de conversation | sessionTitle utilise mission.prompt, qui inclut les Prompts actifs ; visible dans conversation-fixture.png | Titre local saisi ou date, jamais prompt moteur |
| P1 | Répartition cassée des métadonnées | Footer des bulles : spans et boutons de largeur inégale, dernière cellule écrasée sur mobile | Footer réservé aux données réelles avec disposition stable |
| P1 | Faux rattachement de projet | Header conversation affiche toujours Projet · Espace de test | Contexte local exact, pas de projet supposé |
| P1 | Couplage styles maquette/produit | design.css inclut tous les styles et styles inline externalisés des 128 rendus | Isoler le bundle produit et corriger les composants touchés |
| P2 | Repli d’icône silencieux | icon utilise paths.file pour tout nom inconnu | Noms vérifiés, échec explicite lors de qualification |
| P2 | Horaires figés | stamp force Indian/Reunion, titre Heure de La Réunion malgré profil configurable | Respecter le fuseau configuré |

Les captures consultées montrent des défauts de mise en page ; elles ne prouvent
pas une panne de téléchargement des PNG. Le chargement et les dimensions seront
vérifiés dans le navigateur avant de conclure qu’une ressource est cassée.

L’audit précédent validait surtout les 128 routes et leur largeur. Il n’établissait
ni la pertinence des actions, ni un fonctionnement métier, ni la bonne répartition
des bulles avec un long nom. Ces contrôles deviennent obligatoires.
