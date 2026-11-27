# Installation native Ubuntu — en cours

La cible est décrite dans [l’architecture serveur](../../docs/ARCHITECTURE-SERVEUR.md).
Le nouvel installateur complet n’est pas encore livré. Le script historique
`scripts/install-ubuntu.sh` installe le socle tout-Compose, pas la nouvelle cible.

Première commande disponible :

```bash
bash deploy/ubuntu/doctor.sh
```

Ce diagnostic lit les versions et disponibilités. Il ne prouve pas la santé des
services, ne vérifie pas les connexions ou la compatibilité complète des versions,
n’installe rien, ne modifie aucune règle et ne démarre aucun service.

Le futur installateur gérera Docker/Compose, Node.js, Codex, Caddy, UFW et les
prérequis natifs, puis comptes, répertoires, migrations et unités systemd. Il devra
préserver services, configuration, propriétaires des projets et port SSH réel.
L’émission d’un certificat public nécessitera un domaine et un DNS appropriés.
