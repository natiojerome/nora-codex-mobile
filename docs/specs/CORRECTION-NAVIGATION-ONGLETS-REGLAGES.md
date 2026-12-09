# Correction de navigation des onglets Réglages

## Défaut reproduit
La navigation attendait refreshStore pour chaque changement d’onglet. Une panne
ou lenteur de /preferences empêchait d’atteindre le rendu et le chargement de la
section : l’URL changeait, Général restait sélectionné. Le diagnostic HTTPS frais
fonctionne en réseau normal ; le test avec panne reproduit le blocage.

## Correction et réception
Afficher immédiatement la section sélectionnée, avant toute lecture. Le profil
est déjà hydraté à la connexion ; ne pas relire ni réconcilier ses opérations lors
d’un clic d’onglet. Les notifications et le mode d’exécution gardent leurs propres
lecteurs et erreurs. Un clic sur la section active ne fait rien ; remettre le scroll
local en haut sur une autre section. Préserver clavier, brouillons et contexte.

Vérifier la régression en refusant /preferences après l’ouverture : Notifications,
Système et Général fonctionnent, et les champs de notifications se chargent.
Rejouer les tests des onglets, des notifications contextuelles et les contrôles du
dépôt. Vérifier la version publiée en HTTPS sans mutation ni appel modèle.
