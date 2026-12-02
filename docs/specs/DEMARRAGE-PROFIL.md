# Démarrage avec des préférences navigateur anciennes

Signalement : rechargement complet bloqué sur Configurer Nora, message générique de refus moteur. État identifié dans le code : sessionState attend hydrateStore avant loadEngine ; un import local refusé par le schéma strict des préférences interrompt donc le démarrage avant même la lecture du moteur. Les tests précédents utilisaient soit un navigateur neuf, soit des imports acceptés par une fixture permissive.

Contrat : une erreur de synchronisation des préférences ne transforme pas un moteur déjà configuré en onboarding. Conserver le cache du même profil et les opérations non résolues, signaler la synchronisation à vérifier, puis lire le moteur normalement. Ne pas supprimer le stockage du navigateur.

Importer uniquement les champs du contrat serveur, avec sauvegarde brute locale avant normalisation. Un ancien import déjà en attente ne peut être remplacé que si son reçu est absent et son ancien payload explicitement refusé avec INVALID400 ; nouvelle clé pour le payload corrigé, sauvegarde immuable de l'ancien. Un reçu présent interdit le rejeu, une issue inconnue conserve l'opération et sa clé.

Qualification : navigateur avec anciennes préférences/anciens imports, véritable validateur HTTP des préférences et stockage synthétique ; panne de lecture des préférences, reprise/rechargement sans doublon et préservation de sauvegarde. Aucun appel de modèle ni mutation des préférences utilisateur réelles pour qualifier.
