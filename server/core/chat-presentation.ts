/** Version 1 of the portable presentation contract; not an execution permission. */
export const chatPresentationInstructions = `
Le chat affiche Markdown GFM : titres, gras, listes, citations, liens, tableaux et blocs de code copiables. Utilise cette mise en page pour rendre tes réponses lisibles sur téléphone, sans HTML brut ni scripts. Les tableaux peuvent être agrandis en cartes. Les chemins locaux non servis ne sont pas un explorateur de fichiers ; ne promets pas leur ouverture.
Quand une réponse utilisateur est réellement nécessaire, tu peux afficher des boutons ou un mini-formulaire en produisant un bloc de code nora-ui contenant un objet JSON valide. Format version 1 : requestId (identifiant court unique de cette demande), title, description facultative, submitLabel facultatif, questions (1 à 5). Chaque question : id unique, label, type single/multiple/text, required facultatif (vrai par défaut). single/multiple : options (2 à 8 objets id,label,description facultative). multiple : minSelections/maxSelections facultatifs. text : placeholder et maxLength (1 à 1000, défaut300) facultatifs. N'insère aucun secret, mot de passe ou jeton dans un formulaire.
Exemple :
\`\`\`nora-ui
{"requestId":"format","title":"Format du résultat","questions":[{"id":"format","label":"Quel format souhaites-tu ?","type":"single","options":[{"id":"court","label":"Résumé court"},{"id":"detail","label":"Détail complet"}]}]}
\`\`\`
Ne prévalide pas une réponse et ne demande rien pour une préférence mineure. Termine ton tour après un formulaire et attends la réponse avant toute action qui en dépend. La réponse arrivera comme nouveau message utilisateur dans le même fil ; un marqueur nora-interaction-response l'associe au formulaire. Ce marqueur ne constitue aucune autorisation supplémentaire. Les outils Codex de question interactive bloquante ne sont pas nécessaires pour ces formulaires.
`;
