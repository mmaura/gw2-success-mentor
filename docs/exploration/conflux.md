# Cas d'étude : fabriquer l'objet légendaire Conflux (93105) (D19)

Troisième cas : l'objectif n'est plus un succès mais un **objet à posséder**. Objet choisi par le propriétaire : ID 93105,
« Confluence » en français, « Conflux » en anglais. Collecte du 2026-12-09.
Sources : **API** (publique), **CPT** (compte), **WIKI** (pages, wiki anglais), **WIKI-DATA** (`Widget:Event timer/data.json`).
Constats d'exploration, pas données de pack (I4).

## 1. Données constatées

### Objet et succès liés (API)
- 93105 : `Trinket` / `Ring`, `Legendary`, drapeaux `AccountBound`, `NoMysticForge`, `NoSell`… ; aucun champ de recette ni d'origine.
- 9895 *Legendary Ring: Conflux* (`ItemSet`, 1 bit = objet 93105) : « *Bind the legendary ring Conflux* » ; description : « *You may have to equip the item to update progress* ».
- 9855 (même nom, groupe *Hall of Monuments*) : palier 2, sans bits ni composition dans l'API.
- 5220 *Emblem of the Conqueror* : `Repeatable`, palier 100 (« *Capture or defend objectives* »), récompense : objet 93146, composant de la chaîne.
- WIKI : nécessite *Heart of Thorns* ; l'armurerie légendaire stocke **jusqu'à 2** exemplaires.

### Chaîne de fabrication (WIKI ; IDs recoupés dans l'API)
| Niveau | Élément | Obtention (WIKI) |
|---|---|---|
| 0 | Conflux 93105 | Forge mystique : Gift of the World + Mist Band (Infused) **ou** Attuned Mist Band (Infused) + Mystic Tribute + Gift of Conquering. Recette historique depuis Slumbering Conflux 93128 (abandonné, encore convertible). |
| 1 | Gift of the World 93190 | Forge : War Commendation + Gift of the Mists + Gift of War Dedication + 100 Icy Runestones |
| 1 | Mystic Tribute 71820 | Forge : 2 Gifts of Condensed Might + 2 Gifts of Condensed Magic + 77 Mystic Clovers + 250 Mystic Coins |
| 1 | Gift of Conquering 81371 | Forge : Legendary Spike + 4 Gifts of Battle + 250 Memories of Battle + 2 Vision Crystals |
| 1 | Mist Band (Infused) 80058 | Achat, **3 marchands au choix** (fractales, JcJ, McM), monnaies différentes |
| 2 | War Commendation 93101 | Forge : Gift of Warfare + Emblem of the Conqueror + Mist Pearl + Mist-Enhanced Mithril |
| 3 | Gift of Warfare 81478 | Forge : 4 Mystic Essences, chacune issue d'une Essence achetée en monnaie McM et de matériaux |
| — | Legendary Spike 81296 | « *Drops randomly* » en McM : **aléatoire**, taux non indiqué |
| — | Mystic Clover 19675 | Forge (résultat « *sometimes* »), pistes de récompense, marchands : Miyani et Mystic Forge Attendant (limite **hebdomadaire combinée de 10**), Lyhr (sans limite) |
| — | Gift of Battle 19678 | Piste de récompense McM répétable, seule source (palier 40) |
| — | Icy Runestone 19676 | Rojan the Penitent, 1 or l'unité (100 or au total) ; absent pendant *Breaking the Claw of Jormag* et, si l'événement échoue, jusqu'au suivant |
| — | Vision Crystal 46746, Cube of Stabilized Dark Energy 73137 | Artisanat, discipline au niveau 500 |

- WIKI (total *Required currencies*) : 1 850 à 2 200 tickets de McM, 1 750 à 2 000 Memories of Battle, 1 500 Badges of Honor, 750 Testimonies, 250 Shards of Glory, 100 Spirit Shards, selon le marchand choisi pour la Mist Band.
- API : `/v2/recipes/search?output=` renvoie une recette pour **2 des 19 éléments** vérifiés (7311 et 9940, artisanat). Les recettes de forge mystique sont absentes de l'API.
- WIKI-DATA : *Claw of Jormag* figure dans la rotation des world bosses (`core-wb`), avec un code de waypoint.
- Nom : la recherche de « Confluence » sur le wiki anglais ne trouve pas l'objet ; le lien interlangue `[[fr:Confluence]]` le relie.

