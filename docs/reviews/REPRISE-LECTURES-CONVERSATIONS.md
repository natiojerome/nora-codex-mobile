
# Auto-revue — reprise des lectures de conversation

Auteur du correctif ; pas une revue indépendante.

## Constats et corrections

La reproduction avant correctif charge six bulles par pagination puis en observe
deux après refresh : le remplacement par la page globale supprimait l'historique
chargé. Les pages sont fusionnées par identifiant, version puis date ; une page
ancienne ne remplace pas un résultat terminé. La tête et la pagination partagent
un lecteur sérialisé par fil. Un poll ne ramène pas un curseur déjà avancé en arrière.

Une coupure dépassant la taille d'une page crée un intervalle à rattraper : les
pages manquantes sont lues en série jusqu'à rejoindre les messages connus puis
le curseur historique est repris. Les reprises concurrentes partagent le lecteur.
Le rattrapage est suspendu hors du fil, page masquée ou hors ligne, et reprend à la
lecture suivante ; aucune limite arbitraire de messages ajoutée. Un curseur qui
n'avance pas devient une erreur récupérable plutôt qu'une boucle.

Les événements disposaient d'un état mutable partagé avant leur réponse. Le lecteur
par mission travaille maintenant sur une copie, ignore les séquences déjà lues et
ne publie qu'après validation du profil. La fin d'une mission pendant une lecture
ne prouve pas que cette page contient sa fin : une lecture commencée après l'état
terminal confirme les derniers événements. Une mission relancée reprend le curseur.
Le périmètre existant des trois missions récentes pour les métadonnées est conservé.

La génération de liaison API est vérifiée avant tout traitement de réponse et après
lecture du JSON, y compris les erreurs401. Une ancienne réponse A→B→A ne déconnecte
pas le nouveau profil. Expiration : caches/lecteurs, pièces jointes en mémoire et
positions sont invalidés ; une réponse tardive ne les réintroduit pas. Les retours
de détail sont invalidés par une modification du modèle du fil. Une expiration
invalide aussi la génération de navigation : le test retenu affichait encore une
erreur de détail après nettoyage (0/0/0/1/0), puis aucune après correction.

L'état courant du fil est choisi avant les premiers await de navigation : aucune
bulle A sous un titre B durant le chargement. Les champs sont défocalisés lors
d'un vrai changement de vue pour ne pas conserver visuellement le brouillon de
l'autre fil. Les pièces jointes préparées restent en mémoire par fil dans l'onglet.
Un acquittement d'envoi arrivé après départ consomme seulement le brouillon
confirmé de son fil ; il conserve une saisie différente et la fenêtre ouverte
entre-temps. Ce scénario n'envoie qu'un POST synthétique, sans LLM réel.
Le curseur de lecture est gardé par vue/profil, l'ancre visible est conservée à
l'ajout de messages précédents et le bas n'est suivi que s'il était déjà consulté.

La première régression globale a révélé que cette bascule anticipée empêchait de
reconnaître le changement de fil dans l'ancien test d'annulation de dictée. L'arrêt
intervient maintenant avant la bascule et avant tout await ; la dictée actuelle
reste disponible, sans nouveau mode vocal.

## Reprise et états visibles

La reprise online/visible est dans un module dédié, sans requête d'écriture.
Elle partage refresh par contexte de compte, garde messages/brouillon en cas
d'échec et relit les événements du fil courant. Une erreur de tête n'est plus
masquée par une lecture globale réussie. L'état dégradé et son bouton de reprise
sont dans l'en-tête fixe, vérifiés dans le viewport même en lisant plus bas. Erreurs/caches vides/chargement sont
distincts ; les erreurs d'événements récents sont visibles sans vider le chat.

Un échec de lecture de configuration garde le profil connu et ne transforme pas
une reconnexion en onboarding. Une réponse de configuration ne remplace pas un
profil plus récent déjà enregistré. Les tentatives d'envoi et leurs reçus restent
gérés par les mécanismes existants ; aucune mutation n'est rejouée par la reprise.

## Qualification et limites

Quatorze scénarios navigateur ciblés : pagination/poll, échec tête/reprise online,
lecteurs d'événements concurrents et séquences dupliquées, ancien modèle, état
mission ancien, masquage/retour, panne de configuration, navigation A→B→A avec
40 messages, brouillons/pièces jointes/lecture, vrai fetch interrompu, fin pendant
lecture,95 messages avec gap multipage, ancienne401 ABA et expiration avec lectures
retenues. Captures synthétiques sur320/390/768/1440, aucun appel modèle.

Les caches sont ceux de l'onglet, pas une base hors ligne persistante. La page doit
déjà avoir été chargée ; ce lot ne promet pas un démarrage sans réseau ni une
synchronisation exhaustive des suppressions effectuées depuis un autre appareil.
Les notifications OS/app fermée restent une qualification physique distincte.
Pas de modification de contrat serveur/SQL/permission ni de nouveau protocole.


## Résultat final

Types/558 frontières, format, build,96 backend (1 opt-in ignoré) et28 suites UI
passent, dont les14 scénarios ciblés. Dictée et géométrie Onde revérifiées après
correction de l'ordre de navigation. HTTPS authentifié sur quatre formats avec
conversation synthétique interceptée :69 assets conformes au build, pagination
conservée après poll, indisponibilité sans perte puis reprise online avec brouillon
intact.0 appel modèle,0 écriture métier,0 erreur JS ; QA révoquée. Déploiement
statique atomique sans redémarrage, release précédente conservée.
