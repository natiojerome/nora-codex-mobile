# Saisie privée intégrée au Coffre

Périmètre approuvé : dialog privé réutilisable multi-champs ; ponctuel sans stockage durable de valeurs, conservation dans le MCP Coffre existant. Portées compte/projet/conversation = autorisations. Pas de second coffre local. Références et statuts uniquement au modèle. Réauthentification humaine pour afficher/copier ; valeurs brèves en mémoire navigateur, pas de localStorage/history/clipboard automatique ni journal. Presse-papiers à l'initiative de l'utilisateur.

Architecture : gateway propriétaire des formulaires/statuts et autorisations, métadonnées atomiques hors workspace ; ponctuel en mémoire avec expiration et invalidation au redémarrage. Coffre existant : entrées privées identifiées en SQL/RLS, exclues des outils MCP ordinaires y compris read/update/delete ; pont HTTP à clé spécialement enrôlée. Valeurs durablement chiffrées par OpenBao actuel et sauvegardes existantes, aucun nouveau chiffrement maison. La clé de pont est un credential d'installation, distinct des secrets métier.

Schéma de formulaire versionné : UUID stable, titre, champs nommés/text|secret/required, conversation et projet vérifiés côté serveur, destination fermée (note privée ou connexion MCP existante). Aucun URL de destination fourni par le modèle, aucune valeur initiale dans le schéma. Lien public /prive/:id soumis à l'authentification ; l'UUID n'accorde aucun droit. Saisie et erreurs uniquement dans le dialog. Un envoi accepté ne crée pas de message contenant les réponses.

Conservation choisie par l'utilisateur. La connexion MCP réutilisable exige une référence durable au coffre (portée compte ou projet compatible avec la connexion), pas un jeton copié dans sa configuration. Résolution uniquement par l'adaptateur serveur, contrôle de cible/portée, retour modèle expurgé par la protection MCP existante. Les notes privées acceptent aussi conversation et ponctuel ; pas d'usage générique secret->shell/HTTP arbitraire. Autres adaptateurs via port explicite ultérieur.

Plan :1 protéger les entrées Coffre et clé de pont ;2 métadonnées/rejeu/TTL et routes gateway ;3 outils Nora demande/statut sans lecture de secret ;4 page privée/formulaires/réauth/afficher/copier/modifier/supprimer et référence MCP ;5 tests sécurité et UI4formats ;6 revue, sauvegardes privées, publication et HTTPS. Une donnée absente, expirée ou après redémarrage n'est jamais un succès d'utilisation. Pannes/réponses perdues réconciliées par mêmes UUID et versions, pas de duplication ni de reprise de secret en clair.

## Contrats et états

Métadonnées locales `version:1` : formulaires, UUID, description/champs et statuts,
aucune réponse ; écriture atomique/fsync en 0700/0600. La clé de pont est un
credential d'installation privé, pas une copie locale du coffre métier.
Les valeurs ponctuelles restent en mémoire de la passerelle, dix minutes depuis
la demande, avec budget mémoire technique de 16 Mio/compte. Redémarrage = perte
explicite de ces valeurs. L'autorisation humaine dure cinq minutes et est liée
au hash de la session navigateur. Aucun chiffrement applicatif supplémentaire :
OpenBao chiffre au repos et TLS protège le transport ; le destinataire autorisé
reçoit nécessairement la valeur déchiffrée pendant son utilisation.

GET `/ui/private` et `/ui/private/requests/:id` : métadonnées. POST demandes :
schéma fermé sans valeurs initiales. Soumission : champs attendus seulement,
conservation et portée choisies. Read/update/delete : session et réauthentification
récente obligatoires, version pour mutation. Tous ces accès exigent le profil
courant ; mutations navigateur soumises à l'origine. Réponses no-store.
`nora_private_form` et `nora_private_status` utilisent deux routes internes
strictement autorisées (loopback, clé opérateur, profil vérifié), liées à la vraie
conversation et à son projet déduit du serveur. Aucune route interne de lecture.

Erreurs : 400 schéma/champs/portée invalides ; 403 origine, identité ou cible
refusée ; 404 demande/entrée absente ; 409 conflit/rejeu divergent/version ;
410 expiré ; 412 connexion au coffre requise ; 428 réauthentification requise ;
503 service indisponible. Elles restent dans le dialog, sans retour des valeurs.
Les clés de pont perdues pendant l'inscription sont réconciliées par label
compte/installation, sans toucher aux clés Vault ordinaires.

## Réception et limites

- Deux comptes ne peuvent pas lire leurs demandes/valeurs réciproques ; statut
  limité au fil demandeur, projet fourni faux rejeté, projet réel dérivé.
- Même opération ne duplique pas une entrée ; conservation/portée et valeurs
  divergentes sont refusées. Une référence MCP ne remplace pas ses permissions.
- Les outils Vault ordinaires ne lisent pas les entrées privées, même avec la
  clé de pont ; garde RLS conservée lors d'un retour à l'ancien binaire.
- Formulaire rempli, mots de passe masqués, erreurs, copie et CRUD exercés en
  navigateur aux largeurs 320/390/768/1440 ; aucune écriture de message modèle.
- Mise en service HTTPS vérifiée avec compte réel et donnée synthétique supprimée.
  Le mot de passe réel de l'utilisateur n'est pas demandé pour les essais : les
  succès/refus de réauthentification sont qualifiés avec le portail synthétique.

Premier usage automatisé raccordé : bearer d'une connexion MCP existante non
OAuth et non gérée. La connexion est liée à la référence et sa portée, jamais à
une copie persistée du token ; accès outils à autoriser par le parcours MCP
habituel. Portée conversation disponible pour les notes, pas pour une connexion
réutilisable. Les autres intégrations doivent fournir leur adaptateur explicite.
Aucun relais générique vers shell/URL, aucune reprise automatique d'un tour modèle
lorsque l'utilisateur soumet le formulaire : retour au fil puis statut au tour
suivant. Aucun essai modèle payant ou installation native dans cette tranche.
