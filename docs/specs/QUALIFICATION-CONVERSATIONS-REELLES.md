# Qualification réelle après autorisation Conversations

> Le 30 novembre, la synchronisation automatique remplace l’activation par fil.
> Référence courante : SYNCHRONISATION-AUTOMATIQUE-CONVERSATIONS.md.
> Les validations historiques ci-dessous restent conservées.

Demande : « connexions faites, teste tout ». Contrôle réel des connexions et du
parcours de publication, puis non-régression backend/PostgreSQL/UI. Aucune
conversation utilisateur modifiée, aucune génération de modèle payant/abonné.

- Session QA opérateur courte, autorisation explicite synthetic-publication,
  distincte du runner HTTPS en lecture seule. Token seulement en mémoire/stdin,
  révoqué en finally. Écritures web bornées à un UUID QA et logout ; aucune route
  de soumission de mission autorisée.
- Fil local QA **vide**, créé/renommé via la passerelle HTTPS. Consentement dans
  le vrai overlay, publication par le worker déployé, stabilité du lien au reload,
  pause/reprise ; mise en pause avant la suite. Aucun faux travail LLM en production.
- Même fil distant QA : reçu create relu, messages synthétiques depuis une base
  PostgreSQL jetable et le publisher déployé. Simulation de réponses réseau perdues
  après commit réel, fermeture/réouverture du pool et relecture de l'outbox.
- Expiration réelle d'un bail distant configuré à 1s dans la fixture isolée
  uniquement ; nouveau bail sans renvoyer le message user. Bail normal à 120s
  inchangé dans le produit. Pagination figée et écritures d'un autre client QA
  détectées sans fusion ni écrasement. Comptage exact des messages et reçus.
- Archivage du seul fil distant QA, après vérification des identifiants/titre et
  du contenu exclusivement synthétique. Le MCP ne propose pas d'effacement physique
  de conversation : trace QA archivée conservée, jamais présentée comme supprimée.
- Suppression du fil local QA seulement si vide, titre/UUID connus, publication
  en pause et aucun bail actif. Conteneur/base temporaire détruits en finally.
  Les autres fils, missions, paramètres, profils et secrets restent intacts.

Preuves sans credentials ni contenu utilisateur. Les tests de navigateur avec
microphone simulé ne qualifient pas le micro physique du téléphone. La reprise
inter-harness encore non implémentée n'est pas annoncée comme testée.
