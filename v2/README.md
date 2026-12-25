# Atelier de craft PoE2, version 2
Même principe que la version 1 (site statique, aucune dépendance). Lancer `python3 -m http.server` à la racine du dépôt, puis ouvrir `/v2/`. Les données et les prix viennent de `../data/`.

- `engine.js` : règles 1.0, objectif strict ou souple (`goal` : affixes obligatoires et « au moins n parmi » par côté, 8 affixes suivis au maximum), répartition du coût (`risk`), politique qui limite les bases (`effort`)
- `worker.js` : calculs en arrière-plan (recette, conseil, comparaison des méthodes, bases commencées, sensibilité aux poids estimés)
- `demand.js` : profils et barème de valeur ; `app.js`, `style.css`, `index.html` : interface
- `data/trade-stats.json` : identifiants des filtres du site de trade, extraits du paquet npm [exile-mcp](https://www.npmjs.com/package/exile-mcp) (licence MIT, © 2026 Grayswandir)
- `tests/test_engine.js`, `tests/simulate.js 1..9` : essais du moteur, puis vérification par simulation d'objets tirés affixe par affixe

Hypothèses propres à cette version : Omen of Catalysing Exaltation multiplie les poids par 1 + 0,2 × qualité (chiffre communautaire) ; Vaal Orb à 25 % par issue (communauté, avant la 1.0) ; Omen of Sanctification multiplie chaque affixe entre 0,78 et 1,22.
Désécration : 1, 2 ou 3 affixes exclusifs parmi les 3 options dans 85, 14 et 1 % des cas (comptage communautaire sur 563 Rings, avant la 1.0, cité par exiledesk.com) ; 3 options normales quand le côté n'a pas d'affixe exclusif (supposé).
Le stockage du navigateur est séparé de la version 1 (`atelier-poe2-v2`, `atelier-poe2-v2-crafts`).

## Onglet « Bases chères »

- `bases.html` et `bases.js` : page séparée, avec son propre état (`atelier-poe2-v2-bases`). Elle ne touche au craft en cours que par le lien « Ouvrir ce craft » (`#c=…`).
- `magic.js` : affixes recherchés, couples préfixe + suffixe, objet Rare conseillé. `item.js` : lecture d'un objet collé et liens de trade, partagés avec la page de craft.
- `data/magic.json` : trois couples par type d'objet, produit par `node v2/tools/build_magic.js`, relancé chaque jour par `prices.yml`.
- Coût affiché : prix moyen pour refaire la base avec Transmutation, Augmentation et Annulment (base blanche à 6 Exalted). Ce n'est pas un prix de vente.
- Prix maximal à payer : économie face à une base blanche pour le même objet Rare (au moins 2 bons préfixes et 2 bons suffixes, T3 ou mieux ; 3 affixes au plus pour les Jewels). Le calcul se limite à deux choix par côté pour répondre en quelques secondes.
