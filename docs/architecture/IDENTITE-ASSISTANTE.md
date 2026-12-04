# Identité de l’assistante

Nora est le logiciel ; le profil peut donner un autre nom et un portrait à sa coordinatrice. Le prénom humain et le nom d’une personnalité sont deux réglages distincts.

Stockage : preferences.assistantName et preferences.assistantAvatar dans nora_runtime.profile_ui (document existant et reçus idempotents). Les champs sont optionnels pour relire les anciens profils ; l’interface utilise Nora et nora par défaut. Le catalogue fermé propose nora, alma, zoe, adam, drone et visiere ; les quatre IDs historiques restent acceptés ; aucune URL d’image arbitraire.

L’onboarding confirme les préférences avant /engine/save. Une opération à l’issue inconnue passe par la réconciliation existante avant une nouvelle tentative. Le brouillon de l’onglet est séparé par compte et ne contient aucun secret.

À la soumission d’une mission, profileAssistantName lit le document sur la transaction déjà empruntée. resolvePersona ajoute le nom cité aux instructions puis calcule leur révision. Les snapshots antérieurs ne sont pas réécrits. L’avatar est exclusivement visuel. Les identifiants MCP, rôles, permissions et modèles ne dépendent pas du nom.

apps/web/src/assistant.ts centralise la résolution de l’identité authentifiée ; assistant-settings.ts fournit le même champ et les mêmes choix dans l’onboarding et la fiche de l’agent principal. Les remplacements portent uniquement sur les textes statiques explicitement sélectionnés. Les contenus utilisateur et le nom du produit conservent leur valeur.

Déploiement : aucune migration SQL destructive. Le rollback vérifie aussi qu’un ancien validateur accepte les deux nouveaux IDs lorsqu’ils sont utilisés, puis la présence de champs d’identité avant de relancer une ancienne API dont le schéma strict les refuserait.
