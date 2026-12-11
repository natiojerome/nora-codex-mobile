# Pas de coupure globale implicite après cinq minutes

Demande du 11 décembre 2026 : Jérôme rejette la coupure de cinq minutes découverte
pendant la création du Snake 3D. Aujourd'hui Worker interrompt toute tentative,
même active, après NORA_MISSION_TIMEOUT_MS (défaut300000), puis demande une
réconciliation si des écritures étaient possibles.

Supprimer ce délai global par défaut : valeur0 = absence de minuteur de durée
totale. Une valeur positive explicitement configurée conserve sa signification,
notamment pour les qualifications bornées. Refuser négatifs/fractions/dépassement
de la plage des minuteurs Node. Aucun nouveau contrôle visible ni migration.

Conserver annulation utilisateur, arrêt de service, heartbeat, perte de bail,
concurrence, budget d'outils, limites de tentatives et timeouts de transport/RPC.
Ne pas relancer une action d'issue inconnue. Cela ne met pas en place un nouveau
budget monétaire ou un détecteur d'inactivité ; ces sujets restent distincts.
Les missions déjà interrompues ne sont ni déclarées réussies ni relancées par
ce changement de réglage. Préserver leurs fichiers et journaux.

Réception : horloge virtuelle au-delà de cinq minutes, travail encore actif et
résultat conservé ; minuteur explicite toujours efficace ; arrêt, annulation et
perte de bail toujours pris en charge sans écriture finale après perte du bail.
Types/format/build/tests ; publication worker sous verrou d'admission sans tuer
un travail actif, configuration effective0 vérifiée, ancienne release conservée.
