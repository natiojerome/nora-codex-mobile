# Auto-revue — filtres desktop et composeur

Périmètre : docs/specs/ALIGNEMENT-FILTRES-ET-ENVOI.md. Auto-revue du diff ; aucune
revue indépendante revendiquée.

La marge ID spécifique Skills surclassait le reset desktop ; elle est corrigée
au même niveau dans une règle réservée aux largeurs ≥ 1100 px. La hauteur du
bouton du select Agents est alignée sur celle de la recherche. Les valeurs natives
et l’ouverture du dialog restent inchangées. Aucun effet sur les filtres mobiles.

Les styles du micro et d’Envoyer sont permutés : cible ronde 44 px pour Envoyer,
largeur habituelle des icônes pour le micro ; même largeur totale de barre. La
règle d’écoute reste prioritaire et orange. Aucun changement de logique d’envoi,
de capture, de payload ni d’adaptateur.

Géométrie navigateur contrôlée à 1100/1280/1440/1920 : mêmes bords supérieurs et
hauteurs 36 px pour les groupes Skills et recherche/select Agents. En-têtes
mobiles comparés à la référence inchangée. Composeur contrôlé à 320/390/768/1440,
Envoyer désactivé à vide puis activé avec texte, couleur verte et icône blanche,
micro transparent. Captures relues : Skills et Agents à 1440, composeur à 320.
Aucun débordement relevé. Preuves output/playwright/filter-send.

Contrôles check/build/format et 128 tests passés (1 opt-in ignoré). Suites
desktop-routing, attachments, dev-team, voice-capture et Onde réussies. Aucun
défaut bloquant relevé ; aucun modèle réel appelé.
