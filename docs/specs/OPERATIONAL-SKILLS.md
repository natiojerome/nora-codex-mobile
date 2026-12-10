# Skills opérationnels — précision et découpage

État : dix skills, chacun associé à un spécialiste ; la facturation n’a qu’une
procédure générale. Les corps sélectionnés sont assemblés dans les instructions,
sans chargement conditionnel de références. L’interface affiche désormais le texte.

Périmètre : détailler les dix procédures existantes ; ajouter quatre workflows
facturation (devis, facture, avoir complet, échéancier). Garder ops-comptabilite
comme cadre d’entrée compatible avec les anciennes sélections, et associer les
quatre nouveaux workflows à Alma par défaut. Dix agents, quatorze skills.

Contrats : Agent Skills Markdown existant, générateur et API inchangés. Conserver
les noms existants, identifiants, permissions et surcharges du compte. Aucun skill
ne crée une capacité ni ne donne un accord d’émission, d’envoi ou de dépense.
Méthodes en français, champs et outils dans leur orthographe native. Pas de
traduction intégrale sans besoin ou mesure sur le modèle cible.

Contenu : déclenchement distinct, données d’entrée, ordre des actions, contrôles,
issues inconnues et résultat attendu. Exemples uniquement s’ils tranchent une
ambiguïté. Référence aux contrats Billing/Mail/fournisseurs réellement présents,
avec découverte du toolId effectif. Pas de nouveaux schémas copiés dans les skills.
Billing calcule/numérote ; il ne collecte pas de paiement et n’envoie pas d’e-mail.
Avoir partiel et récurrence hors contrat ne sont pas simulés.

Réception : quatorze SKILL.md valides, catalogue reproductible, cinq skills par
défaut pour Alma ; anciennes sélections préservées, contenu complet dans l’app,
contrôles de type/format/build/tests. Comparaison aux schémas et guides locaux,
pas de document émis, message envoyé ni appel LLM payant pour cette qualification.
Plan : écrire les méthodes sur les contrats lus, régénérer, qualifier l’assemblage
et l’affichage, auto-revue puis publier API/worker sans toucher aux données.

Diagnostic complémentaire : le catalogue effectif Billing était périmé. Lecture
directe tools/list, puis rafraîchissement dans l’app et réconciliation des accès
déjà autorisés vers les contrats actuels ; sauvegarde préalable, credentials et
portées inchangés, autres connexions préservées. Aucun nouveau domaine d’action.
