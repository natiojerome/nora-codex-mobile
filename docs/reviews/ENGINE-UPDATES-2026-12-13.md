# Auto-revue — entretien des moteurs — 13 décembre 2026

Périmètre : mécanisme partagé aux Nora classique et mobile, versions côte à côte,
garde d'admission existante, rollback et timer natif sans génération planifiée.
Pas de revue indépendante revendiquée. Diff relu : scripts, tests, unités,
commandes et documentation ; pas de changement des modèles des conversations.

Constats corrigés avant livraison : fil vide non persisté (sonde par injection
synthétique sans turn/start) ; permission expérimentale explicitement négociée ;
chemin natif géré absent d'AppArmor (profil spécifique, corps identique au profil
qualifié) ; lecture classique authentifiée par cookie signé ; portée incorrecte
base/digest révélée par exécution du service (test adaptateur et contrôle JS
ajoutés). Aucun échec initial n'a atteint une activation ni arrêté un travail.

La garde reste détenue jusqu'à santé/rollback. Une perte de garde interdit un
second restart ; état incertain réconcilié au prochain créneau libre. Le worker
est repris par finally et ExecStopPost. La qualification et le téléchargement
précèdent la garde. Le candidat rejeté reste bloqué. Configuration et état privés,
contenus npm durcis, pas de scripts npm exécutés, source runtime détenue par root.

Qualification : contrôles TypeScript/frontières, format, build, tests ordinaires,
PostgreSQL temporaire dédié ; preuves et résultats dans docs/QUALIFICATION.md.
Reprise synthétique 0.167→0.177.4 et inverse ; sandbox natif mobile14contrôles et
sondes classiques lecture/écriture restrictive réussis, zéro appel modèle.
Nora mobile activée en0.177.4, catalogue réel neuf modèles dont6.3 Astra.
Nora classique : report constaté avec travail actif ; timer réellement actif,
pas de bascule forcée pour conclure ce chantier. Version originale conservée.

Limites : pas de certification de tous les modèles ni de reprise de tous les
historiques possibles ; refus sûr des évolutions incompatibles ; pas de test
d'arrêt électrique réel pendant la bascule. Ces unités sont déployées sur les
deux hôtes existants, pas une nouvelle qualification du bootstrap Ubuntu.

Ajustement demandé ensuite : intervalle de recherche porté de6à24heures sur les
deux installations. Le réexamen d'une activation différée garde sa cadence et
ses gardes ; aucun moteur ni worker n'est redémarré pour ce changement.
