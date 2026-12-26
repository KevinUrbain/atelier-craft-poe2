# Atelier de craft PoE2, version 3
Même principe que la version 1 (site statique, aucune dépendance). Lancer `python3 -m http.server` à la racine du dépôt, puis ouvrir `/v3/`. Les données et les prix viennent de `../data/`.

- `engine.js` : règles 1.0, objectif strict ou souple (`goal` : affixes obligatoires et « au moins n parmi » par côté, 8 affixes suivis au maximum), répartition du coût (`risk`), politique qui limite les bases (`effort`)
- `worker.js` : calculs en arrière-plan (recette, conseil, comparaison des méthodes, bases commencées, sensibilité aux poids estimés)
- `demand.js` : profils et barème de valeur ; `app.js`, `style.css`, `index.html` : interface
- `data/trade-stats.json` : identifiants des filtres du site de trade, extraits du paquet npm [exile-mcp](https://www.npmjs.com/package/exile-mcp) (licence MIT, © 2026 Grayswandir)
- `tests/test_engine.js`, `tests/simulate.js 1..9` : essais du moteur, puis vérification par simulation d'objets tirés affixe par affixe

Hypothèses propres à cette version : Omen of Catalysing Exaltation multiplie les poids par 1 + 0,2 × qualité (chiffre communautaire) ; Vaal Orb à 25 % par issue (communauté, avant la 1.0) ; Omen of Sanctification multiplie chaque affixe entre 0,78 et 1,22.
Désécration : 1, 2 ou 3 affixes exclusifs parmi les 3 options dans 85, 14 et 1 % des cas (comptage communautaire sur 563 Rings, avant la 1.0, cité par exiledesk.com) ; 3 options normales quand le côté n'a pas d'affixe exclusif (supposé).
Le stockage du navigateur est séparé de la version 1 (`atelier-poe2-v3`, `-crafts`, `-bases`, `-recents`). `memory.js` : recherches récentes et bases testées, fichier de sauvegarde. `feedback.js` : numéro de version et formulaire de retour, qui ouvre une issue GitHub ou un Google Form prérempli. `data/feedback.json` règle le Google Form : `form` (adresse `/viewform`), `entry` (champ `entry.123`), `sheet` (adresse CSV de la feuille publiée), `done` (réponses traitées). Tant que `form` est vide, seul GitHub est proposé.

## Onglet « Bases chères »

- `simulateur.html`, `simulateur.js` et `emu.js` : onglet Simulateur. `emu.js` contient les règles : `plan` décrit l'effet d'une currency, `apply` le tire au sort, `odds` et `table` en calculent les chances. Contrôle : `node tests/test_emu.js`.
- `farming.html`, `farm.js` et `farm-data.js` : onglet Farming. Tout le contenu (textes, chiffres, sources, date, version du jeu) est dans `farm-data.js` et se met à jour à la main.
- `bases.html` et `bases.js` : page séparée, avec son propre état (`atelier-poe2-v3-bases`). Elle ne touche au craft en cours que par le lien « Ouvrir ce craft » (`#c=…`).
- `magic.js` : affixes recherchés, couples préfixe + suffixe, objet Rare conseillé. `item.js` : lecture d'un objet collé et liens de trade, partagés avec la page de craft.
- `data/magic.json` : trois couples par type d'objet, produit par `node v3/tools/build_magic.js`, relancé chaque jour par `prices.yml`.
- Coût affiché : prix moyen pour refaire la base avec Transmutation, Augmentation et Annulment (base blanche à 6 Exalted). Ce n'est pas un prix de vente.
- Prix maximal à payer : économie face à une base blanche pour le même objet Rare (au moins 2 bons préfixes et 2 bons suffixes, T3 ou mieux ; 3 affixes au plus pour les Jewels). Le calcul se limite à deux choix par côté pour répondre en quelques secondes.

## Ce qui change par rapport à la version 2

- Même moteur et mêmes calculs. Seuls l'affichage et la saisie changent ; `v2/` n'est pas modifié.
- Code couleur (en tête de `style.css`) : or pour Rare et l'onglet Craft, bleu pour Magic et l'onglet Bases chères, orange pour les préfixes, turquoise pour les suffixes, vert / ambre / rouge pour les chances et les verdicts. Chaque type de stat a sa couleur (`KINDS` dans `item.js`), toujours accompagnée d'un mot.
- Affixes, tiers, rôles et états se choisissent dans des menus déroulants (`PoeItem.options`).
- À la première ouverture, les crafts et réglages de la version 2 sont copiés. Ensuite, chaque version garde les siens.
- Désécration : étape numérotée quand la recette passe par elle, sinon section « Plan B » avec le cas le plus fréquent, l'étape concernée et les quatre issues possibles (`results` dans `engine.js`).
- Limites d'item level (25/12/2026) : Crimson Iron, Scarlet Hide et Vermilion Gold ne marchent pas au-dessus de 64 (`FORGE_MAX`), relevé en jeu par Kev et confirmé par plusieurs guides ; Bloodvials à partir de 65 ; Sanguar Resin, Thread et Oil jusqu'à 35 (hors calcul). Aucune limite trouvée pour Raw Bloodstone. Les versions 1 et 2 ne connaissent pas ces limites.
- Corrections du 25/12/2026 après une série de crafts tirés au hasard et rejoués objet par objet : le pool restant est calculé en énumérant les familles déjà prises par les parasites (`remain`), et non plus avec une moyenne. Un tier trop bas ou une variante de la même famille qu'un affixe voulu est suivi dans l'état (`k`, code `JB`) pour l'objet réel du joueur. Les poids non publiés des niveaux de skills baissent par tier (`tuneWeights`). `PoeDemand.LEVEL` corrige l'estimation de revente par type (Boots : 0,45, d'après un seul prix relevé, à affiner).
- Point de départ (3.6) : `st.start` décrit l'objet choisi dans « Je pars de » et `st.item` l'objet en cours. Le worker reçoit l'état de départ dans `start` ; le coût vaut alors `V[état]` (bases blanches de remplacement comprises), sans la première base.
