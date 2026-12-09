# Auto-revue — réglages compacts

Périmètre : docs/specs/REGLAGES-COMPACTS.md. Auto-revue, aucune revue indépendante
revendiquée.

- Une vue à onglets, query validée et normalisée. Les changements de section
  remplacent l’entrée d’historique : pas d’escalier de pages au retour. Les anciens
  chemins sont remplacés par Général ou Système avec le contexte conservé.
- Général réutilise le store et le formulaire existants ; le brouillon est lié
  au compte, conservé entre sections et effacé après Save. L’action Déconnexion
  réutilise le même POST protégé, sans nouvelle manipulation de credential.
- Notifications factorise son rendu et réutilise son contrôleur en mode page ou
  dialog. Les préférences gardent version/CAS, réconciliation sans replay et
  permission explicite. Sortir pendant une opération invalide le contexte ; une
  permission tardive n’active pas l’appareil. Aucun appel de permission à l’ouverture.
- Système réutilise les actions de fournisseur, de modèle par défaut et de mode
  global. Les données réelles sont affichées, le diagnostic est repliable, le choix
  par défaut ne modifie pas une conversation existante. Réglages reste accessible
  sans moteur, notamment pour la déconnexion.
- Les sections de la page sont alignées sur une largeur lisible en desktop ;
  mobiles sans débordement avec email/nom/modèle longs. Tablist/panel nommés,
  focus clavier contrôlé et contrôles natifs de formulaire conservés.

Contrôles check/build/format et 128 tests passés (1 opt-in ignoré) ; suites
settings-tabs, notifications, Onde et unified-mcp passées, sans appel modèle.
Les tests finaux utilisent des artefacts backend stables. Captures relues :
Général et Notifications à 320, Système à 1440. Aucun défaut bloquant restant.
Preuves : output/playwright/settings-tabs.
