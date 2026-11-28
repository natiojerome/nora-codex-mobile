# Auto-revue — extension Onde

Périmètre : prototype statique sous /lab/onde, pas le produit connecté.

## Relecture

- Composeur : séparation textarea / actions, largeur disponible complète et hauteur bornée.
- Prompts : insertion additive, pas d’envoi automatique ; création locale dans un overlay.
- Header : un bloc unique et stable, titre compact avec sous-titre, métriques sur une ligne.
- Navigation : vues regroupées par usage, menu overlay à deux colonnes ; scroll possible sur petit viewport.
- Portraits : PNG alpha et supports CSS conservés, 12 personnages, Nora interlocutrice unique.
- État : brouillon conservé en passant par projets ; modèle du fil séparé du défaut.
- Sécurité du prototype : aucun secret collecté, aucun appel API, pas de fausse réponse LLM.
- Correction de revue : suppression du double libellé de recherche ; icône plus pour les FAB ;
  connexion e-mail/mot de passe alignée sur le produit existant au lieu d’inventer un lien magique.

## Limites connues

Les listes utilisent des données locales de composition. Les dialogues de détail des services
ne sont pas des éditeurs métier complets. Les contrôles externes non raccordés l’indiquent au clic.
Le projet choisi dans la liste et les fils de composition n’ont pas d’identifiants persistants.
Aucune validation esthétique présumée ; aucune revue indépendante ni essai physique.

## Preuves

Rapports browser.json, live.json et deployment.json dans qualification/ui/onde.
Checks, format, build et tests du dépôt réussis : 25 passés, 1 opt-in ignoré.
