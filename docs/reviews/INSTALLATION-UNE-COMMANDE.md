# Bootstrap Ubuntu et IP — auto-revue du 4 décembre

La commande d’installation télécharge une entrée publique générique, puis un
helper dont le SHA256 est intégré au bundle. L’archive GitHub est résolue en
révision exacte, bornée et vérifiée contre chemins/liens. Les attributs Git export-ignore
écartent les preuves et livrables graphiques historiques de l’archive, tout en
conservant le renderer utilisé par le build ; contrat contrôlé par git archive. Le dépôt demeure privé :
clé masquée ou fichier privé, header non transmis au codeload, environnement enfant
limité. Un téléchargement tronqué ne doit pas exécuter un début de bootstrap.

Construction sous nora-build, scripts de contrôle root-owned, fichiers d’état
privés et root-owned, mutex dédiés, secrets conservés lors d’une reprise. Une
installation historique ou un volume sans credentials ne sont pas adoptés.
L’installateur crée API/worker/web/broker moteur-voix/horloge ; aucune définition de
tâche ou connexion de compte n’est créée. Le source et les artefacts compilés
restent distincts des données. Le Node incompatible n’est pas écrasé ; le Codex épinglé est privé à Nora, sans
remplacer un Codex global existant. Les formats de jetons GitHub opaques, y
compris JWT, sont traités comme valeurs opaques d’en-tête HTTP ; les contrôles et espaces
et caractères d’injection restent refusés.

Le support Ubuntu est contrôlé par version minimale et architecture, puis par
fonction noyau réelle pour userns. Aucun sysctl n’est changé ; le grant AppArmor
vise le seul binaire épinglé lorsque nécessaire. La qualification native
lecture/écriture/réseau/cache/config est réutilisée sans appel de génération ;
sa sortie a été rendue portable, hors chemin /projects propre au développeur.
La matrice a révélé le re-exec incompatible avec Bubblewrap0.6 d’Ubuntu22 ;
l’erreur a été reproduite avec ce paquet sur le serveur de dev. Le helper
embarqué épinglé passe les mêmes contrôles et reste dans le PATH privé de Nora.
Aucun binaire système ni contrôle de permission n’est supprimé. L’inventaire UFW
inclut les ports des sockets SSH, même sans SSH_CONNECTION après sudo.

Adresses HTTPS canoniques fermées, issuers publics explicites pour IP et aucun
fallback HTTP. Caddy>=2.11, profil shortlived et default_sni pour clients IP/NAT.
Les options globales étrangères ne sont pas écrasées. L’adresse de remplacement
est sauvegardée, prévalidée puis confirmée par HTTPS et nonce de l’installation.
Le journal permet de restaurer un changement interrompu ; toutes ses sauvegardes
sont validées avant écriture. Les cookies et Push ne sont pas annoncés comme
transférables entre origines.

Le certificat IP public a effectivement été émis/vérifié sur le serveur de dev
avec un endpoint temporaire, retiré et ancienne configuration restaurée. Cela ne
remplace pas les essais de l’application complète sur VM : le workflow dédié
utilise des Ubuntu GitHub prééquipés et TLS interne explicitement approuvé, sans
compte MCP/LLM. Les résultats doivent être lus dans les preuves, pas déduits de
la présence du workflow. Pas de nouveau serveur Hetzner ni déplacement de données.

Le chemin immuable est contrôlé avec ses ancêtres : /opt modifiable est refusé.
Les VM GitHub, volontairement permissives à cet endroit, sont préparées avec
des droits normaux avant l’essai. Node est retiré du PATH système de ces seules
VM pour qualifier son téléchargement officiel, sans modifier le serveur de dev.
La matrice1788e09 passe réellement sur les quatre cibles ; limites et second
essai Docker neuf sont explicités dans les preuves. Ce second essai Ubuntu22
a lui aussi réussi avec les services et la base réels.

Auto-revue uniquement. Résultats finaux et limites dans docs/QUALIFICATION.md et
output/qualification/bootstrap.
