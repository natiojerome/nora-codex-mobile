# Auto-revue — séparation complète des profils, 1 décembre 2026

Auto-revue, pas une revue indépendante. Spec écrite avant code ; remplace le
sélecteur global du lot du 30 novembre.

## Revue des frontières
- Cookie validé puis contexte AsyncLocalStorage du compte ; jamais d'identité issue
  d'un formulaire. En-tête d'intention comparé au cookie pour bloquer un ancien onglet.
  Les écritures sans intention de compte sont aussi refusées : anciens clients
  obligés de recharger ; heartbeat/arrêt vocal conservent le compte de la capture.
  Les profils connus affichés sont ceux authentifiés dans ce navigateur.
- Le broker Unix reçoit l'identité du gateway, valide son enregistrement et multiplexe
  des ressources natives séparées : comptes ChatGPT, clés, runtime, skills et voix.
- Nouveau home 0700 sous parent root non modifiable, UID/GID numérique réservé par
  profil ; pas de groupes supplémentaires hérités. Le profil initial garde ses
  chemins et accès. Le worker obtient le layout de la session persistée, aucun
  fallback sur les credentials initiaux pour un profil nouveau.
- Workspaces vérifiés par compte et marker non modifiable par un autre utilisateur ;
  droits d'écriture du profil sur son propre dossier. La reprise n'altère pas les
  UID/GID tiers de volumes éventuels ; symlinks non suivis.
- Clés API et MCP dans des fichiers privés serveur, aucun secret en localStorage.
  Compte et identités Unix sont à sauvegarder/restaurer ensemble.
- Synchronisation de tous les profils avec horloges indépendantes ; revue a corrigé
  l'usage d'une seule horloge qui aurait reset le backoff à chaque alternance.
- Préférences JSON par compte sous RLS, opérations UUID et reçus durables. Prompts
  protégés par révision, patchs préférences par champ, imports fusionnés, suppressions
  mémorisées. Un cache local ancien ne ressuscite pas un prompt supprimé.
- Succès annoncé après acquittement ; en cas de réponse perdue le client consulte le
  reçu avant de rejouer. Brouillons en conflit conservés localement et visibles dans
  Réglages, sans écrasement automatique. Copie locale avant migration conservée.
- Nettoyage des anciens libellés « installation » pour les réglages/skills du profil.
  Codes de portée portables existants conservés, pas de redesign de Onde.
- Déploiement coordonné avec gateway maintenu fermé entre mises à jour ; anciens
  backends sans cloisonnement non restaurés après création d'identités privées.

## Validation avant déploiement
69 backend, 24 PostgreSQL isolés, 17 suites navigateur. Fixtures multi-comptes,
deux navigateurs simultanés, import unique, ancien onglet, second appareil, conflit,
reçu perdu, suppression/reprise et non-écrasement de préférences concurrentes.
Qualification native avec Codex réel, sans identifiant réel ni demande modèle :
UID/home distincts, groupes vidés, installation privée de skills A et B, workspace
étranger refusé, lecture de l'autre home refusée et écriture dans son workspace
autorisée. Les politiques natives restent en place, pas de contournement du sandbox.
Le premier échec natif venait des droits du fichier témoin sous umask 0077 ; le
contrôle positif a été corrigé pour donner explicitement la lecture au groupe prévu.

## Limites explicites
Capacité matérielle, binaire, instructions socle et exploitation Ubuntu communs.
Un profil par compte MCP ; pas de synchronisation des réglages/clefs entre deux
installations Nora. Les drafts non envoyés restent par onglet. La migration des
anciennes données navigateur intervient sur l'appareil qui les possède lors du
prochain chargement du profil. Les tests mobile sont des émulations Chromium.
Contrôles réels après déploiement consignés dans QUALIFICATION.md.


Validation livrée le 1 décembre 2026 : check, format et build réussis ; 69 tests
backend réussis (groupe PostgreSQL exécuté séparément), 24 tests PostgreSQL isolés,
17 suites navigateur ; après le garde des anciens clients, tests backend relancés
et suites capture vocale/profils rejouées avec succès. Codex natif réel qualifié sur
fixtures sans compte réel ni génération : identités/groupes/homes distincts,
skills privés, accès étranger refusé, écriture dans son workspace autorisée.
Migration testée sur installation neuve et reprise du propriétaire initial.

Déploiement coordonné API/broker/worker/gateway/assets après sauvegarde privée de
la base et de la configuration/état natif. Dernier garde publié gateway/assets.
Audit HTTPS : 37 routes × quatre formats, conversation sur cinq formats, assets
conformes, aucune écriture bloquée ni erreur, session QA révoquée. Les dix
conversations et leurs 44 messages sont identiques au MCP ; quatre anciennes copies
vides restent archivées. Aucun vrai accès n'a été changé pour les essais.
Preuves : qualification/full-profile-isolation et
qualification/ui/full-profile-isolation. Auto-revue, pas de revue indépendante ;
émulation Chromium, pas de validation sur téléphone physique.
