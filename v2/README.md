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