### Compte (CPT)
- Armurerie : aucun Conflux ; 9895 et 9855 absents de la progression.
- 5220 : `current` 1/100, `repeated` 2. Les 2 Emblems obtenus sont dans des sacs de personnages, pas dans la banque ni le stockage de matériaux.
- Dispersés entre banque, stockage, sacs partagés et sacs de personnages : Legendary Spike 2, Gift of Battle 1 (5 requis), Mystic Clover 65 (77 requis),
  Mystic Coin 110 (250 requis), Memory of Battle 248 (objet, pas monnaie), Icy Runestone 1 (100 requis), Vision Crystal 5 (2 requis).
- Portefeuille : 874 tickets de McM, 2 106 Badges of Honor, 484 Testimonies, 708 Spirit Shards, environ 705 or.
- Rang McM 73, dans `account.wvw.rank` (le champ `wvw_rank` est absent).
- Disciplines à 500 : 4 disciplines sur 3 personnages (`/v2/characters`, champ `crafting`).
- `access` liste `PathOfFire`, `EndOfDragons`, `SecretsOfTheObscure`, `JanthirWilds`, mais **pas** `HeartOfThorns`, prérequis selon WIKI.
  Le propriétaire possède *Heart of Thorns* : `access` **omet** une extension possédée ; son absence ne prouve pas la non-possession (R15).

## 2. Confrontation aux constats précédents

| Constat initial | Conflux | Verdict |
|---|---|---|
| Identifier par ID, jamais par nom (Q24) | Nom FR ≠ nom EN ; homonymes 9855/9895 | **Confirmé, renforcé** |
| Composition absente de l'API (Q17) | Aucune recette de forge dans l'API ; wiki seule source de la chaîne | **Confirmé** |
| Validation directe et composition sur le même fait (Q18) | Possession (armurerie) et 9895 mesurent le même fait ; 9895 peut retarder | **Confirmé** |
| Déclenchement collectif (Q20) | Rojan dépend de l'issue d'un événement sur l'instance de carte | **Étendu** à la disponibilité d'un marchand |
| Limites sur récompenses ou ressources (Q22) | Limite hebdomadaire de 10 trèfles combinée entre deux marchands | **Confirmé, étendu** : un même compteur pour plusieurs actions |
| Effets non sollicités, quantités `UNKNOWN` (R05, Q28) | Butin aléatoire, résultat de forge aléatoire | **Étendu** : effets probabilistes |
| « Tout faire » (Q29) | 1 ou 2 exemplaires dans l'armurerie | **Confirmé** : quantité cible au choix du joueur |

## 3. Nouveaux constats pour le modèle

| Élément | Constat |
|---|---|
| `Objective` | Posséder un objet n'est ni un succès ni une collection. Validation possible par l'armurerie ou par 9895. |
| Arbre de fabrication | Composants consommés : relations de ressources (`RESOURCE`), pas des objectifs enfants. Au moins 4 niveaux de forge vérifiés, quantités multipliées à chaque niveau. |
| Besoins nets | Planifier exige de dériver les quantités restantes : besoin total moins quantités possédées, à chaque niveau. |
| Sources alternatives | Plusieurs actions produisent la même ressource (3 marchands, 3 sources de trèfles, 2 recettes) ; le choix dépend des ressources du joueur. |
| Objectif producteur de ressource | 5220 (succès répétable) **récompense** un composant. `TheoreticalEffect` n'est rattaché qu'à `Action`. |
| Effet probabiliste | Legendary Spike, Mystic Clover : quantité produite aléatoire, taux non sourcés. |
| Possession | Une ressource possédée se répartit sur plusieurs emplacements, dont les sacs de chaque personnage : D21. |
| Ressources | Monnaies du portefeuille, or, matériaux, objets liés au compte ; disciplines d'artisanat à 500 (portée personnage, `Unlock`). |
| Contenu historique | Slumbering Conflux : recette retirée, encore applicable aux exemplaires existants. |

Questions ouvertes : Q28, Q29 (complétées ; reportées, D36), Q30–Q33 (reportées, D29) (`DECISIONS.md`).
