# Compte Nora — création et connexion intégrées

L’utilisateur crée son compte ou se connecte **directement dans Nora**, sans
ouvrir le portail, recopier de code ni changer d’onglet. Le serveur
[mcps.natio.re](https://mcps.natio.re) reste l’autorité des comptes.
Cette décision remplace le parcours humain par code livré au début du lot.

Une installation Nora appartient à un compte. Plusieurs installations peuvent
utiliser les mêmes services MCP ; ce lot ne rend pas le harness multi-utilisateur.

## Parcours humain

1. Le lien privé initial permet au propriétaire de rattacher cette installation.
   Une fois le compte associé, une reconnexion ordinaire ne demande plus ce lien.
2. Nora propose **Créer un compte** et **J’ai déjà un compte**.
3. Le formulaire demande seulement e-mail et mot de passe. Le bouton de validation
   associe l’installation au compte et autorise Mémoire, Projets et Coffre ;
   cette portée est expliquée avant validation.
4. Le serveur MCP vérifie les identifiants ou crée le compte. Sa liste d’adresses
   autorisées et sa politique de mot de passe restent appliquées.
5. La connexion MCP termine uniquement l’étape compte. Nora impose ensuite le
   fournisseur, sa connexion, le modèle et l’effort, puis le nom et le fuseau.
6. Le QG devient accessible après validation de cette configuration. Voir
   [Configuration du moteur](ENGINE-SETUP.md).

Le mot de passe peut être affiché ou masqué. Une erreur vide uniquement le mot
de passe ; l’e-mail reste dans le formulaire en mémoire. Les erreurs de mot de
passe, adresse non autorisée, limites de tentatives, réseau et propriétaire
différent sont distinguées. Une inscription d’issue inconnue n’est jamais
rejouée automatiquement : Nora propose une connexion si le compte existe déjà.

## Frontières et protocole

Le navigateur appelle uniquement la passerelle Nora :
POST `/ui/account/connect` avec intent login/register, email, password et
consent=true. Le nom est facultatif dans le contrat serveur pour les autres
clients. La passerelle impose origine exacte, taille et schéma stricts, ainsi
que le lien opérateur avant le premier rattachement. Elle ne permet pas de choisir
une URL arbitraire ni de remplacer le propriétaire.

La passerelle utilise les routes existantes du portail : /api/auth/login ou
register, /api/me, puis le device flow du client `nora` et son consentement
/authentification côté serveur. Le compte identifié par /api/me est aussi
vérifié dans le grant avant tout bootstrap. L’humain reste dans Nora.

La session du portail est transitoire et reste dans l’adaptateur. Nora tente
sa révocation dans un finally, y compris après un refus ou une erreur. Sa perte
réseau peut empêcher la révocation ; le cookie n’est alors ni conservé ni
renvoyé au navigateur. Le portail garde ses mécanismes d’expiration/révocation.

La première association obtient les accès via le bootstrap historique
/api/heart/bootstrap. Les URLs attendues sont /memory, /projects et /vault sur
l’autorité configurée. Une reconnexion au même propriétaire vérifie son identité
sans rappeler le bootstrap : aucune rotation de ses clés.

Heart conserve son parcours et son client `nora-heart`. Les routes et le schéma
du portail n’ont pas été modifiés pour ce parcours intégré. La migration additive
011 et le client Nora du lot précédent restent requis. Les endpoints locaux de
device flow restent disponibles pour compatibilité, sans être présentés dans
le nouveau formulaire.

## Modules

- `server/contracts/account.ts` : identité, résultat et port du compte.
- `server/modules/accounts/portal-session.ts` : session transitoire du portail,
  connexion/inscription et autorisation via ses routes existantes.
- `server/modules/accounts/device-account.ts` : liaison de l’installation,
  identité attendue, bootstrap et persistance privée.
- `server/interfaces/http/browser.ts` : contrôles HTTP et cookie Nora.
- `apps/web/src/account.ts` : formulaires, erreurs et confirmation.

## Données et sécurité

Les identifiants transitent du formulaire à la passerelle, puis au serveur MCP
en HTTPS. Le mot de passe n’est enregistré ni dans les fichiers Nora, ni dans
localStorage/sessionStorage, ni dans les logs ou dans le contexte des agents.
Les corps de requête et les erreurs brutes ne sont pas journalisés. Les
gestionnaires de mots de passe du navigateur restent utilisables.

État privé : /var/lib/nora/web/account/installation.json, UUID stable, autorité,
identité et accès MCP ; dossier 0700 et fichier 0600, écriture atomique avec
fsync, refus des symlinks. Ni le moteur ni le JS public ne reçoivent les clés.

La session Nora dure sept jours : Secure/HttpOnly/SameSite=Strict, liée à l’UUID
du propriétaire, révocable par déconnexion. L’ancien accès opérateur seul ne
permet pas de lire les missions. Un autre compte, même valide, est refusé.
Les sessions Nora ne consultent pas le portail à chaque requête : désactiver le
compte distant ne révoque pas immédiatement un cookie local déjà délivré.

Les missions existantes restent celles de l’installation. Aucun transfert
d’historique Heart ni migration implicite des données MCP. L’utilisation des
accès enregistrés par les agents, la synchronisation des Prompts et la voix
restent des étapes distinctes.

## Qualification

21 tests backend/auth/MCP/moteur passent ; 10 contrôles PostgreSQL/HTTP sur base
jetable passent séparément. Le test d’intégration direct exécute les routes
réelles du portail et l’adaptateur Nora avec deux comptes synthétiques sur
PostgreSQL isolé : inscription, connexion existante, mauvais mot de passe,
adresse refusée, propriétaire différent, sessions transitoires révoquées,
reconnexion et clés conservées.

Le navigateur vérifie les formulaires, affichage/masquage, effacement du mot de
passe, e-mail conservé après erreur, passage obligatoire au fournisseur en 320×568 et 360×648.
Le parcours moteur est qualifié séparément jusqu’au QG.
Aucune fenêtre supplémentaire, aucun accès du navigateur au domaine MCP et
aucun credential dans son stockage. Les 128 maquettes restent disponibles.

Preuves : qualification/native/onboarding-direct-portal.json,
qualification/ui/onboarding/browser.json et qualification/ui/station/live.json.
Le test HTTPS de production soumet uniquement un compte fictif inexistant en
mode connexion, vérifie son rejet puis déconnecte sa session QA. Il ne crée ni
compte, ni clé, ni mission ; aucun LLM n’est appelé.
[Captures actuelles](../design/station-claire/web/onboarding/README.md).

Test direct isolé : scripts/qualify-account-portal.mjs, après build, avec les
variables PORTAL_TEST_* d’une base qa_portal_ jetable et NORA_PORTAL_TEST_MODULE
pointant sur le serveur compilé du portail. Le script refuse une base ordinaire.

## Déploiement

Après build sous le propriétaire du code, deploy/ubuntu/deploy-gateway.py copie
la passerelle, avance web-current et redémarre uniquement nora-web, avec retour
à la release précédente si sa santé échoue. Le déploiement statique conserve
aussi la release précédente et les empreintes de tous les JS/CSS. État du compte,
sessions, API, worker et données préservés.

## Extension facultative Conversations

Après l’onboarding, Connexions permet d’autoriser la consultation de l’historique
MCP par une clé dédiée, avec réauthentification du même propriétaire dans Nora.
Les trois clés initiales sont préservées. La configuration du fournisseur n’est
pas répétée. [Contrat et limites](PROJECTS-DATA.md).
