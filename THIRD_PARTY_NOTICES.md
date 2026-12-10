# Notices et provenance

Le parcours de compte s’appuie sur le contrat et les règles de Nora Heart,
notamment `src/app/account-login.ts` et `src/app/installation.ts` (référence
locale consultée le 27 novembre 2026). L’adaptateur du présent dépôt est une
implémentation distincte : aucun module runtime Heart n’est importé. L’avis
MIT du projet de référence est conservé ci-dessous.

```
MIT License

Copyright (c) 2026 Jérôme Natio

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

Third-party components retain their own licenses; see THIRD_PARTY_NOTICES.md
and the notices distributed with each component.
```

Les dépendances npm conservent leurs propres licences dans leurs distributions.

Le rendu de chat utilise Marked (MIT) et DOMPurify (Apache-2.0 ou MPL-2.0),
distribués localement avec leurs notices dans assets/vendor. Les versions exactes
sont épinglées dans le workspace web et le lockfile. Les comportements nora-ui et
tableaux de l’ancienne Nora servent de référence ; aucun composant React runtime
n’est importé depuis cette installation.

Le catalogue d’outils valide les paramètres avec Ajv8.20.0 et ajv-formats3.0.1
(MIT, licences conservées dans leurs distributions npm). Dépendances déjà présentes
via Fastify, désormais déclarées directement ; aucune récupération de schéma distant.
