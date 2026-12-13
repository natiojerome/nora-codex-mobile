# Installation native en une commande

## État et cible

L’entrée publique sait déjà télécharger une révision GitHub et lancer une installation Ubuntu. Il manque le service des trois MCP locaux, la maintenance quotidienne et le lien vers les fichiers web versionnés. Cible de réception initiale sur Ubuntu 24.04 x86 vierge avec IP publique et accès SSH. Aucun changement de compte, de connexion ou de données sur un hôte existant.

## Contrat et plan

1. Installer le moteur privé épinglé, le lien géré, la sonde de sandbox et les unités de maintenance existantes. Une recherche de version par 24 h, activation sous garde uniquement au repos.
2. Préparer UFW en préservant les accès SSH, isoler le contrôle de Caddy sur socket et installer le courtier des MCP locaux. Attendre la liaison au compte principal via le ticket privé. Figer son UUID une fois, sans copier ses identifiants. Refuser les répertoires étrangers et les configurations non identifiables.
3. Servir la version compilée sur HTTPS. Conserver le lien initial privé. Ne jamais connecter un modèle ou récupérer des données de l’installation de développement. Un nouvel appel doit conserver les clés et l’état.
4. Qualifier la commande publique et un redémarrage sur Hetzner temporaire. Vérifier certificat, session, moteurs, maintenance, isolement et lecture des trois ressources sur identité synthétique. Conserver les preuves sans accès, puis supprimer et vérifier l’absence du serveur, y compris si un essai échoue.

La perte de HTTPS ou de la sandbox empêche le succès. Une installation inachevée reprend sa révision. Une association absente attend le premier compte. Une association non conforme n’accorde aucun droit.
