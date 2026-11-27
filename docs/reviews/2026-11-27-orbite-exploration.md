# Auto-revue — exploration Orbite

Prototype construit par l’agent qui effectue cette auto-revue ; pas de revue indépendante.

- Recherche de skill et lecture des sources primaires, plan/critique avant code.
  Nouvelle feuille de style isolée, aucune cascade ajoutée au produit existant.
- Menu à une colonne plutôt que deux listes tassées, trois niveaux typographiques,
  textes d’aide déplacés dans des détails à la demande, accent réservé à la voix/actions.
- Contrôles custom sur des bases HTML : inputs/textarea étiquetés, radio groups et
  switches à état ARIA ; déplacement clavier et focus modal vérifiés.
- Prototype signalé dans chaque vue ; aucune saisie de secrets, microphone ou API réel.
- Erreur du premier rendu sur le petit modèle : la réflexion débordait de quelques
  pixels sous le footer. Espacements corrigés et contrôle de géométrie ajouté.
- Huit parcours locaux testés, fils séparés et modèle par défaut distinct. Les images
  sont des captures du code cliquable, non une illustration qui invente les composants.
- Publication séparée sous /lab/orbite, contrôle byte pour byte du produit préservé.
  Aucun changement de données, moteur, MCP, firewall ou configuration reverse proxy.
- Limite : la validation esthétique reste à recueillir ; les essais émulent les
  dimensions du téléphone, ils ne constituent pas un test avec le téléphone de Jérôme.

Contrôles : check, format:check, build, 25 tests unitaires du dépôt réussis ;
qualification dédiée passée à 320×568 / 360×780 / 768×1024 / 1440×900.
Preuves : qualification/ui/orbite/browser.json et ensemble.png.

Qualification HTTPS finale réussie : contenu publié vérifié, prototype identifié,
zéro API, interactions locales et produit inchangé. Le board image est public ;
les iframes du board source restent un outil local, conformément à la CSP en place.
