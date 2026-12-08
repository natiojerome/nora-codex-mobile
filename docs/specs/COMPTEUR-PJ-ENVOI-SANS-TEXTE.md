# Compteur PJ et envoi sans texte

## État réel et demande
Le composeur affiche les fichiers dans une rangée et exige du texte au rendu,
à la synchronisation et à l’envoi. Le service accepte déjà les références PJ ;
son contrat impose un prompt et un displayPrompt non vides. Les limites du panneau
ont une marge horizontale nulle. Référence lue : ChatView.tsx et attachment-count
styles.css de Nora existante.

## Plan et contrats
1. Remplacer la rangée par une pastille numérique sur le trombone, sans déborder
   ni modifier les autres outils. Compteur masqué à zéro et nombre accessible.
2. Partager la condition d’activation entre rendu et synchronisation. Accepter
   texte ou fichiers prêts, bloquer vide, transfert, incomplet et réservation.
3. Pour les PJ seules, transmettre le libellé neutre « Pièce jointe » ou
   « Pièces jointes » comme prompt et displayPrompt ; aucune instruction d’analyse
   inventée. Conserver IDs, idempotence, historique, nettoyage après succès et
   conservation après erreur. QG sans fil : aucun accès aux PJ d’un autre fil.
4. Centrer la note de limites avec une marge latérale et un espacement vertical.

## Réception et erreurs
Vérifier 320/390/768/1440, compteur 0/1/3/20, rechargement et isolation des fils,
transfert et réservation bloquants, retrait depuis le panneau, envoi PJ seules
avec champ vide et espaces, puis texte + PJ. Le compteur disparaît après succès.
Tester les aperçus et le téléchargement existants. Contrôles dépôt et auto-revue
avant publication ; aucun appel modèle réel nécessaire.
