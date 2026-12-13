# Nora sur Ubuntu vierge · 13 décembre 2026

**Installation réussie en 3 min 09 s**, du lancement de la commande au retour du terminal. Ce temps exclut la création du serveur et les connexions personnelles. Le serveur d’essai a été supprimé.

## Installer

Sur une machine Ubuntu dédiée disposant de curl et de sudo, avec IP publique et ports TCP 80 et 443 joignables, lancer la ligne suivante.

```bash
curl -fsSL https://raw.githubusercontent.com/natiojerome/nora-codex-mobile/main/install.sh | sudo bash
```

Le téléchargement suit la branche main. Le test a utilisé la [révision 9952050](https://github.com/natiojerome/nora-codex-mobile/commit/9952050be0f755a110e5d16d4f531d2953eb3f8c). Utiliser une machine vierge. L’installateur refuse une configuration Caddy préexistante. Une variante pour les images sans curl figure dans le [guide](../../deploy/ubuntu/README.md).

### Premier accès

Après le succès, lis ton lien en privé avec `sudo cat /etc/nora/owner-link-prive`. Ouvre-le dans ton navigateur dans les 30 minutes. Ne le partage pas. `sudo nora-server access` permet d’en générer un autre. Connecte ton compte principal puis ton fournisseur de modèle. Ce premier compte devient l’opérateur des MCP locaux. Changer de profil ne transfère pas les droits.

## Résultats de l’essai sur Hetzner

Le serveur CX23 de Falkenstein avait 2 vCPU et 4 Go de mémoire. Ubuntu 24.04.5 LTS x86_64 était vierge, sans Nora ni configuration Caddy. Accès Hetzner par Natio Connect V4 autorisé pour cet essai uniquement. Le service de comptes Nora reste sur mcps.natio.re.

| Contrôle | Résultat observé |
|---|---|
| Source et compilation | Révision servie identique au code téléchargé, 44 routes compilées, version web `5252f95a4f4530010049` |
| Environnement | Node 24.22.3, Codex CLI 0.177.4, Caddy 2.11.9, PostgreSQL sain dans Docker |
| HTTPS sans domaine | Certificat IP public Let’s Encrypt reconnu depuis l’extérieur, validité d’environ 160 heures |
| Premier accès | Lien privé 0600, cookie Secure, HttpOnly et SameSite Strict. Réutilisation refusée avec 401, origine étrangère refusée avec 403, déconnexion vérifiée |
| Cache et diagnostic | JavaScript versionné en cache public immuable, session en no-store, diagnostic sans session refusé avec 401 |
| Réseau | UFW actif, SSH et HTTP(S) conservés. Socket Caddy dans un répertoire 0700, aucun écouteur TCP sur 2019 |
| Moteur | 14 contrôles de sandbox réussis, aucune génération réelle. La commande de version fonctionne sous le compte moteur avec son environnement privé |
| Administration | Avant association, aucun fichier client. Après injection d’une identité synthétique dans l’état du portail, attribution automatique au premier UUID puis stabilité en cas de changement. Client 0640 et socket 0660 |
| Outils | Appels MCP de lecture réussis pour Caddy, UFW et tâches. 15 outils pour l’opérateur, 9 en lecture seule et 0 pour un profil étranger |
| Maintenance | Première interrogation du registre réussie, moteur à jour. Relancer le service avant et après redémarrage a conservé l’horodatage de recherche. Le délai de 24 h et les reports sont couverts par tests automatisés |
| Relance et démarrage | Deuxième exécution de la commande sans régénérer 7 fichiers d’état et d’accès. Identifiant de démarrage changé, PostgreSQL sain, services actifs, HTTPS et les trois lectures MCP contrôlés de nouveau |

Au premier contrôle après le retour de SSH, le démarrage de l’API était encore en cours. Les contrôles suivants ont réussi sans intervention. Le profil temporaire a été retiré avant redémarrage. Le client opérateur déjà lié est resté inchangé.

## Contrôles de livraison et limites

Auto-revue du diff et des unités. Contrôles des types et des frontières, formatage, compilation et 229 tests ordinaires réussis. Deux tests SQL optionnels ignorés dans cette suite. Les 22 tests de l’installateur passent avec les permissions nécessaires aux fixtures. Le test sur hôte neuf couvre les migrations réelles de la base vide.

L’essai ne comporte ni connexion réelle au portail, ni import de compte, ni appel payant de modèle. La vérification MCP a utilisé le client installé sous le compte de la passerelle, sans écriture sur Caddy ou UFW. Aucun changement de version n’était disponible. Le renouvellement futur du certificat, une attente de 24 h et les autres versions d’Ubuntu ou architectures ne sont pas couverts par cette exécution.

Le 13 décembre à 16 h 32 min 08 s UTC, Hetzner a confirmé la suppression. L’inventaire actualisé à 16 h 32 min 14 s UTC ne retrouve le serveur ni par nom, ni par identifiant, ni par IP. Aucun hôte permanent n’a reçu l’installateur. Les données de connexion et l’IP du serveur supprimé sont exclues de ce rapport.
