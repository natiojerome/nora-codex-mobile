# Fidélité visuelle des images et de l’explorateur Nora

Constat utilisateur : la correction fonctionnelle e4d21a7 reste trop éloignée du
rendu préféré dans /projects/nora. Les références à transposer sont les styles
markdown-image-* et file-explorer-*, et FileExplorerPanel.tsx/MarkdownImage.

Périmètre : reprendre leur composition, densité et dimensions, en conservant les
autres parcours Onde et les services réellement raccordés. Aucun nouveau
framework runtime ni accès disque hors des workspaces du profil.

Image : carte encadrée de rayon 8px, barre de 40px minimum (41px avec bordure et boutons) avec icône et nom tronqué,
seulement les icônes télécharger/masquer. Image centrée sur fond neutre, hauteur
maximale min(62dvh,560px), toucher vers l’aperçu. Repli avec bouton Afficher l’image.
Le plafond est ajusté à l’espace réellement disponible entre en-tête et composeur
pour conserver la carte entière visible, notamment en portrait.
Aucun libellé Télécharger/Réduire/Agrandir étalé à côté du nom.

Explorateur : en-tête 62px retour/titre Fichiers + Lecture seule/actualiser/fermer,
fil d’Ariane horizontal de 42px, recherche compacte, lignes de 64px à icône/type/
nom/métadonnées et chevron, état vide illustré, pied de 42px avec compteur et chemin.
Aperçu séparé avec en-tête nom/type/taille et icônes copier/télécharger ; image
centrée et texte monospace, sans répéter la carte du chat ni les grands boutons.
Panneau plein écran mobile, largeur min(720px,96vw) sur desktop.

Contrats : enrichissement rétrocompatible des entrées par bytes et modifiedAt
lorsque disponibles, lus en no-follow dans le dossier déjà autorisé ; le reste du
contrat de lecture, des refus et du routage profil reste inchangé. Pas de métadonnée
fictive en absence de donnée. PDF conservé dans le lecteur natif existant.

Réception : comparer captures et mesures à la référence sur 320/390/768/1440,
photos paysage/portrait, noms longs, dossier rempli, image masquée/réaffichée et
aperçu de fichier ouvert. Contrôles accessibles par nom ; compteur filtré exact,
brouillon/fil et états d’erreur conservés. Tests backend/PostgreSQL isolé/UI,
auto-revue, publication réversible et contrôle du site avant annonce de livraison.
