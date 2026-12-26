# Suivi du projet

Ce document liste ce que fait l'application et chaque mise à jour. Il est complété à chaque publication.

- Application : [version 3](https://kevinurbain.github.io/atelier-craft-poe2/v3/) (en cours), [version 2](https://kevinurbain.github.io/atelier-craft-poe2/v2/) et [version 1](https://kevinurbain.github.io/atelier-craft-poe2/) (figées)
- Version actuelle : **3.10**
- Retours des utilisateurs : [retours/retours.txt](retours/retours.txt)
- Détails techniques : [README](README.md), [v3/README](v3/README.md)

## Règle de numérotation

- **Majeur** (3.0, 4.0) : nouvelle version dans son propre dossier. L'ancienne reste en ligne, sans changement.
- **Mineur** (3.1, 3.2) : fonctionnalité, correction ou texte modifié dans la version en cours.

À chaque publication : ajouter une entrée dans l'historique, mettre à jour la liste des fonctionnalités, et changer `VERSION` dans `v3/feedback.js`.

## Fonctionnalités actuelles (version 3)

### Onglet Craft
| Fonctionnalité | Depuis |
|---|---|
| Recherche d'une base par nom, type et item level | 1.0 |
| Versions fortes proposées pour chaque base, selon les affixes recherchés | 1.0 |
| Choix des affixes et des tiers visés, dans des menus déroulants | 1.0, menus en 3.0 |
| Recette étape par étape, avec chances, coût et marche à suivre en cas d'échec | 1.0 |
| Point de départ au choix : base blanche, base Magic ou objet Rare | 3.6 |
| Coût réel pour finir l'objet de départ, comparé à une base blanche, avec un bouton pour passer d'une recette à l'autre | 3.8 |
| Parcours numéroté : départ, objectif, recette, suivi | 3.7 |
| Suivi (étape 4) : saisie des affixes obtenus, prochaine action conseillée, alerte quand l'objet est presque impossible à sauver | 1.0 |
| Lecture d'un objet copié depuis le jeu | 1.0 |
| Valeur estimée de l'objet | 1.0 |
| Choix des méthodes de craft autorisées et prix modifiables | 1.0 |
| Prix des currencies actualisés chaque jour depuis poe.ninja | 1.1 |
| Craft recherché (affixes exacts) ou craft souple (plusieurs résultats acceptés) | 2.0 |
| Budget, risque et chances de réussite | 2.0 |
| Comparaison des méthodes : la moins chère, le moins de bases, la plus simple | 2.0 |
| Rentabilité et prix maximal d'une base déjà commencée | 2.0 |
| Finitions risquées : Vaal Orb et Omen of Sanctification | 2.0 |
| Crafts enregistrés, suivi des dépenses, partage par lien | 2.0 |
| Désécration expliquée comme étape ou comme plan B | 2.1, réécrite en 3.1 |
| « Acheter ou crafter ? » d'après un prix vu sur le trade | 3.3 |
| Recherches récentes gardées automatiquement | 3.4 |
| Sauvegarde et restauration dans un fichier | 3.4 |

### Onglet Bases chères
| Fonctionnalité | Depuis |
|---|---|
| Meilleures bases Magic par type, avec le coût pour les refaire | 2.2 |
| Test d'une base trouvée : qualité, chances, prix maximal à payer | 2.2 |
| Bases testées gardées dans le navigateur | 3.4 |

### Onglet Simulateur
| Fonctionnalité | Depuis |
|---|---|
| Objet virtuel : cliquer une orbe, avec ou sans omen, et voir l'affixe tiré | 3.10 |
| Annuler, rétablir, nouvelle base, historique et dépense totale | 3.10 |
| Affixes voulus, avec la chance de les obtenir affichée sur chaque orbe | 3.10 |
| Chance de chaque affixe et de chaque tier pour l'orbe choisie | 3.10 |
| Désécration : choix parmi les 3 affixes révélés | 3.10 |
| Suite d'orbes rejouée sur 1 000 à 1 000 000 de bases : taux de réussite et coût moyen | 3.10 |
| Départ d'un objet existant, écrit à la main ou collé depuis le jeu | 3.10 |

### Onglet Farming
| Fonctionnalité | Depuis |
|---|---|
| Fiche de chaque mécanique : principe, étapes, butin, mods de tablette, nœuds | 3.9 |
| Combos complets avec tablettes, Waystone, maître, nœuds et gain publié | 3.9 |
| Associations entre mécaniques, filtrables | 3.9 |
| Pourcentages à viser sur les maps, et mods qui les donnent | 3.9 |
| Choix du maître selon la map, et liste de tous les passifs | 3.9 |
| Nœuds principaux de l'arbre d'atlas et biomes | 3.9 |

### Partout
| Fonctionnalité | Depuis |
|---|---|
| Liens vers le trade officiel, déjà remplis | 2.0 |
| Code couleur par type de stat, préfixes et suffixes | 3.0 |
| Formulaire « Signaler un problème », avec GitHub ou sans compte par Google Form | 3.4, Google en 3.5 |

## Historique des mises à jour

### 3.10 · 26/12/2026 · mineur
- Ajout : onglet « Simulateur », avec le calcul des chances de chaque orbe. L'onglet Craft ne change pas. Forgemarks, Bloodvials et Vaal Orb ne sont pas encore simulés.

### 3.9 · 26/12/2026 · mineur
- Ajout : onglet « Farming », séparé du craft : mécaniques de la ligue, combos, associations, pourcentages des maps, maîtres et arbre d'atlas. Contenu relevé pour la version 1.0.1 du jeu, à revoir à chaque patch ou nouvelle ligue.

### 3.8 · 25/12/2026 · mineur
- Correction : avec une base Magic ou un objet Rare en départ, la recette pouvait commencer par un Orb of Transmutation, comme pour une base blanche. Elle part maintenant toujours de l'objet indiqué.
- Changement : si recommencer coûte moins cher, les deux coûts sont affichés côte à côte, avec les affixes qui gênent. Le coût de l'objet est celui pour le finir vraiment, sans l'abandonner ni risquer de le perdre quand c'est possible.
- Ajout : boutons pour passer de la recette depuis l'objet à celle depuis une base blanche, et titre qui indique le départ de la recette affichée.

### 3.7 · 25/12/2026 · mineur
- Changement : l'onglet Craft devient un parcours en quatre étapes : « Mon point de départ », « Mon objectif », « La recette », « Où j'en suis ». Chaque étape a une phrase d'explication.
- Ajout : bouton « Commencer ce craft » pour passer de la recette au suivi.
- Ajout : rappel du départ, de la position actuelle et de l'objectif en haut du suivi.
- Les calculs ne changent pas.

### 3.6 · 25/12/2026 · mineur
- Ajout : choix « Je pars de » en haut de l'onglet Craft. La recette, le coût, les chances et la comparaison des méthodes partent de la base Magic ou de l'objet Rare indiqué.
- Ajout : économie apportée par cet objet face à une base blanche, et alerte quand il vaut mieux recommencer.
- Ajout : un affixe déjà présent mais non visé est signalé, avec un bouton pour le viser.
- Changement : « Ouvrir ce craft », dans « Bases chères », lance la recette depuis la base testée.

### 3.5 · 25/12/2026 · mineur
- Ajout : envoi d'un retour sans compte, par un formulaire Google déjà rempli. L'envoi par GitHub reste possible.
- À venir : copie automatique des réponses Google dans `retours/retours.txt`, dès que la feuille des réponses est publiée.

### 3.4 · 25/12/2026 · mineur
- Ajout : les 15 dernières recherches et les 15 dernières bases testées sont gardées dans le navigateur, sans compte ni base de données.
- Ajout : une base testée peut être gardée sans limite de temps.
- Ajout : sauvegarde de toutes les données dans un fichier, et restauration sur un autre appareil.
- Ajout : formulaire de retour (bug, incohérence, idée), recopié automatiquement dans `retours/retours.txt`.
- Ajout : ce document de suivi.

### 3.3 · 25/12/2026 · mineur
- Ajout : bloc « Acheter ou crafter ? » avec le prix vu sur le trade.
- Correction : coût des Body Armours « Toutes défenses », qui était 3 à 9 fois trop bas.
- Correction : conseil en boucle quand un tier trop bas bloquait l'affixe voulu.
- Correction : meilleurs tiers de skills plus rares sur Wands, Staves, Sceptres et Traps (estimation).
- Correction : revente estimée des Boots abaissée, d'après un prix relevé.
- Contrôle : 113 crafts tirés au hasard sur 114 sont à moins de 20 % du coût simulé.

### 3.2 · 25/12/2026 · mineur
- Correction : item level maximum de 64 pour Crimson Iron, Scarlet Hide et Vermilion Gold.
- Correction : item level minimum de 65 pour les Bloodvials.

### 3.1 · 25/12/2026 · mineur
- Changement : la désécration est présentée comme un plan B, avec le moment, la méthode et les résultats possibles.

### 3.0 · 25/12/2026 · majeur
- Changement : nouveau design coloré.
- Changement : affixes, tiers et rôles choisis dans des menus déroulants.

### 2.2 · 25/12/2026 · mineur
- Ajout : onglet « Bases chères ».

### 2.1 · 25/12/2026 · mineur
- Correction : calcul des options de désécration.
- Ajout : versions à viser construites autour d'un affixe Desecrated.

### 2.0 · 25/12/2026 · majeur
- Ajout : craft souple, budget et risque, comparaison des méthodes, rentabilité, finitions risquées, crafts enregistrés et partage.

### 1.1 · 25/12/2026 · mineur
- Ajout : prix actualisés une fois par jour.

### 1.0 · 25/12/2026 · majeur
- Première version publiée.

## Limites connues

- La valeur de revente est une estimation. Le site de trade refuse les relevés automatiques, donc elle se corrige avec les prix saisis par l'utilisateur.
- Certains poids d'affixes arrivés en 1.0 ne sont pas publiés et sont estimés.
- Désécration des préfixes d'armure : 3 options normales, supposé et à vérifier en jeu.
- Omen of Putrefaction n'est pas calculé. Aucun item level maximum connu pour Raw Bloodstone.
- Les versions 1 et 2 gardent leurs anciens calculs.
