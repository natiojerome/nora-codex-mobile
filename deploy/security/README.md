# Profils d'exécution Codex

Le profil seccomp reprend le profil par défaut Moby, commit `a0fa70805f742f7da15b367770d802ea2a86c68b`,
[source](https://raw.githubusercontent.com/moby/profiles/a0fa70805f742f7da15b367770d802ea2a86c68b/seccomp/default.json). Il autorise en plus les appels nécessaires aux namespaces
de bubblewrap : mount, pivot_root, setns, umount2, unshare. Les capacités Linux externes de montage
(SYS_ADMIN) et de réseau (NET_ADMIN) ne sont pas accordées au conteneur.
Le clone avec CLONE_NEWUSER est également autorisé ; les autres clones restent
soumis aux règles du profil amont.
Le worker reste non privilégié au sens Docker ; son moteur tourne sous UID1000.

Le profil AppArmor est propre à cette application. Il permet la création des
namespaces et montages internes, tout en conservant les protections des zones
système sensibles. L'installateur charge uniquement ce profil, sans désactiver
AppArmor ou la restriction des user namespaces pour les autres applications.

Installer bubblewrap dans l'image permet d'utiliser l'exécutable système.
Le sandbox natif de Codex reste activé : aucune bascule silencieuse en full access.

Licence amont conservée dans [MOBY-LICENSE](MOBY-LICENSE).
