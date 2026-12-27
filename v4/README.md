# Atelier de craft PoE2, version 4
Site statique, sans dépendance. Lancer `python3 -m http.server` à la racine du dépôt, puis ouvrir `/v4/`. Données et prix : `../data/`. Trois réglages restent dans `../v3/data/` pour ne pas exister en double : `magic.json` (refait chaque jour par `prices.yml`), `trade-stats.json` et `feedback.json`.

## Onglet Craft
- `index.html`, `craft.js` : la page. État gardé dans `atelier-poe2-v4`, objets récents dans `atelier-poe2-v4-recents`.
- `advice.js` : importance des affixes (`rate`), style (`style`), affixes idéaux (`ideals`), paliers (`levels`), objectif et état donnés au moteur (`goal`, `state`). Un affixe est utile s'il est assez recherché dans `demand.js` (0,55 ou dans le style choisi) et au plus deux tiers sous le meilleur accessible.
- `worker.js`, tâche `options` : coût moyen jusqu'au palier en commençant par chaque action possible, abandon de l'objet compris. Trois solutions au plus : la moins chère, une sans omen ou avec plus de chances au prochain tirage, une autre méthode.
- Les chances affichées viennent de `emu.js` (exactes, comme dans le Simulateur). Le moteur, lui, fait une moyenne sur les familles prises par les affixes inutiles.
- `describe.js` : descriptions des currencies et bulle commune aux quatre onglets. Un élément avec `data-tip` montre sa description au survol ; avec `data-tap`, aussi au toucher. Textes relevés sur poe2db le 27/12/2026, à revoir à chaque patch.
- Objet terminé (`finished` dans `craft.js`) : Rare, toutes les places prises, au plus un affixe sans intérêt. Une désécration qui retire un affixe (`risky`) n'est jamais conseillée.
- Forgemarks et Bloodvials ne sont pas proposés (`OFF`) : les retirer change le coût de 0 à 25 % selon l'objet et le palier.
- Contrôle : `node tests/test_advice.js part parts nombre`, par exemple `0 16 1` ; `node tests/test_emu.js` ; `node tests/test_describe.js` (chaque currency a sa description).

## Reste
Moteur, Simulateur, Bases chères et Farming : voir `../v3/README.md`. Ces onglets partagent leurs données enregistrées avec la version 3, sauf les bases testées, recopiées une fois.
