# MCP compacts et filtres — 8 décembre 2026

## État et demande

La page MCP présente encore des descriptions, deux lignes de faits et un bouton
par carte, avec des sections essentiels/facultatifs. Jérôme demande une liste
moins textuelle et des filtres cohérents avec les onglets Outils et Skills.

## Plan et contrat

1. Réutiliser la navigation de capacités, le champ de recherche et les segments
   existants dans la barre fixe : Tous / Essentiels / Facultatifs.
2. Filtrer localement le catalogue déjà reçu par nom ou adresse, sans appel API
   ni mutation. Combiner recherche et type. Garder la saisie et le focus pendant
   la frappe et les rafraîchissements ; conserver les filtres entre onglets,
   les réinitialiser quand le compte est réinitialisé ou la page rechargée.
3. Afficher une liste unique : icône de service, nom, statut textuel et fraction
   d’outils autorisés. Retirer descriptions, portée, titres et paragraphes de
   groupe. Un toucher sur la carte ouvre la gestion existante en dialog.
4. Garder reconnexion explicite quand nécessaire, les accès essentiels requis,
   la portée et l’URL dans le dialog. Aucun contrat serveur ou droit modifié.

## Présentation

Réutiliser Onde et Space, encre #173b40, secondaire #526d70, papier #f2f7f6,
accent #087f79, ligne #dce8e4. Icônes existantes, alignement gauche, métadonnées
secondaires14px, nom16px. Une colonne mobile, deux desktop ; pas de texte explicatif
répété. Statuts lisibles sans dépendre de la couleur, contrôle clavier accessible.

## États et réception

Chargement, erreur de lecture et absence de résultats restent distincts. Un
statut inconnu reste À vérifier, un service désactivé Suspendu. La fraction
n’implique aucune disponibilité ; un catalogue partiel garde son signe +.
La recherche ne reconstruit pas son propre input. Un filtre sans résultat fournit
un message explicite. Le changement de profil n’hérite pas des filtres du précédent.

Vérifier recherche+type, zéro résultat, rafraîchissement, retour depuis Outils,
statuts, ouverture au clavier et gestion des droits. Qualifier320/390/768/1440px,
nom long et dialog rempli ; tests backend/types/format/build et suites MCP,
capabilities/conversations pertinentes. Auto-revue du diff et smoke HTTPS avant
livraison finale. Aucun appel LLM ni installation nécessaire pour ce lot.
