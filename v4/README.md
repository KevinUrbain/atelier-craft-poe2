# Atelier de craft PoE2, version 4
Site statique, sans dépendance. Lancer `python3 -m http.server` à la racine du dépôt, puis ouvrir `/v4/`. Données et prix : `../data/`. Trois réglages restent dans `../v3/data/` pour ne pas exister en double : `magic.json` (refait chaque jour par `prices.yml`), `trade-stats.json` et `feedback.json`.

## Onglet Craft
- `index.html`, `craft.js` : la page. État gardé dans `atelier-poe2-v4`, objets récents dans `atelier-poe2-v4-recents`.
- `advice.js` : importance des affixes (`rate`), style (`style`), affixes idéaux (`ideals`), paliers (`levels`), objectif et état donnés au moteur (`goal`, `state`). Un affixe est utile s'il est assez recherché dans `demand.js` (0,55 ou dans le style choisi) et au plus deux tiers sous le meilleur accessible.
- `worker.js`, tâche `options` : coût moyen jusqu'au palier en commençant par chaque action possible, abandon de l'objet compris. Trois solutions au plus : la moins chère, une sans omen ou avec plus de chances au prochain tirage, une autre méthode.
- Les chances affichées viennent de `emu.js` (exactes, comme dans le Simulateur). Le moteur, lui, fait une moyenne sur les familles prises par les affixes inutiles.
- Forgemarks et Bloodvials ne sont pas proposés (`OFF`) : les retirer change le coût de 0 à 25 % selon l'objet et le palier.
- Contrôle : `node tests/test_advice.js part parts nombre`, par exemple `0 16 1` ; `node tests/test_emu.js`.

## Reste
Moteur, Simulateur, Bases chères et Farming : voir `../v3/README.md`. Ces onglets partagent leurs données enregistrées avec la version 3, sauf les bases testées, recopiées une fois.
