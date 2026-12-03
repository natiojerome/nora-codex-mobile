# Onboarding et identité — auto-revue du 3 décembre 2026

Périmètre : [spec](../specs/ONBOARDING-IDENTITE.md). Auto-revue du diff et des captures ; aucune revue indépendante revendiquée.

## Constats et corrections

- Les parcours Compte et Moteur annonçaient trois puis cinq étapes différentes. Ils partagent quatre étapes nommées : Compte, Fournisseur, Modèle, Identité. La connexion fournisseur reste dans sa propre étape.
- La configuration du moteur pouvait réussir avant les préférences. L’identité est désormais confirmée avant la validation finale. Un changement incertain se réconcilie avant une nouvelle écriture ; après un échec puis une correction du formulaire, la dernière saisie gagne.
- Une seconde actualisation pouvait perdre l’étape Identité après le rechargement du catalogue : l’étape est restaurée puis repersistée, avec test de deux actualisations successives.
- Le brouillon de l’onglet reprend fournisseur, modèle, effort et identité, avec une liste blanche par compte. Aucun secret d’autorisation n’y est stocké. Les réponses de catalogue et de reprise sont protégées contre un changement de profil.
- La carte d’un fournisseur affichait le nom humain à sa place. Elle affiche son fournisseur réel. Le défaut des nouveaux fils reste distinct du choix de chaque conversation.
- Les enfants héritent du contexte de personnalité du parent : leur contrat final réaffirme explicitement leur prénom de spécialiste et distingue ce rôle de l’identité de la coordinatrice. Les mentions Nora dans les profils portables désignent la coordinatrice, quel que soit son nom d’usage.
- Les instructions de coordination et de synthèse réimposaient le nom Nora. Elles désignent maintenant la coordinatrice ; le snapshot de chaque nouvelle mission porte le nom d’usage. Aucune modification rétroactive des missions ou des rôles des spécialistes.
- Un max-width en pourcentage dans la grille masquait le logo et le nom de l’en-tête. Les colonnes et la spécificité CSS sont corrigées ; le test vérifie la largeur effective du nom sur mobile et desktop.
- Le contrôle géométrique Onde a détecté un décalage entre le titre et les auteurs des bulles après élargissement du logo. La colonne reste compacte, avec nom ellipsé et nom complet accessible ; l’alignement existant est conservé.
- L’étape Fournisseur était tronquée sur 320 px. Les quatre colonnes sont adaptées à leurs libellés. Un premier bouton collant recouvrait le fuseau : remplacé par un véritable footer séparé, associé au formulaire via l’attribut form.
- Le choix d’avatars s’étirait excessivement sur desktop. Il reste limité à 360 px ; les réglages disposent de deux colonnes cohérentes.
- Le choix du nom ne remplace jamais le contenu des messages, des projets ou des prompts. Les valeurs sont échappées dans les textes, titres et attributs de l’interface. L’identité d’un profil déconnecté n’est pas montrée au suivant.
- L’information de synchronisation des conversations était périmée depuis la sauvegarde automatique : texte corrigé. Le fond de création de projet affichait deux fois Nouveau projet : rétabli à Projets.

## Contrats conservés

Le compte MCP et ses services ne sont pas recréés. Les services volontairement déconnectés ne se réactivent pas. Les connexions fournisseurs, clés et permissions ne sont pas remplacées. Aucun appel de génération pendant l’onboarding ou sa qualification.

Deux champs optionnels dans le document de préférences existant, sans migration SQL. Validation HTTP réelle : nom NFC de 1 à 40 caractères, contrôles interdits, quatre identifiants d’avatar. Le modèle ne reçoit qu’un nom cité, aucun nouveau droit. PostgreSQL capture l’identité sur la transaction de soumission existante, y compris avec un pool de taille un.

## Portée de la vérification visuelle

Les 40 vues sont parcourues sur 320 et 1440 px, avec overlays/contextes manquants et erreurs de services intentionnelles documentés dans le rapport. Ce contrôle structurel ne prouve pas tous les états métier remplis : les suites fonctionnelles existantes les qualifient séparément. Le parcours et les réglages d’identité sont aussi capturés sur 390 et 768 px, avec nom long et conversation remplie.

Les tests de validation ont utilisé le véritable registrar Fastify/Zod ; les erreurs de fixture (gestionnaire de validation absent, liste de missions vide, sélecteur d’avatar ambigu) ont été corrigées dans le test. Aucune modification de compte réel pour fabriquer un résultat.

Publication : archive privée, API puis passerelle/worker/web, garde de retour arrière contre un ancien validateur incompatible avec les nouveaux champs, contrôle HTTPS et révocation de la session QA. Résultats définitifs dans [QUALIFICATION](../QUALIFICATION.md).
