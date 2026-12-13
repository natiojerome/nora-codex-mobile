# Moteurs Codex : versions et entretien sans interruption

Demande du 13 décembre : exposer GPT-6.3 Astra dans les deux Nora et vérifier
régulièrement les mises à jour sans couper les travaux. Ne changer aucun modèle
choisi ni identifiant de conversation. Aucun appel génératif de qualification.

Plan : versions npm stables installées côte à côte, qualification sans credentials
utilisateur et sous les politiques natives, puis activation via lien atomique.
Ancienne version conservée. Les modèles choisis restent inchangés. Le runtime système original reste intact.

Le contrôle des versions est effectué une fois par jour (intervalle de 24 heures) ; un timer technique
réexamine chaque minute une activation différée. Il ne consomme aucun modèle.
Le téléchargement et les essais précèdent la prise de la garde. Un profil AppArmor par binaire géré reprend exactement le corps du profil
existant ; aucune exception globale ou dans un workspace. Le candidat doit
répondre au protocole et reprendre un fil synthétique de la version courante,
sans tour de génération. Nora mobile requiert aussi la qualification du sandbox
livré, sans relâcher AppArmor/seccomp ni les droits de fichiers/réseau.

Bascule : verrou PostgreSQL tenu jusqu’à validation/rollback. Nora classique prend
SHARE NOWAIT sur nora_runs, qui exclut INSERT/UPDATE des prises de travail ; si
running/cancelling existe, report immédiat. Seul app-server redémarre ; worker/API
restent actifs et se reconnectent. Nora mobile tient nora-runtime-queue-v1 (garde
commune avec la voix), vérifie zéro mission running et redémarre seulement le broker setup.
La boucle de prise du worker est gelée brièvement (SIGSTOP) seulement une fois
la garde acquise et zéro travail actif confirmé, puis libérée par SIGCONT. Le
worker ne redémarre pas. ExecStopPost réconcilie une bascule interrompue sous
garde avant libération ; il garantit aussi SIGCONT après échec du contrôleur.
Les tâches en attente restent en base. Aucun délai ne force une interruption.

Une erreur après bascule restaure le lien et redémarre sous la même garde. Un
candidat rejeté n’est pas réactivé en boucle. Configuration, journal d’état et
fichiers d’authentification restent privés ; journaux publics sans secrets.
Installation/admission sérialisées par flock ; modes/versions/chemins validés.
Conserver actif, précédent et versions encore utilisées par un processus.

Réception : report occupé sans restart, exclusion des départs concurrents, garde
jusqu’à rollback/santé, reprise après échec, contrat natif sans génération,
politiques sandbox, états et timer réellement raccordés. Disponibilité effective
vérifiée dans les catalogues des deux comptes, ou report explicite si occupé.
