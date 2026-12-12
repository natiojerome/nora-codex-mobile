# Changement de modèle et historique portable

Incident Snake 3D : passage ChatGPT gpt-6.1-sol vers OpenRouter
meta/muse-ember-1.1:free. Première tentative refusée HTTP429, reprise refusée
HTTP400 invalid_reasoning_replay. Les fichiers et réponses enregistrées existent.

Un changement de fournisseur OU modèle repart dans un fil natif neuf et restaure
les échanges visibles autorisés du même compte/conversation. Aucun fork/résumé
opaque, raisonnement chiffré ou autre état privé de fournisseur n'est transféré.
Même modèle/fournisseur : conserver la reprise native et ses contrôles ordinaires.
Sans source d'historique portable, refuser explicitement au lieu de perdre le
contexte ou transporter un état incompatible. Un rejet explicite de raisonnement
marque le checkpoint recoveryPending pour la prochaine reprise autorisée ; aucune
relance automatique ni répétition d'effet externe dans ce correctif.

Classifier les erreurs structurées camelCase/snake_case et le code fournisseur
invalid_reasoning_replay sans recopier de réponse brute dans le journal applicatif.
Message lisible pour limite de débit, authentification, contexte et historique
incompatible. Le modèle sélectionné, le budget, les outils, la politique et les
permissions restent inchangés. Aucun fallback payant.

Réception : tests natifs simulés fournisseur/modèle changé, modèle conservé,
refus sans historique, refus chiffré puis reprise propre, erreurs429 dans les deux
formats, affichage UI et régression reprise. Contrôles TS/format/build/unités,
publication réversible, backups et vérification HTTPS. Aucun LLM réel sans opt-in.
