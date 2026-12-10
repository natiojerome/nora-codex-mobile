# Lecture des skills et personnalités

État : les fiches Skills affichent seulement les métadonnées. Les profils agents
tronquent leur personnalité et renvoient à un formulaire pour la consulter.
Les couches personnalisées de Nora sont disponibles ; son socle technique est privé.

Périmètre : lecture complète, copie et affichage mobile des instructions depuis
les fiches existantes, sans ouvrir l’édition ni enregistrer de modification.
Les rôles, personnalités et procédures ne sont pas réécrits dans ce lot.

Contrats : /team fournit déjà les instructions des skills et personnalités.
GET /skills/content?workspace=…&id=… ajoute la lecture d’un SKILL.md découvert et
autorisé, via la passerelle authentifiée et son client Unix profilé. Identifiant
opaque uniquement ; aucun chemin client ni chemin serveur dans la réponse.
Réponse {item, markdown}. Lecture UTF-8 limitée à 256 Kio ; fichier régulier,
liens durs et sorties de racine refusés, taille et changements vérifiés avant/après.
Le port content reste optionnel pour les adaptateurs qui ne le supportent pas.
/personas reste inchangé : la lecture de la personnalité active utilise la couche
indiquée par effective.source, avec héritage et retour au style de base. Le socle
technique privé reste exclu du contrat navigateur.

UI : instructions complètes des skills dans leur dialog ; personnalité et rôle
complets, skills sélectionnés lisibles dans le profil agent sans modifier.
Copie explicite avec confirmation. La personnalité de Nora reste accessible par
son parcours existant et affiche le texte personnalisé actif, ou signale le style de base sans personnalisation.

Erreurs : absence, taille/format non supporté, lecture indisponible et changement
pendant lecture sont explicites, avec réessai. Une réponse tardive ne remplace
pas une autre fiche ni un autre compte. Texte échappé, jamais exécuté comme HTML.

Réception : comparer contenu source et contenu visible, copier sans troncature,
absence d’écriture, refus session/origine/profil incorrects et fichier hors racine ;
320/390/768/1440 px, textes longs, erreur puis réessai, navigation pendant lecture.
Plan : port/adaptateurs et contrôles de lecture, affichage partagé, tests, revue,
publication avec retour de code possible et état utilisateur préservé.
