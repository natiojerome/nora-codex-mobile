# Auto-revue — saisie privée

10 décembre 2026. Revue du diff effectuée par l'implémentation, pas indépendante.

Contrats/domaines/adaptateurs séparés. Les métadonnées locales version1 ne
contiennent aucune valeur métier ; seul le credential d'installation du pont
est privé sur le serveur. Les scopes ne sont pas des coffres distincts. La clé
bearer est résolue pour une cible existante immuable et sa portée ; ni shell
ni destination HTTP arbitraire. Les permissions MCP restent séparées.

Constats corrigés avant publication : références durables ayant le même UUID
que le formulaire incorrectement expirées après restart ; transitions entre
dialogs qui pouvaient préserver les valeurs DOM ; nom de paramètre camelCase
incompatible avec le routeur ; callbacks liés au bon profil ; reprises de
création/réponse perdue et d'enrôlement limitées au même label d'installation ;
suppression interrompue visible et terminable après réauth. Les tests exercent
ces comportements, les accès croisés et la non-persistance du bearer.

MCP Vault : entrées privées protégées par RLS restrictive, y compris si l'ancien
binaire est réactivé. Les outils MCP publics ne peuvent pas lire ces valeurs,
même sous la clé de pont. OpenBao/TLS existants, pas de cryptographie inventée.
La clé serveur est de confiance ; root ou une destination compromise restent
hors de cette protection. La redaction des reflets simples ne prouve pas une
absence de fuite sous toutes transformations malveillantes possibles.

Preuves : output/qualification/private-values et captures synthétiques
output/playwright/private-values ; HTTPS réel output/playwright/private-values-live.
Les essais positifs de mot de passe utilisent le portail synthétique, jamais le
mot de passe réel du propriétaire. La récupération dans une installation sans
métadonnées locales et avec une nouvelle clé du même compte est vérifiée ; une
nouvelle restauration complète d'un backup OpenBao/OS n'est pas revendiquée.

Limites livrées : adaptation automatique aux bearer MCP seulement ; notes et
saisie humaine pour les autres usages. Pas de reprise automatique d'un tour
modèle après la soumission. Le presse-papiers relève ensuite de l'appareil.
Les anciennes valeurs ordinaires du coffre gardent leurs permissions historiques.
