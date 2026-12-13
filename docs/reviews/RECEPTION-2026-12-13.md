# Nouvelle Nora · Rapport de réception du 13 décembre 2026

[Revue de départ](REVUE-GLOBALE-2026-12-13.md) · [Critères](../specs/REVUE-13-DECEMBRE.md) · [Mesures](reception-2026-12-13/mesures.json)

## Bilan pour Jérôme

Les demandes à vérifier et les résultats sont accessibles depuis Aujourd’hui. Pour retrouver un échange, ouvre **Rechercher** sur l’accueil ou dans la liste des conversations. Les filtres combinent projet, période, contenu, nom de fichier cité, statut et archives. La corbeille reste séparée. Un résultat ouvre sa mission. Les imports ouvrent leur fil. Le retour conserve la recherche sur ce profil.

La fiche projet remonte la prochaine action et les blocages ouverts chargés. **Documents et liens cités** liste les références des réponses réussies. Le lien source indique le fil et la date de la réponse. Les fichiers locaux passent par l’aperçu existant. Leur présence, la date de modification et leur dernière version ne peuvent pas être déduites d’une citation. Les URL externes ouvrent leur source.

Dans le chat, une tâche bloquée propose de préparer un brouillon modifiable. Le choix du plan suit la mission active liée, puis la dernière modification d’un plan actif du même périmètre. Sur grand écran, le plan et les fichiers récents sont accessibles dans le panneau droit. Les contributions de l’équipe restent dans la réponse de Nora.

Les réglages du fil donnent accès aux outils, à la connexion et aux restrictions de projet connues. Dans Tâches, ouvre une routine pour voir ses trois prochaines échéances calculées côté serveur et poursuivre l’historique au-delà de 50 occurrences. La limite existante de 50 définitions comprend les archives. Système indique la place disponible, l’accès à l’API et à la base, le dernier contrôle et l’installation du moteur. Une date de restauration non renseignée apparaît comme telle.

## Fiabilité

| Cas de départ | Correction et contrôle |
|---|---|
| A refusé puis B bloqué | Attente par profil et conversation, libération après rejet certain, conservation du brouillon. Une réponse incertaine déclenche la lecture du reçu. Une mission acceptée sans fichier ne produit aucun nouveau POST de création. Un dépôt de fichiers peut nécessiter la finalisation avec la clé d’origine. |
| Alerte invisible en page 2 | Filtre serveur, fusion par identifiant, conservation du curseur. L’alerte 51 apparaît seule puis reste visible après deux actualisations automatiques. La lecture groupée conserve la borne initiale. |
| Journal désordonné | Identifiants d’activité séparés du cache des fils, tri date et identifiant, conservation du curseur profond. Six demandes restituées dans l’ordre après retour en ligne. |
| Pièces jointes indisponibles si le plan est invalide | Validation de la page des plans et maintien du dernier état exploitable. Les pièces, l’envoi et la lecture du chat restent disponibles. |
| Mise à jour en cas de panne du registre | Dernière tentative distincte du dernier succès. Délai de 24 h, avec un passage léger du minuteur pour traiter une activation différée. Le passage à vide a conservé la date du fichier d’état. |

Le journal d’administration garde ses reçus et indexe les opérations en attente. L’index est invalidé avant changement et reconstruit s’il est absent ou incohérent. Le service unique des pièces mémorise le quota en mémoire sous la file existante. Il invalide le compteur avant une mutation de taille et refait l’inventaire au démarrage ou après incident. Ces choix supposent un seul service propriétaire des écritures.

## Exploitation et limites

- Espace disponible passé d’environ 690 Mio à 3,4 Gio après nettoyage du cache APT et déduplication des anciens fichiers statiques identiques de même propriétaire et mêmes droits. Les dix versions récentes ont été exclues. Les anciennes versions partagent des fichiers par liens physiques et doivent rester immuables.
- Seuils de préparation du moteur de 1,6 Go avant téléchargement et 0,8 Go après. Test sur préfixe vide avec le masque 0077 et les restrictions de service. Codex 0.177.4 lancé avec le compte moteur, initialisation, permissions, outils dynamiques et reprise dans les deux sens contrôlés, sans génération. Ce test réinstalle la version en cours. La prochaine version fournisseur devra encore réussir les sondes natives et le contrôle du catalogue. Comparer le catalogue complet est conservateur et peut reporter une mise à jour si un modèle disparaît.
- Les composants et la version web précédente sont conservés pour retour arrière. Les réponses privées et l’entrée HTML restent exclues du cache. Les ressources publiques versionnées sont servies par version exacte. La mise à jour Caddy a préservé les autres routes actives et les règles de pare-feu n’ont pas été modifiées.
- Le serveur dédié d’infrastructure ne propose pas de connecteur Hetzner utilisable dans cette session. Aucun serveur n’a été acheté. Le prérequis Codex a été aligné à 0.177.4. L’automatisation complète du service local d’administration et de la maintenance dans l’installation neuve, puis leur recette sur hôte éphémère, restent à faire. Aucune installation destructive n’a été exécutée.
- La recherche porte sur les contenus visibles, sans index du contenu binaire des pièces. Les questions en attente sont déduites des formulaires du dernier résultat et les échecs de la dernière demande du fil. Une réponse ordinaire ultérieure peut donc masquer une question. Les tâches durablement bloquées et les actions à réconcilier disposent d’un signal distinct. Une lecture de notification ne clôt pas une action.
- L’inventaire indique les autorisations connues. Un outil annoncé ne garantit ni la prise en charge par chaque modèle ni la disponibilité future du fournisseur. Le diagnostic ne supervise pas en continu tous les services. Le lien de mémoire est affiché quand le contexte identifie un fil. L’usage d’une mémoire dans les générations passées ne peut pas être reconstitué si aucune provenance n’a été enregistrée.
- Les envois incertains survivent à un rechargement grâce au stockage de session. La fermeture définitive de l’onglet peut perdre la clé locale. Le reçu durable reste côté serveur. Les notifications, le microphone, le clavier natif et le lecteur d’écran doivent encore être vérifiés sur appareils physiques. Aucun envoi externe, génération de modèle ou achat n’a servi à la qualification.

