# Atelier de craft PoE2
Application web statique (aucune dépendance). Lancer : `python3 -m http.server` dans ce dossier, puis ouvrir l'adresse affichée.

Fonctionnalités et historique des mises à jour : [SUIVI.md](SUIVI.md). Retours des utilisateurs : [retours/retours.txt](retours/retours.txt).

Trois versions vivent côte à côte : la version 1 à la racine (figée, aussi dans la branche `version-1`), la version 2 dans [`v2/`](v2/README.md) (figée) et la version 3 dans [`v3/`](v3/README.md) (en cours). Elles partagent seulement `data/`.

- `engine.js` : règles 1.0 et calcul de la recette la moins chère (processus de décision, itération de politiques)
- `worker.js` : calculs en arrière-plan ; `demand.js` : affixes recherchés, profils, estimation de valeur ; `app.js`, `style.css`, `index.html` : interface
- `data/` : `index.json` (bases), `prices.json` (prix), un fichier d'affixes par type d'objet
- `tools/build_data.py RAW data` : reconstruit `data/` (sauf les prix) depuis les pages poe2db téléchargées
- `tools/update_prices.py` : récupère les prix du jour ; lancé chaque jour par `.github/workflows/prices.yml`
- `tools/feedback.py` : recopie les issues « [Retour] » dans `retours/retours.txt` ; lancé par `.github/workflows/retours.yml`
- `tools/test_engine.js`, `tools/simulate.js 1..4` : essais du moteur et vérification par simulation

Hypothèses : poids poe2db (estimés quand non publiés, champ `e`) ; désécration = 1 option exclusive + 2 normales ; un seul affixe crafted et un seul Desecrated par objet ; currency sans prix = non proposée.
Barème « recherché » éditorial, d'après des guides (mobalytics, iggm, expcarry, bugfree.gg).
Sources des règles : poe2db.tw, poe2crafting.com/guides, exiledbench.com, conquestcapped.com, switchbladegaming.com.

## Licence des données

Les fichiers de `data/` sont adaptés de [PoE2DB](https://poe2db.tw/us/) et diffusés sous [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/), usage non commercial. Détails dans [data/LICENSE.md](data/LICENSE.md).
Prix : [poe.ninja](https://poe.ninja/poe2/economy). Projet de fan, sans lien avec Grinding Gear Games.
