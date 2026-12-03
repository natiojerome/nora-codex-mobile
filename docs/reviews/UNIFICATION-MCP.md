# Unification MCP — auto-revue du 3 décembre 2026

Auto-revue des contrats et du diff, sans revue indépendante.

## Changements relus
Le registre référence les quatre credentials du compte via une source gérée, sans copie de token. Identifiants stables, migration idempotente et import limité aux lectures historiquement autorisées. Les ajouts conservent leurs entrées et permissions. Une entrée gérée ne peut pas être supprimée ou détourner son URL/authentification via l’API générale ; le compte garde renouvellement/déconnexion.

Une seule session SDK et un seul contrôle réseau pour les services et ajouts. Tous les appels modèle passent par le courtier et le journal ; les appels applicatifs utilisent aussi le courtier côté worker et le même gestionnaire, sous une liste fermée de méthodes. Retirer un outil au modèle ne retire pas l’accès de l’application ; suspendre la connexion bloque les deux. Les identifiants/versions/idempotences des écritures applicatives restent ceux des workflows existants.

Les adaptateurs typés sont regroupés sous modules/mcp-connections/data pour respecter les frontières de modules. L’ancien transport parallèle n’est plus utilisé. Les quatre wrappers modèle directs ont disparu de la composition et du catalogue de production ; ils restent dans les factories de compatibilité. Les automatisations reçoivent uniquement leurs quatre lectures historiques explicitement sélectionnées, les sous-agents aucune.

## Constats et corrections
- Les lectures parallèles initiales (catalogue, policy, état) partageaient des découvertes concurrentes avec révisions périmées : découverte gérée coalescée par connexion.
- Relecture des droits, de la version et du credential au moment d’envoyer tools/call, après l’initialisation SDK : retrait ou rotation en vol refusés sans exécuter l’outil.
- La réponse réseau perdue d’une mutation demeure inconnue et n’est jamais rejouée automatiquement. Les erreurs métier DATA_* (conflit, lease, archivage…) sont conservées ; une perte de courtier ne devient inconnue que pour une écriture.
- Les limites historiques des réponses applicatives4Mio sont préservées, avec résultat modèle90ko et réseau général2Mio. Contrôle avant parsing, y compris si un transport de test est injecté. Tests de taille et de réseau privé maintenus ; les fixtures HTTP locales injectent explicitement leur transport.
- Le retrait des grants n’est pas écrasé par l’ancien fichier de policy après redémarrage ou reconnexion. La rotation/déconnexion invalide les empreintes et grants ; aucune restauration implicite de l’ancien opt-in.
- Les nouveaux endpoints applicatifs internes refusent les cookies, origines, secrets opérateur erronés et méthodes inconnues. Aucun proxy arbitraire d’outils n’est ajouté au navigateur.
- Les cartes des services ouvrent le même overlay, sans champ de clé éditable ou bouton de suppression trompeur ; inventaire sans doublon. Renouvellement, déconnexion/reconnexion et bascule de profil vérifiés en navigateur.
- Le worker natif n’avait pas NORA_API_TOKEN_FILE et son défaut pointait vers un fichier relatif absent. Le secret du courtier utilise désormais NORA_WEB_TOKEN_FILE, commun avec la passerelle, explicite dans l’installation et la mise à niveau. La qualification lit l’environnement du worker réellement démarré pour vérifier ce raccordement, sans imprimer de valeur secrète.
- Un rollback ancien pourrait reprendre les anciens opt-ins : garde de compatibilité du registre ajoutée et testée. Archive privée requise avant la migration live.

## Validation et limites
Unités/protocole réel synthétique : migration et absence de nouveaux droits, redémarrage, cas simultanés, profils distincts, portée/mode, suspension, credential remplacé en vol, droits retirés avant envoi, appel applicatif sans grant modèle, conflit et issue inconnue. UI320/390/768/1440, recherche et overlay partagés, aucune génération LLM.

Les clés du compte restent obtenues par le parcours d’identité existant ; cela ne constitue pas un second moteur d’exécution. Connexions locales stdio, réseaux privés et clients OAuth confidentiels restent exclus. L’accès applicatif n’est pas une autorisation du modèle. Les contenus et annotations distants restent non fiables.

Résultats et publication : docs/QUALIFICATION.md et output/playwright/unified-mcp.
