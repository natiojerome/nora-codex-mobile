# Compte Nora — formulaires intégrés

Tout se fait dans Nora : choix → e-mail/mot de passe → fournisseur.
Le compte MCP termine une étape, puis le [parcours moteur](../engine-setup/README.md)
configure fournisseur, modèle/effort et préférences avant le QG.
Aucun nouvel onglet, code ou aller-retour au portail pour l’utilisateur.

- [Créer un compte · 320×568](register-inline-320.png) · [360×648](register-inline-360.png)
- [Se connecter · 320×568](login-inline-320.png) · [360×648](login-inline-360.png)
- [Mot de passe incorrect · 320×568](login-error-320.png) · [360×648](login-error-360.png)

Captures du frontend compilé avec comptes fictifs : aucun mot de passe ni clé
n’est montré. Champs compatibles avec les gestionnaires de mots de passe ;
Afficher/Masquer garde la saisie. Après erreur, l’e-mail reste et le mot de passe
est vidé. Le consentement aux trois services est explicite avant validation.
Le nom et le fuseau sont renseignés dans l’étape suivante du moteur.

Logo à orbite, drone et surfaces Station claire conservés. Les contenus longs
défilent sur petit téléphone. Les anciennes images de transfert vers le portail
sont retirées ; Git en garde l’historique. Les PDF globaux restent la validation
visuelle initiale ; ce dossier documente le parcours implémenté.

[Contrat, sécurité et limites](../../../../docs/ONBOARDING.md).
