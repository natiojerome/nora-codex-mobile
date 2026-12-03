# Onboarding et identité de l’assistante

## Périmètre
Même univers Onde : en-tête compact fixe, ardoise au focus, champs et sheets actuels, avatars transparents du catalogue existant. Audit des 40 vues du manifeste : nom/avatar cohérents et aucun remplacement du texte utilisateur. Nora reste la marque du harness ; l’assistante a un nom et un portrait personnalisables par profil.

Quatre étapes nommées communes : Compte → Fournisseur (connexion comprise) → Modèle → Identité. Inscription/connexion en place, pas de portail MCP humain ajouté. Explications techniques en détails repliables, actions stables, erreurs au bon endroit, attente explicite. Compte existant configuré : accès direct, pas de réonboarding forcé ni de clé remplacée.

Reprise d’onglet par profil : fournisseur, modèle, effort et étape ; brouillon d’identité autorisé sans secret. Ne jamais conserver mot de passe, clé, code ou URL d’autorisation. Modèle/fournisseur réellement connectés vérifiés à la reprise. En cas de perte réseau, choix conservés et nouvelle lecture explicite ; pas de répétition automatique d’une inscription.

## Identité
Préférences serveur existantes, champs assistantName (1–40 caractères sans contrôles, bords nettoyés, Unicode NFC) et assistantAvatar (nora/alma/zoe/adam). Nom humain distinct. Défauts rétrocompatibles Nora/portrait original. Quatre portraits déjà disponibles, aucun téléchargement arbitraire ni doublon des rôles des spécialistes.

Choix au dernier écran d’onboarding, modification dans Réglages/Profil. Nom et avatar dans l’en-tête, accueil, conversation, composeur, navigation et coordination ; titres/accessibilité et textes d’action cohérents. Les noms de projets, messages utilisateur, anciens contenus et identifiants techniques ne sont pas réécrits. Marque et compte Nora restent identifiables.

Identité sauvegardée et confirmée avant la validation finale du moteur : une erreur de préférences ne doit pas produire un faux succès. Isolation compte/appareil, reçus idempotents, reprise existante et validation des imports conservées.

Le nom est inclus dans le snapshot d’instructions de chaque nouvelle mission, avec révision effective. Les missions existantes ne changent pas en cours d’exécution. Aucune permission, skill, modèle ou identité de spécialiste modifiés. Le nom d’un profil de personnalité reste un nom de style distinct du nom de l’assistante.

## Validation et publication
Tests origine/profil/validation des préférences, reprise/perte réseau, connexion MCP sans réactivation, garde fournisseur et échec d’enregistrement final. SDK et onboarding natifs sans génération. PostgreSQL temporaire : persistance/reçus/isolation et snapshot d’identité. UI 320/390/768/1440, noms longs, choix d’avatars, mot de passe absent du stockage, compte existant et profil différent ; audit 40 vues par manifeste, vérification des états chargés, géométrie et textes.

Types/format/build/backend, régressions UI, auto-revue et corrections. Archive privée, déploiement API/worker/gateway/statique sans migration SQL destructive, garde de compatibilité des préférences nouvelles, contrôle HTTPS en lecture seule ou données synthétiques nettoyées. Docs/design et GitHub.
