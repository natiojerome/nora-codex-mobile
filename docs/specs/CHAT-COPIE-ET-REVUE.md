# Copie ciblée du chat — 8 décembre 2026

État : code fenced et message complet copiables, mais aucun contrôle pour code en
ligne ou passage cité. Copie fenced avec newline finale du rendu Markdown ; refus
Clipboard remonté comme erreur générique. Consignes sans règle explicite pour les
commandes ou textes prêts à copier. Tableaux/formulaires déjà raccordés.

Plan : helper Clipboard commun sans exécution ; copie fenced exacte hors newline
ajoutée par le renderer, copie inline sans backticks, copie des citations avec
paragraphes et sans toolbar. Boutons clavier/tactiles avec retour Copié puis retour
à leur libellé. Copie des tableaux en colonnes tabulées (en-têtes inclus, retours
internes des cellules normalisés en espaces), y compris depuis le dialog. En cas de refus/absence Clipboard, dialog avec texte readonly et
sélection manuelle ; aucun faux succès. Aucun droit navigateur supplémentaire.

Utiliser les fenced Markdown standards bash/sh/etc pour commandes et text pour
messages/modèles prêts à copier. Ne pas deviner des commandes dans la prose ni
ajouter de bouton à chaque paragraphe. Aucun bouton Exécuter. Consignes worker
interactif complétées, aucune demande LLM pendant la qualification.

Réception : contenus exacts (multiligne/indentation/accents/entités), pas de copie
des boutons ni marqueurs Markdown, refus Clipboard, sélection manuelle, double
clic, focus, aucune mutation API ;320/390/768/1440, polling et HTML hostile. Types,
format/build/backend, suites chat/régression, auto-revue et smoke HTTPS isolé.

Revue des limites distinctes : fichiers locaux non servis sans explorateur,
images externes en liens pour CSP, génération de formulaire réelle non qualifiée,
demandes natives Codex bloquantes toujours séparées. Pas de nouvelle promesse sur
ces fonctions. Aucun contrat API/SQL ou sandbox modifié.
