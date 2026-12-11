# Périmètre *Seasons of the Dragons* et contraintes temporelles (D19)

Étend `return-to-dragonfall.md` aux 23 pages « Return to … » et aux sources d'horaires et de reset.
Collecte du 2026-12-09, outils `tools/explore/` (`analyze-return.py`). Constats d'exploration, pas données de pack (I4).
Sources : **API**, **CPT** (API du compte), **WIKI** (pages), **WIKI-DATA** (`Widget:Event timer/data.json`, page JSON du wiki).

## 1. Fiabilité des sources

| Constat | Conséquence |
|---|---|
| API : la pagination (`?page=`) de `/v2/achievements` a renvoyé 13 doublons et omis 19 ID (8 579 lignes pour 8 585 ID). | Collecte par liste d'ID puis lots `?ids=`, avec contrôle d'exhaustivité. |
| API : l'ID 9991 cité par WIKI (5790) n'existe pas ; requête directe : `no such id`. | Recoupement API ↔ WIKI nécessaire (R17). |
| WIKI : balise de ligne de tableau en casse variable. | Extraction tolérante ; contrôle du compte de lignes. |
| Après correction : les 265 lignes WIKI (23 métas, 242 sous-succès) existent dans l'API, avec le même nom. | Composition WIKI exploitable une fois recoupée. |
| WIKI : `/v2/characters/:id/quests` renvoie les étapes « *selected* » au fil de l'histoire. CPT : listes partielles par épisode, cohérentes avec la progression des succès « Return ». | Comparaison du 2026-12-11 : sur 77 étapes, listée si et seulement si le succès « Return » est fait ; l'étape en cours n'est pas listée. Sens très probable : accomplie. |

## 2. Structure des 23 métas

| Constat (WIKI + API) | Nombre |
|---|---|
| Méta exigeant **tous** ses sous-succès | 18 |
| Méta exigeant **N parmi M** : M = N + 1, l'enfant en plus est un « (Bonus) Strike Back » | 5 |
| Sous-succès avec drapeau `Daily`, `Weekly` ou `Repeatable` | 0 |
| Sous-succès avec prérequis API | 5 |
| Métas commencés / achevés sur le compte (CPT) | 17 / 0 |

Composition et compteur (API, CPT, WIKI ; échantillons du compte du 2026-12-09) :
- La catégorie API du méta contient exactement ses sous-succès WIKI (23 sur 23). Non généralisable : ailleurs, la catégorie dépasse souvent la composition.
- CPT : un méta commencé porte des `bits`, un par sous-succès achevé. Nombre de `bits` = compteur = enfants achevés pour les 17 métas commencés, « (Bonus) » compris (5 cas). Aucun écart.
- L'ordre des `bits` n'est ni celui du WIKI, ni celui de la catégorie, ni celui des ID : l'index ne désigne pas publiquement un enfant. L'état des enfants se lit par leur propre ID.
- Autres métas achevés du compte : `bits` vide (7 sur 7). Absence de `bits` sur un méta achevé ≠ aucun enfant.

Types de sous-succès (classement heuristique des descriptions WIKI, 242) : étape d'histoire 77, récolte 54, événements 31, boss ou méta-événement 23,
cœurs/primes/aventures 19, trésors 11, collection 11, Dragon Response Missions 10, champions 8, puzzles de saut 7, strikes 4, non classés 11.

## 3. Horaires (WIKI-DATA)

- Format : par zone, des `segments` (nom, page WIKI, code de waypoint) et une séquence de `{r: segment, d: durée en minutes}` ;
  une partie initiale (`partial`) depuis 00:00 UTC, puis un motif (`pattern`) répété jusqu'à la fin du jour. Calcul déterministe.
- Exemples calculés : *Drakkar and Spirits of the Wild* (Bjora Marches) : fenêtre de 35 min à 01:05, 03:05… 23:05 UTC ;
  *Twisted Marionette* (Eye of the North) : 20 min à 00:00, 02:00… 22:00 UTC.
- Zones absentes de WIKI-DATA : Dragonfall, Drizzlewood Coast, Silverwastes, Siren's Landing… Leurs méta-événements sont soit non temporisés
  (Dragonfall : progression collective, cf. cas d'étude), soit non couverts : non établi.
- La durée d'un segment est une fenêtre d'affichage, pas une durée d'exécution sourcée (R08).

## 4. Resets (WIKI, page *Server reset*)

- Reset quotidien : 00:00 UTC. Reset hebdomadaire principal : lundi 07:30 UTC. Autres resets à heure fixe par sujet.
- Le reset quotidien limite surtout des **récompenses** (coffres de méta-événements et de world bosses, Hero's Choice Chests, coffres de puzzles)
  et certains **nœuds** « once-per-day » (ex. minerai d'orichalque, Mistborn Mote de Dragonfall), pas la réalisation de l'événement.
- CPT : `worldbosses`, `mapchests`, `dailycrafting` listent ce qui a été obtenu **par compte** depuis le reset ; l'heure du reset n'y figure pas.
- Portée (compte ou personnage) des nœuds « once-per-day » : non indiquée sur la page → `UNKNOWN`.

## 5. Confrontation au modèle

| Élément | Constat |
|---|---|
| R10 `[V]`, R11 `[V]`, `logic.md` | `ALL`/`ANY` n'exprime pas « au moins N parmi M » sans énumérer les combinaisons : 5 métas et tous les paliers de méta sont des seuils. Résolu : D27. |
| `RepeatPolicy`, `CooldownRule` | Aucune limite sur les succès eux-mêmes. Les limites portent sur des récompenses et des nœuds : `CooldownRule` est rattachée à `Action` seule (`cardinalities.md`). |
| `EventDefinition` | Horaire exprimable par une règle cyclique ancrée sur 00:00 UTC ; source structurée, mais communautaire (wiki). |
| `Location` | WIKI-DATA fournit un code de waypoint par segment, recoupable avec `/v2/continents` (API). |
| R05 | Une récompense quotidienne non obtenue ne bloque pas l'objectif : l'effet manqué n'est pas une validation manquée. |
