# Vérification du socle

## Contrôles reproductibles

- `npm run check` : TypeScript strict et frontières de dépendances.
- `npm run format:check` : format commun des sources.
- `npm test` : politiques, workspaces et protocole NDJSON ; suite SQL ignorée
  explicitement si aucune URL de test n'est fournie.
- `npm run test:postgres` : vraie base PostgreSQL temporaire, rôle restreint,
  transactions concurrentes, idempotence, capacité globale, baux, writers périmés,
  reprises, réconciliation, annulation, persistance et HTTP authentifié.
- `docker build -t nora-harness:foundation .` puis
  `sudo apparmor_parser -r deploy/security/nora-harness-worker`, puis
  `node scripts/test-installation.mjs` : stack Compose isolée, migrations et healthchecks.

Les tests SQL utilisent un conteneur propre sous un nom aléatoire, un port
loopback aléatoire et du stockage tmpfs. Ils ne lisent pas de credentials de
production et retirent leur conteneur. nora-tests étant plein lors de ce lot,
les contrôles légers sont réalisés localement avec des ressources bornées ;
pas de test de charge ni de modification d'un service déjà installé.

## Modèle réel, distinct des tests ordinaires

`node scripts/test-postgres.mjs --live` utilise une clé OpenRouter explicitement
fournie par fichier privé via NORA_QUALIFICATION_KEY_FILE, ou en environnement
de processus. Le script refuse le test si le modèle choisi n'affiche pas un tarif
prompt/completion/request nul dans le catalogue du fournisseur au moment de l'essai.
La clé n'est pas écrite dans la configuration native ni dans un rapport.

Il soumet une mission à l'application HTTP, puis fait exécuter le worker et Codex
app-server sur un vrai fichier synthétique. Le code du fichier n'est pas dans le
prompt et une commande de lecture doit être observée. Une seconde instance du
moteur reprend le thread natif et restitue ce code depuis l'historique.

`node scripts/test-installation.mjs --live` vérifie le même type de lecture depuis
la stack Compose avec le moteur sous UID1000, vérifie le refus d’écriture et
d’accès réseau des commandes, la protection de l’environnement du superviseur
et la conservation du résultat après redémarrage API/worker. Sa clé temporaire est montée depuis
la RAM de l'hôte et retirée ensuite. Aucun appel modèle réel n'est lancé en CI.

Les preuves sont dans `qualification/foundation/`. La présence d'un rapport ne
dispense pas de vérifier son état passed, sa date et le résultat de la commande.
Ces scénarios ne qualifient ni micro mobile, ni notifications push, ni un second
harness réel, ni toutes les fonctions de Codex. Les événements/résultats de tests
sont synthétiques et ne représentent pas un travail utilisateur achevé.
