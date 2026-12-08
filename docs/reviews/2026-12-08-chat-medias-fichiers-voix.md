# Auto-revue : médias, fichiers et lecture vocale

Auto-revue, sans revue indépendante. Contrat :
[CHAT-MEDIAS-FICHIERS-VOIX.md](../specs/CHAT-MEDIAS-FICHIERS-VOIX.md).

## Implémentation

Visionneuse avec adaptation à l’écran/taille réelle, défilement, téléchargement,
repli persistant durant les rafraîchissements et erreurs avec réessai. Les images
distantes restent des liens ; les images du workspace passent par une ouverture
explicite et authentifiée. Pas de relâchement CSP ni de proxy distant.

Explorateur accessible depuis un lien de fichier du chat, dossiers/parent,
aperçu texte échappé et copiable, PDF confié au navigateur, téléchargement des
autres formats. Lectures du workspace déterminé par la session API du profil ;
le broker Unix vérifie également l’identité du workspace. Le compte API n’a pas
besoin de nouveaux droits disque. Les imports sans fil local restent en lecture seule.

La voix projette le même rendu assaini : paragraphes, titres, listes, tableaux,
libellés et options, sans boutons, JSON nora-ui, URL de lien ni commande en bloc.
Un bloc de code est signalé sans être récité ; la dictée native est inchangée.

## Défauts corrigés pendant l’auto-revue

- La limite historique de réponse Unix de 2 Mio aurait bloqué les gros fichiers :
  plafond porté à 12 Mio pour ce seul appel, testé avec un fichier de 3 Mio.
- Refus des traversées, liens symboliques/physiques, fichiers spéciaux et noms
  cachés/secrets usuels. Descripteurs de dossiers conservés pour ne pas suivre
  un composant remplacé. Fichier modifié pendant sa lecture refusé.
- Mémoire bornée : 8 Mio par fichier, deux lectures simultanées maximum au broker,
  500 entrées rendues/2000 noms examinés par dossier, aperçu texte de 200 ko.
- Les réponses tardives ne rouvrent pas le dialog fermé ou remplacé ; les URL blob
  sont révoquées à la fermeture/changement de dialog. Profil/fil revérifiés côté UI.
- Repli d’image conservé durant le polling et erreurs visibles avec réessai.
- Le navigateur allégé de test ne fournit pas le lecteur PDF : la suite médias
  utilise Chromium complet et un vrai PDF de référence, sans appel réseau externe.

## Limites explicites

PDF remis au lecteur du navigateur/appareil ; pas de lecteur PDF développé par
Nora. Aucun fichier hors du workspace, montage externe ou chemin du poste client.
Les noms de fichiers usuels sensibles sont exclus, sans prétendre détecter tout
secret dans un document ; seuls les fichiers du workspace authentifié sont lisibles.
Pas de coloration syntaxique, mathématiques ou Mermaid dans ce lot.
La synthèse est celle du navigateur : parcours/projection testés avec un stub,
pas de qualification acoustique sur chaque appareil ni d’appel modèle réel.

Preuves de qualification et publication : docs/QUALIFICATION.md et
output/playwright/chat-media ; captures sur 320/390/768/1440, données synthétiques.
Aucun changement SQL ni de permissions d’exécution ; aucun secret dans les preuves.

## Résultats et publication

Types : 647 frontières ; format et build réussis, 40 routes. Backend : 121 tests
réussis, une suite PostgreSQL optionnelle ignorée dans npm test ; PostgreSQL
exécuté séparément en conteneur temporaire : 33 vérifications réussies. Quatre
gardes produit réussis. Suites médias, copie et historique importé réussies.
Captures 320/390/768/1440 relues ; téléchargement et ouverture dans un onglet du
vrai PDF de référence, image absente/réessai, copie texte, repli persistant et
réponse tardive après fermeture vérifiés.

Frontend, passerelle et broker publiés avec releases précédentes conservées ;
les cinq services requis sont actifs, horloge rétablie. Smoke HTTPS navigateur
sur assets déployés et données synthétiques interceptées ; 73 modules Chrome
sans map morte, correspondance des assets avec le build vérifiée séparément.
Lecture réelle via cookie temporaire et broker : texte, dossier, fichier de 3 Mio,
404/403/413, origine étrangère, session inconnue et absence de cookie testés.
Fixture temporaire supprimée, session de qualification révoquée. Aucune mission
créée ni appel LLM ; aucun installateur ou changement de sandbox exécuté.
