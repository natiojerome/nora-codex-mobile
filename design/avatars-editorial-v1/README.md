# Avatars — proposition éditoriale v1
3 décembre 2026. **Proposition visuelle, non activée dans le produit.**

[Quatre Nora](nora-4.png) · [Équipe complète](equipe-12.png) · [Aperçu mobile](nora-mobile.png) · [Composition HTML](index.html) · [Prompts complets](prompts.json)

## Quatre portraits exclusifs à la coordinatrice
1. Originelle : visuel actuel de Nora, repris par région CSS du PNG existant sans modifier le fichier.
2. [Prisme](assets/nora-prisme.png) : androïde adulte, ivoire/jade, présence synthétique et légèrement mystique.
3. [Orbite](assets/nora-orbite.png) : intelligence non humanoïde, visage angulaire et arc asymétrique.
4. [Sillage](assets/nora-sillage.png) : présence plus vivante, teint bronze, cheveux sombres et détails synthétiques discrets.

Les trois nouveaux portraits sont propres à Nora et ne réutilisent pas Alma, Zoé ou Adam. Les noms ci-dessus sont ceux des apparences ; le nom de l’assistante reste libre. Le sélecteur en ligne reste celui du dernier lot tant que la proposition graphique n’est pas validée.

## Nouveau set complet
[Planche transparente des douze identités](assets/equipe-editoriale.png). Ordre conservé : Nora/Lin/Atlas/Iris, Milo/Oscar/Léa/Sacha, Alma/Jules/Zoé/Adam. Nora Prisme est réutilisée sur cette planche ; aucun cinquième choix Nora n’est créé.

Illustration cartoon adulte, silhouettes distinctes, matières mates et détails métalliques retenus, palette adaptée à Onde. Les couleurs ne constituent pas le principal facteur de différenciation. Sept spécialistes conservent leurs rôles existants. Les quatre identités disponibles ne reçoivent aucun métier par le dessin.

La planche des douze est une **proposition d’ensemble**, pas douze PNG unitaires déjà raccordés au runtime. Après validation, produire les portraits individuels sans noms intégrés, conserver le cadrage et qualifier leur lisibilité en 32/48 px dans les composants réels.

## Production et vérification
Images créées avec l’outil intégré image_gen.imagegen, fond transparent demandé ; aucune API CLI ni clé fournie. Trois appels pour les trois nouvelles Nora, un appel pour la planche d’ensemble. Le prompt set est archivé dans prompts.json avec références relatives au dépôt. Aucun visuel existant écrasé.

PNG RGBA, alpha réellement présent. Présentation sur fonds clairs appliqués dans la composition HTML, non incorporés aux cutouts. Captures Chromium de cette composition, polices locales du projet et avatar original en région CSS ; les images sources ne sont pas retouchées par un script. Composition mobile 390 px sans débordement horizontal.

Audit des profils, standards et recommandation : [revue](../../docs/reviews/IDENTITES-ET-STANDARDS-AGENTS.md).
