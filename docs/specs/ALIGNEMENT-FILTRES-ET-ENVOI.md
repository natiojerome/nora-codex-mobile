# Alignement desktop et priorité du bouton Envoyer

## État réel
Le menu Skills conserve une marge basse spécifique de 12 px qui surpasse la
règle desktop générique. Le select Agents utilise un bouton .select-trigger :
la règle desktop sur select ne règle pas son contrôle visible. Le composeur
réserve le fond vert au micro, tandis qu’Envoyer est une icône simple.

## Plan, contrats et réception
Corriger uniquement à partir de 1100 px la marge Skills et la hauteur des contrôles
Skills/Agents. Aligner les bords et les centres des groupes sur chaque ligne,
y compris le bouton du select transformé, sans changer les filtres ni leur effet.
Les géométries mobiles des filtres restent identiques.
Dans tous les composeurs, Envoyer devient le bouton rond vert ; micro transparent
au repos, état d’écoute toujours distinct. Conserver la largeur totale du groupe, un bouton Envoyer de 44 px et les gardes d’envoi/dictée, dont PJ seules et transfert.
Vérifier 320/390/768 et desktop 1100/1280/1440/1920 avec données remplies,
recherche/filtres fonctionnels, envoi désactivé puis activé et dictée au repos.
Exécuter check, format:check, build, tests et suites navigateur pertinentes ;
auto-revue et preuves avant publication. Aucun appel modèle réel requis.