## Mesures et contrôles

| Indicateur observé | Revue initiale | Dernier essai |
|---|---:|---:|
| Lectures sur le fil stable en 12 secondes | 30 | 6 |
| Scripts au premier affichage | 88 | 19 |
| JavaScript brut du démarrage | 931 046 octets | 544 283 octets |
| Zone de lecture en hauteur réduite | 172 px | 227 px |

À 320 × 500, la différence de 55 px vient en partie du repli des métriques. Les quatre largeurs testées ne présentent aucun débordement horizontal du document. La réponse simulée est apparue en 1,37 seconde après le changement de révision. Ce délai mesure le rafraîchissement du navigateur et exclut le temps de calcul du modèle.

[320 px](reception-2026-12-13/review-320.png) · [390 px](reception-2026-12-13/review-390.png) · [768 px](reception-2026-12-13/review-768.png) · [1 440 px](reception-2026-12-13/review-1440.png)

**Fils longs.** La sonde charge d’un coup 10, 100 puis 1 000 échanges synthétiques afin de mettre le rendu à l’épreuve. Au dernier palier, l’ouverture et deux images de rendu prennent 5 769 ms avant découpage et 1 744 ms après. Remplir le brouillon et attendre deux images prend 2 902 ms puis 504 ms. Les résultats fluctuent avec la charge. Le cas 100 est plus lent au second passage. La borne réduit la taille du document et conserve les données chargées en mémoire. Les contrôles de navigation couvrent les échanges 0, 500 et 999.

**Contexte.** Les fils natifs récents sans recherche ni import prennent un chemin SQL dédié. Le total est calculé une fois par restauration. Deux requêtes sur 10 000 échanges artificiels après mise à jour des statistiques PostgreSQL ont rendu la même deuxième page en 7,04 ms avec recomptage puis 0,14 ms sans recomptage. Juste après insertion en masse, avant mise à jour des statistiques, les deux lectures dépassaient 240 ms. Ce résultat ne garantit aucun temps de réponse en production. La recherche et les historiques mixtes conservent le chemin complet.

**Auto-revue.** Les contrôles de types, de frontières, de format et la compilation ont réussi. Les 14 scénarios de navigateur retenus ont tous réussi après correction et rejeu des scénarios concernés. Le premier passage a notamment révélé une duplication d’état entre modules du bundle, une perte du clic au changement de hauteur et des contrats de test obsolètes. Les essais suivants ont couvert le PDF avec Chromium complet, les formulaires, la reconnexion, les alertes, le filtre projet, les pages, les réglages, les outils et le suivi. Les deux parcours du suivi et de la reprise ont été rejoués après le dernier changement d’affichage. Les essais ne couvrent pas exhaustivement les 44 entrées du catalogue.

## Publication et preuves

Version web **5252f95a4f4530010049** sur [Nora](https://dev.natio.re). Les composants API, passerelle, moteur et administration ont été publiés avec le premier lot. La dernière bascule a porté sur le worker et les fichiers statiques. Les deux opérations ont contrôlé l’absence de mission en cours ou en file, sous verrou d’admission et de voix. Les tests de santé internes ont vérifié l’accès au diagnostic, le reçu inconnu, la révision, l’accueil, la recherche et la disponibilité des trois ressources de l’administration. Les routes de diagnostic et de reçu sans session ont renvoyé 401. Aucun contenu métier ni identifiant d’accès ne figure dans les mesures.

Sur l’entrée publique sans authentification dans Chromium, les 19 scripts ont transféré 549 983 octets au premier passage, puis 0 au second passage à version constante. Le coût inclut les en-têtes mesurés. Les réponses privées ne participent pas à cette mesure. Les URL versionnées de la publication précédente restent servies.

- Contrôles ordinaires npm — 229 réussites, 2 tests conditionnés à une base isolée et 0 échec.
- Qualification PostgreSQL dédiée — 39 réussites, puis 11 tests de maintenance avec la base dédiée, sans échec. Les suites se recouvrent, leurs nombres ne s’additionnent pas.
- Les sondes physiques, le serveur vierge et les intégrations fournisseurs en conditions réelles restent hors de cette réception. Les mesures de rendu ne représentent ni une économie de tokens ni un gain de vitesse intrinsèque du modèle.

[Rapport court au format PDF](reception-2026-12-13/rapport-nora.pdf)
