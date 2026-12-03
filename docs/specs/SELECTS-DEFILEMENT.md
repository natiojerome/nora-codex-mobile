# Correctif de défilement des choix — 3 décembre 2026

Signalement : les listes des selects custom ne défilent pas. Reproduire sur la
version publiée avec une liste synthétique longue, sans donnée ni écriture réelle.
Vérifier la molette, le geste tactile natif, le clavier, les options en fin de liste,
les groupes/disabled, la recherche/aucun résultat, le choix courant, Escape et le
focus, les petits écrans et le dialog métier sous-jacent.

Le fieldset sémantique ne doit pas servir de viewport de défilement : conserver
ses radios/valeurs et lui donner un parent flex borné, réellement scrollable.
L’en-tête et la recherche restent fixes ; aucun défilement du fond, aucune
sélection provoquée par un geste de défilement. Les mêmes valeurs FormData et
événements change alimentent les contrôleurs. Cliquer le choix déjà sélectionné
ferme sans écrire ; un changement effectif ne déclenche qu’un seul change.

Qualification : preuve avant/après, vrai geste molette et geste tactile/CDP, listes
courtes/longues/texte long, sélection hors premier écran, compte/route/options et
fermeture du parent, 320/390/768/1440 et hauteur réduite. Rejouer les suites UI,
types/frontières/format/build/backend, auto-revue et déploiement statique atomique.
Vérifier le HTTPS et les assets ; aucune nouvelle génération LLM ni mutation des
données réelles. Pas de modification serveur/SQL.
