# Conversation : résultats, plan et équipe

## État et demande

Le lien d'équipe est actuellement entre les bulles. La réponse courante alterne
texte brut et statut générique ; le plan durable de délégation décrit des
missions techniques mais pas les résultats attendus par l'utilisateur. Référence
lue : /projects/nora, ChatView/ResponseActivity, activité compacte dans la réponse.

## Parcours retenu

Même palette Onde, police existante et alignement à gauche. Une seule bulle Nora :
entête ; progression discrète quand elle travaille ; plan des résultats ; réponse ;
accès équipe (icône et compteur). Chaque agent tient sur une ligne avec portrait,
nom, rôle, état et tâche courte ; clic : objectif et contribution complète.
Les commandes, journaux et preuves restent dans le détail, pas dans le résumé.

Un travail de plusieurs étapes commence par nora_plan : objectif et 2–8 tâches
(maximum), critère concret par tâche. Enregistrement versionné avant délégation.
Les questions simples n'exigent pas de plan. Le plan est par demande du projet,
pas un remplacement du registre des objectifs projet. Une reprise retrouve le
plan de cette demande ; pas de reconstitution inventée pour les anciens fils.
Nora actualise le même plan ; une tâche terminée porte un résultat explicite.
Une mission d'agent réussie ne coche pas automatiquement une tâche utilisateur.

## Contrat et états

Plan v1 dans le journal durable de la mission (work.planUpdated), sans nouveau
stockage ou migration. expectedRevision, objectif, IDs stables, titre, attendu,
état (pending/doing/done/blocked), résultat. Première version : tâches pending.
Contrôle de bail, annulation et identité coordinatrice ; verrou mission, CAS et
retour idempotent sur contenu identique. Objectif/critères figés après création ;
une demande modifiée devient une nouvelle demande. Aucun secret dans le plan.
Le contexte autorisé de mission inclut le plan ; aucun nouveau droit externe.

Affichage : préparation, agent en cours et sa tâche, agent terminé, Nora rassemble
les résultats, réponse finale. Absence d'information : rester explicite, aucun
nom/action inventé. Réseau indisponible : dernier état conservé marqué indisponible.
Anciennes demandes sans plan : accès aux contributions, aucune checklist fictive.
Interruption/réconciliation conservent leurs contrôles et les accès aux journaux.

## Réception

Plan conservé après rechargement et reprise, CAS/concurrence et bail testés sur
PostgreSQL temporaire dédié. Pas de passage done sans résultat, ni mutation des
critères. Cache UI isolé par compte/fil, réponses tardives rejetées ; détails et
focus stables pendant actualisation. Équipe uniquement dans la bulle, une ligne
par mission d'agent cliquable, rôle/état lisibles à320/390/768/1440px, textes longs,
états courants et terminés. Contrôles TS/format/build/tests puis auto-revue.

## Ajustements issus de la qualification

Intitulé délégué borné à200 caractères dans le contrat d'outil ; les anciens
objectifs longs gardent leur détail, mais seule la première phrase apparaît dans
la progression, limitée à deux lignes. Feuille CSS dédiée incluse au build et
chargée explicitement. Les plans sont également lisibles dans le détail global
de l'équipe ; aucune checklist historique reconstruite. Essai réel terminé avec
reprise par Nora d'une contribution interrompue, sans maquiller l'état de l'agent.
