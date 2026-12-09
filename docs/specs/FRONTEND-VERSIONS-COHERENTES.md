# Renouvellement cohérent du frontend

## État observé
Sur Chrome/Edge desktop, l’utilisateur voit les onglets Réglages mais aucun clic
ne change l’URL. Les sessions neuves Chrome et Firefox et un toucher Chromium
fonctionnent sur le site publié. Les fichiers actuels utilisent des URLs stables ;
les anciennes releases ne possèdent pas le gestionnaire settings-tab.
Le cache n’est pas confirmé comme cause dans le navigateur de l’utilisateur.

## Contrat et plan
1. Reproduire un ancien point d’entrée avec les vues récentes : boutons visibles,
   clic sans changement d’URL.
2. Donner une empreinte de build déterministe au point d’entrée, aux imports ESM
   statiques/dynamiques, au worker PDF et aux feuilles de style. Une modification
   de module change l’identité de l’ensemble ; aucune dépendance d’exécution.
3. Recharger avec ce point d’entrée, vérifier les trois sections et les parcours
   existants. Un échec de téléchargement reste une erreur réseau ; aucun contenu
   métier fictif ni suppression des préférences ou des sessions.
4. Contrôler les assets HTTPS publiés et les clics desktop, puis documenter la
   limite : simulation d’un chargement ancien, pas inspection du navigateur privé.

## Réception
L’ancien entrypoint reproduit le clic sans effet. Une recharge charge exclusivement
les modules de la version annoncée et rétablit les sections. Les changements
source modifient l’empreinte ; les builds identiques la conservent. Les imports
PDF différés et le worker gardent la même empreinte. Les tests de Réglages,
notifications et aperçu PDF restent passants. Aucun changement API/authentification.
