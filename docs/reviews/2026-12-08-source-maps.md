# Source maps frontend — auto-revue

Revue personnelle, aucune revue indépendante revendiquée.
Contrat : docs/specs/FRONTEND-SOURCE-MAPS.md.

Cause vérifiée : sourceMap=true hérité du socle, tandis que deploy-web.py exclut
*.map. Les JS publiés demandaient donc des fichiers absents. Correction limitée
à sourceMap=false dans le workspace web ; le socle backend conserve ses maps.
Le nettoyage existant du build retire les anciens fichiers avant compilation.

Contrôles sur nora-dev : types/frontières, format, build,116backend réussis et
1suite optionnelle ignorée ;4gardes produit réussies. Inspection de68JS compilés,
0référence sourceMappingURL et0map frontend ; maps backend présentes.
Pas de parcours ni de géométrie modifiés, pas de test UI ajouté pour ce réglage.

Publication statique atomique avec ancienne release conservée. Contrôle final
HTTPS/CDP réussi :66modules chargés, aucune sourceMapURL ; les deux JS signalés
correspondent au build. Preuve : output/playwright/source-maps/live.json. Ce changement retire
les références de débogage TypeScript du frontend ; il ne prétend pas publier les
sources TypeScript dans DevTools. Les JS restent débogables. Un onglet déjà ouvert
peut conserver l’ancienne version jusqu’à son rechargement.

Aucun défaut bloquant trouvé dans ce périmètre ; aucun contrat API, accès compte,
installateur, stockage ou service runtime modifié.
