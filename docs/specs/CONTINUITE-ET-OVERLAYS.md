# Continuité des conversations et overlays — 27 novembre 2026

## Défauts et plan
Le CTA mobile du QG ouvre S122, qui crée un identifiant temporaire à chaque visite. Aucun fil vide ne figure au serveur. Les liens de réglages/Prompts ne portent pas toujours la session et un rechargement perd son état. Les éditeurs de projet et autorisations sont insérés en fin de page. Les réglages fournisseur réutilisent le long onboarding et confondent connexion et défaut.

1. Ajouter des conversations durables dès leur ouverture, avec titre et sélection de modèle persistés. PUT idempotent pour créer, GET pour reprendre, PATCH pour renommer/configurer. Migration additive, anciens fils conservés.
2. Canonicaliser chaque URL de fil avec session ; conserver la session dans les écrans liés. Reprendre le dernier fil par défaut, créer uniquement par une action Nouvelle conversation explicite ou lorsqu’aucun fil n’existe. L’index inclut les fils sans message. Un échec de chargement ne se présente jamais comme un nouveau fil vide.
3. Séparer Connexions fournisseurs, Défaut pour les nouveaux fils et Modèle de cette conversation. Réutiliser un sélecteur compact en overlay pour les deux dernières portées ; connecter un fournisseur en overlay, sans rejouer nom/fuseau/onboarding.
4. Afficher les éditeurs déclenchés par un bouton dans un dialog centré : éléments de projet, autorisation historique, Prompts et réglages de conversation. Garder erreurs/champs dans ce dialog et supprimer les formulaires de fin de page.
5. Vérifier par le navigateur le chemin QG → reprendre → réglages/Prompts → retour → rechargement → second message, et la création/reprise d’un fil vide. Qualifier sur la vraie installation, puis auto-revue et déploiement avec sauvegarde.

## Contrats
Session : id/workspace/title/engine/createdAt/updatedAt. Engine = provider/model/effort, sans secret. Création PUT par UUID, même workspace exigé si existant. PATCH strict, modèle revalidé dans la passerelle avant sauvegarde. Les missions prennent un snapshot de la sélection de leur session. Modifier le défaut ne change pas les fils configurés. Les paramètres inconnus sont rejetés. Absence de fil : NOT_FOUND, affichée comme erreur, sans création implicite de remplacement.

## Réception
Deux messages après rechargement restent dans le même fil et produisent une seule conversation ; un fil sans message est visible et réouvrable depuis un autre navigateur ; titre et modèle persistent côté serveur ; le QG propose Reprendre quand un fil existe ; chaque action d’édition ouvre un dialog visible sur 320×568 avec validation accessible et aucun formulaire ajouté sous une liste. Connexion fournisseur et choix du défaut sont explicitement séparés. Aucun changement de connexion ou de modèle n’envoie de demande au LLM.

## Reprise des anciens checkpoints
Trois fils existants n’ont pas de profil de permissions enregistré et restent refusés par l’ancien adaptateur. Ne pas reprendre ce thread natif avec ses anciennes permissions. Au prochain message, démarrer un thread neuf avec le profil actuel validé et restaurer les échanges terminés depuis la base Nora, sans changer l’identifiant public de la conversation. Historique borné à 32 échanges / 64 000 caractères ; troncature explicite dans l’événement. Garder un indicateur de restauration en attente dans le checkpoint jusqu’à l’accusé de réception du tour, pour résister à une coupure avant son démarrage. Les profils nommés divergents restent refusés. Aucun accès aux anciennes commandes ou aux identifiants.
